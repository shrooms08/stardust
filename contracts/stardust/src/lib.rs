#![no_std]
//! Stardust: pay someone, round the payment up to the next whole token unit, and save the
//! difference in a Blend lending pool.
//!
//! The savings position in Blend belongs directly to the user's own address. This contract never
//! holds funds. It only keeps a per-user record of what was saved and withdrawn through it.
//!
//! The payment is the essential part and the saving is best effort: if Blend refuses the deposit,
//! the payment still goes through and the round-up stays in the payer's wallet.

use blend_contract_sdk::pool;
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error,
    token::TokenClient, vec, Address, Env,
};

/// Blend `RequestType` values for a supply that is not used as collateral.
const SUPPLY: u32 = 0;
const WITHDRAW: u32 = 1;
/// Fixed-point scale of Blend v2's `b_rate` (underlying tokens per pool share).
const B_RATE_SCALE: i128 = 1_000_000_000_000;
/// Blend's `InvalidBTokenMintAmount`: the deposit is worth less than one pool share.
const BLEND_DEPOSIT_TOO_SMALL: u32 = 1216;

/// Asks Blend for a user's full balance: Blend caps a withdrawal at what the user has. Large
/// enough for any balance, and small enough not to overflow Blend's share calculation.
const EVERYTHING: i128 = i64::MAX as i128;

/// Storage lifetimes, in ledgers of about 5 seconds. These are the values Blend v2 uses: 100 to
/// 120 days for user data and 30 to 31 days for the contract itself. An entry that does expire is
/// archived, not deleted, and is restored by the next transaction that uses it.
const DAY: u32 = 17_280;
const USER_TTL: (u32, u32) = (100 * DAY, 120 * DAY);
const INSTANCE_TTL: (u32, u32) = (30 * DAY, 31 * DAY);

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Error {
    /// The token is not the one this contract was set up with.
    WrongToken = 1,
    /// The amount is zero or negative.
    InvalidAmount = 2,
    /// The payer and the recipient are the same address.
    SelfPayment = 3,
    /// The payer holds less than the payment amount.
    InsufficientBalance = 4,
    /// The token refused the payment, for example because the recipient cannot hold it.
    PaymentFailed = 5,
    /// The user has no Stardust savings left to withdraw.
    NothingSaved = 6,
    /// Blend refused the withdrawal, for example because too much of the pool is lent out.
    WithdrawFailed = 7,
    /// Setup only: the Blend pool does not list the token.
    TokenNotInPool = 8,
}

/// What happened to the round-up of a payment. Everything except `Saved` means it was skipped.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum SaveStatus {
    Saved,
    /// The payment was already a whole amount.
    ExactAmount,
    /// The round-up is below the smallest deposit Blend accepts.
    TooSmall,
    /// The payer could afford the payment but not the round-up.
    InsufficientBalance,
    /// Blend refused the deposit, for example because the pool is frozen or full.
    DepositFailed,
}

/// The result of `pay`. `saved` is 0 unless `status` is `Saved`.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Receipt {
    pub paid: i128,
    pub saved: i128,
    pub status: SaveStatus,
}

/// A user's totals. Yield earned is `current_value + total_withdrawn - total_saved`, and what the
/// user supplied to Blend on their own is `pool_position - current_value`.
#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct Stats {
    /// Sum of all round-ups saved through Stardust.
    pub total_saved: i128,
    /// Sum of all withdrawals through Stardust.
    pub total_withdrawn: i128,
    /// Number of round-ups saved.
    pub round_ups: u32,
    /// What the user's Stardust savings are worth now, including yield.
    pub current_value: i128,
    /// The user's whole non-collateral balance of the token in the Blend pool.
    pub pool_position: i128,
}

/// A payment whose round-up was saved.
#[contractevent]
pub struct RoundUp {
    #[topic]
    pub payer: Address,
    #[topic]
    pub recipient: Address,
    pub token: Address,
    pub paid: i128,
    pub saved: i128,
}

/// A payment that went through without saving anything.
#[contractevent]
pub struct SaveSkipped {
    #[topic]
    pub payer: Address,
    #[topic]
    pub recipient: Address,
    pub token: Address,
    pub paid: i128,
    pub reason: SaveStatus,
}

/// Savings returned to the user.
#[contractevent]
pub struct Withdraw {
    #[topic]
    pub user: Address,
    pub amount: i128,
}

#[contracttype]
enum DataKey {
    Config,
    Account(Address),
}

#[contracttype]
struct Config {
    pool: Address,
    token: Address,
    /// The token's position in the pool's reserve list, which Blend never changes.
    reserve_index: u32,
    /// One whole token, in base units.
    unit: i128,
}

/// The stored record for one user.
#[contracttype]
#[derive(Default)]
struct Account {
    total_saved: i128,
    total_withdrawn: i128,
    round_ups: u32,
    /// Blend pool shares bought through Stardust and not yet withdrawn. Counting shares instead of
    /// tokens is what lets yield be told apart from the user's own Blend deposits.
    shares: i128,
}

#[contract]
pub struct Stardust;

#[contractimpl]
impl Stardust {
    /// Sets the Blend pool and the token to save. Runs once, at deployment: the network does not
    /// allow a constructor to be called again. Fails if the pool does not list the token.
    pub fn __constructor(e: Env, pool: Address, token: Address) {
        let Ok(Ok(reserve)) = pool::Client::new(&e, &pool).try_get_reserve(&token) else {
            panic_with_error!(&e, Error::TokenNotInPool);
        };
        let config = Config {
            pool,
            unit: 10_i128.pow(TokenClient::new(&e, &token).decimals()),
            token,
            reserve_index: reserve.config.index,
        };
        e.storage().instance().set(&DataKey::Config, &config);
    }

    /// Pays `amount` to `to`, then tries to save the round-up to the next whole unit for `from`.
    /// If saving is not possible the payment still completes, and the receipt says why.
    pub fn pay(
        e: Env,
        from: Address,
        to: Address,
        token: Address,
        amount: i128,
    ) -> Result<Receipt, Error> {
        from.require_auth();
        let config = load_config(&e);
        if token != config.token {
            return Err(Error::WrongToken);
        }
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        if from == to {
            return Err(Error::SelfPayment);
        }

        let token_client = TokenClient::new(&e, &token);
        let Ok(Ok(balance)) = token_client.try_balance(&from) else {
            return Err(Error::InsufficientBalance);
        };
        if balance < amount {
            return Err(Error::InsufficientBalance);
        }
        let Ok(Ok(())) = token_client.try_transfer(&from, &to, &amount) else {
            return Err(Error::PaymentFailed);
        };

        let round_up = (config.unit - amount % config.unit) % config.unit;
        let status = if round_up == 0 {
            SaveStatus::ExactAmount
        } else if balance - amount < round_up {
            SaveStatus::InsufficientBalance
        } else {
            save(&e, &config, &from, round_up)
        };

        let saved = if status == SaveStatus::Saved {
            RoundUp {
                payer: from,
                recipient: to,
                token,
                paid: amount,
                saved: round_up,
            }
            .publish(&e);
            round_up
        } else {
            SaveSkipped {
                payer: from,
                recipient: to,
                token,
                paid: amount,
                reason: status.clone(),
            }
            .publish(&e);
            0
        };
        Ok(Receipt {
            paid: amount,
            saved,
            status,
        })
    }

    /// The user's whole non-collateral balance of the token in the Blend pool, including yield.
    /// This also counts anything they supplied to the same pool without Stardust. For Stardust
    /// savings alone, use `stats(user).current_value`.
    pub fn saved(e: Env, user: Address) -> i128 {
        Self::stats(e, user).pool_position
    }

    /// The user's Stardust totals and what their savings are worth now.
    pub fn stats(e: Env, user: Address) -> Stats {
        let config = load_config(&e);
        let account = load_account(&e, &user);
        let position = Position::load(&e, &config, &user);
        Stats {
            total_saved: account.total_saved,
            total_withdrawn: account.total_withdrawn,
            round_ups: account.round_ups,
            current_value: position.value_of(account.shares.min(position.shares)),
            pool_position: position.value_of(position.shares),
        }
    }

    /// Moves `amount` of the user's Stardust savings back to their wallet, or everything if
    /// `amount` is more than they have. Returns the amount withdrawn.
    pub fn withdraw(e: Env, user: Address, amount: i128) -> Result<i128, Error> {
        user.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        withdraw_up_to(&e, &user, amount)
    }

    /// Moves all of the user's Stardust savings, including yield, back to their wallet. Leaves
    /// anything they supplied to Blend on their own. Returns the amount withdrawn.
    ///
    /// If the user also has their own supply in the pool, the amount is rounded down to 0.0001 of
    /// a token and the trace left behind still counts as savings. In that case `WithdrawFailed`
    /// can mean that interest moved the amount after signing: signing again fixes it.
    pub fn withdraw_all(e: Env, user: Address) -> Result<i128, Error> {
        user.require_auth();
        withdraw_up_to(&e, &user, EVERYTHING)
    }
}

/// Supplies `amount` to Blend for `user` and records it. A refusal by Blend undoes only the
/// deposit, so the money stays in the user's wallet.
fn save(e: &Env, config: &Config, user: &Address, amount: i128) -> SaveStatus {
    let pool = pool::Client::new(e, &config.pool);
    let Ok(Ok(before)) = pool.try_get_positions(user) else {
        return SaveStatus::DepositFailed;
    };
    let after = match pool.try_submit(user, user, user, &request(e, config, SUPPLY, amount)) {
        Ok(Ok(positions)) => positions,
        Err(Ok(err)) if err == soroban_sdk::Error::from_contract_error(BLEND_DEPOSIT_TOO_SMALL) => {
            return SaveStatus::TooSmall
        }
        _ => return SaveStatus::DepositFailed,
    };

    let shares_before = supply_shares(config, &before);
    let mut account = load_account(e, user);
    // If the user took savings out through Blend directly, those shares are gone.
    account.shares = account.shares.min(shares_before);
    account.shares += supply_shares(config, &after) - shares_before;
    account.total_saved += amount;
    account.round_ups += 1;
    store_account(e, user, &account);
    SaveStatus::Saved
}

/// Withdraws the smaller of `limit` and the full value of the user's Stardust savings.
///
/// The user's signature covers the exact amount requested from Blend, while the value of the
/// savings grows with every ledger. A request based on that value would stop matching the signature
/// before the transaction is confirmed, so the request uses a fixed amount wherever it can.
fn withdraw_up_to(e: &Env, user: &Address, limit: i128) -> Result<i128, Error> {
    let config = load_config(e);
    let mut account = load_account(e, user);
    let position = Position::load(e, &config, user);
    account.shares = account.shares.min(position.shares);

    let value = position.value_of(account.shares);
    if value == 0 {
        return Err(Error::NothingSaved);
    }
    let requested = if limit <= value || account.shares == position.shares {
        // Either less than the savings, or the savings are all there is and Blend applies the cap.
        limit.min(EVERYTHING)
    } else {
        // The user's own supply sits next to the savings and must stay, so the amount has to follow
        // the value. Rounding it down keeps it stable for longer.
        let step = (config.unit / 10_000).max(1);
        if value > step {
            value - value % step
        } else {
            value
        }
    };
    let amount = requested.min(value);
    let Ok(Ok(after)) = pool::Client::new(e, &config.pool).try_submit(
        user,
        user,
        user,
        &request(e, &config, WITHDRAW, requested),
    ) else {
        return Err(Error::WithdrawFailed);
    };

    account.shares -= position.shares - supply_shares(&config, &after);
    account.total_withdrawn += amount;
    store_account(e, user, &account);
    Withdraw {
        user: user.clone(),
        amount,
    }
    .publish(e);
    Ok(amount)
}

/// A user's non-collateral supply in the Blend pool at the current share price.
struct Position {
    shares: i128,
    b_rate: i128,
}

impl Position {
    fn load(e: &Env, config: &Config, user: &Address) -> Position {
        let pool = pool::Client::new(e, &config.pool);
        Position {
            shares: supply_shares(config, &pool.get_positions(user)),
            b_rate: pool.get_reserve(&config.token).data.b_rate,
        }
    }

    fn value_of(&self, shares: i128) -> i128 {
        shares * self.b_rate / B_RATE_SCALE
    }
}

fn supply_shares(config: &Config, positions: &pool::Positions) -> i128 {
    positions.supply.get(config.reserve_index).unwrap_or(0)
}

fn request(
    e: &Env,
    config: &Config,
    request_type: u32,
    amount: i128,
) -> soroban_sdk::Vec<pool::Request> {
    vec![
        e,
        pool::Request {
            request_type,
            address: config.token.clone(),
            amount,
        },
    ]
}

fn load_config(e: &Env) -> Config {
    let instance = e.storage().instance();
    instance.extend_ttl(INSTANCE_TTL.0, INSTANCE_TTL.1);
    instance.get(&DataKey::Config).unwrap()
}

fn load_account(e: &Env, user: &Address) -> Account {
    let key = DataKey::Account(user.clone());
    e.storage().persistent().get(&key).unwrap_or_default()
}

fn store_account(e: &Env, user: &Address, account: &Account) {
    let key = DataKey::Account(user.clone());
    let storage = e.storage().persistent();
    storage.set(&key, account);
    storage.extend_ttl(&key, USER_TTL.0, USER_TTL.1);
}

mod test;
