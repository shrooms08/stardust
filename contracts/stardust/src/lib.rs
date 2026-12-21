#![no_std]
//! Stardust: pay someone, round the payment up to the next whole token unit, and save the
//! difference in a Blend lending pool.
//!
//! The savings position in Blend belongs directly to the user's own address. This contract never
//! holds funds and keeps no per-user accounting.

use blend_contract_sdk::pool;
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, token::TokenClient, vec, Address, Env,
};

/// Blend `RequestType` values for a supply that is not used as collateral.
const SUPPLY: u32 = 0;
const WITHDRAW: u32 = 1;
/// Fixed-point scale of Blend v2's `b_rate` (underlying tokens per pool share).
const B_RATE_SCALE: i128 = 1_000_000_000_000;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Error {
    WrongToken = 1,
    InvalidAmount = 2,
}

#[contracttype]
enum DataKey {
    Pool,
    Token,
}

#[contract]
pub struct Stardust;

#[contractimpl]
impl Stardust {
    /// Sets the Blend pool and the token to save. Fails if the pool does not list the token.
    pub fn __constructor(e: Env, pool: Address, token: Address) {
        pool::Client::new(&e, &pool).get_reserve(&token);
        e.storage().instance().set(&DataKey::Pool, &pool);
        e.storage().instance().set(&DataKey::Token, &token);
    }

    /// Pays `amount` to `to`, then saves the round-up to the next whole unit for `from`.
    /// Returns the amount saved. The payment and the deposit succeed or fail together.
    pub fn pay(
        e: Env,
        from: Address,
        to: Address,
        token: Address,
        amount: i128,
    ) -> Result<i128, Error> {
        from.require_auth();
        if token != saved_token(&e) {
            return Err(Error::WrongToken);
        }
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }

        let token_client = TokenClient::new(&e, &token);
        token_client.transfer(&from, &to, &amount);

        let unit = 10_i128.pow(token_client.decimals());
        let round_up = (unit - amount % unit) % unit;
        if round_up > 0 {
            submit(&e, &from, SUPPLY, round_up);
        }
        Ok(round_up)
    }

    /// The user's non-collateral balance of the token in the Blend pool, including yield.
    pub fn saved(e: Env, user: Address) -> i128 {
        let pool = pool_client(&e);
        let reserve = pool.get_reserve(&saved_token(&e));
        let shares = pool
            .get_positions(&user)
            .supply
            .get(reserve.config.index)
            .unwrap_or(0);
        shares * reserve.data.b_rate / B_RATE_SCALE
    }

    /// Moves `amount` from Blend back to the user. Blend caps it at the user's full balance.
    pub fn withdraw(e: Env, user: Address, amount: i128) {
        user.require_auth();
        submit(&e, &user, WITHDRAW, amount);
    }
}

/// Runs one Blend request with `user` as position owner, token sender and token receiver.
/// `user` authorizes this as part of the call to Stardust, so one signature covers it all.
fn submit(e: &Env, user: &Address, request_type: u32, amount: i128) {
    let request = pool::Request {
        request_type,
        address: saved_token(e),
        amount,
    };
    pool_client(e).submit(user, user, user, &vec![e, request]);
}

fn pool_client(e: &Env) -> pool::Client<'_> {
    let pool = e.storage().instance().get(&DataKey::Pool).unwrap();
    pool::Client::new(e, &pool)
}

fn saved_token(e: &Env) -> Address {
    e.storage().instance().get(&DataKey::Token).unwrap()
}

mod test;
