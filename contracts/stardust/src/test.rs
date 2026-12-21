#![cfg(test)]
#![allow(clippy::zero_prefixed_literal, clippy::inconsistent_digit_grouping)] // 0_6000000 = 0.6 at 7 decimals

use super::*;
use blend_contract_sdk::{
    pool,
    testutils::{default_reserve_config, BlendFixture},
};
use soroban_sdk::{
    contract, contractimpl, contracttype,
    testutils::{
        storage::Persistent as _, Address as _, AuthorizedFunction, BytesN as _, Events as _,
        IssuerFlags, Ledger, MockAuth, MockAuthInvoke,
    },
    token::{StellarAssetClient, TokenClient},
    vec, Address, BytesN, Env, Event as _, IntoVal, String, Symbol, Val, Vec,
};

const ONE: i128 = 1_0000000; // 1 USDC, 7 decimals
const START_BALANCE: i128 = 1_000 * ONE;

/// Minimal SEP-40 price feed: every asset is worth $1. Blend only needs prices for borrows,
/// which the tests use to generate real yield.
mod oracle {
    use super::*;

    #[contracttype]
    pub enum Asset {
        Stellar(Address),
        Other(Symbol),
    }

    #[contracttype]
    pub struct PriceData {
        pub price: i128,
        pub timestamp: u64,
    }

    #[contract]
    pub struct MockOracle;

    #[contractimpl]
    impl MockOracle {
        pub fn decimals(_e: Env) -> u32 {
            7
        }

        pub fn lastprice(e: Env, _asset: Asset) -> Option<PriceData> {
            Some(PriceData {
                price: ONE,
                timestamp: e.ledger().timestamp(),
            })
        }
    }
}

struct Setup {
    env: Env,
    pool: Address,
    usdc: Address,
    stardust: Address,
    payer: Address,
    recipient: Address,
}

impl Setup {
    /// Deploys the real Blend contracts, an active pool with a USDC reserve, and Stardust.
    fn new() -> Setup {
        Self::with_supply_cap(default_reserve_config().supply_cap)
    }

    fn with_supply_cap(supply_cap: i128) -> Setup {
        let env = Env::default();
        env.ledger().set_timestamp(1_700_000_000);
        let deployer = Address::generate(&env);
        let blnd = env
            .register_stellar_asset_contract_v2(deployer.clone())
            .address();
        let usdc = env.register_stellar_asset_contract_v2(deployer.clone());
        usdc.issuer().set_flag(IssuerFlags::RevocableFlag); // lets tests block an account
        let usdc = usdc.address();
        let blend = BlendFixture::deploy(&env, &deployer, &blnd, &usdc);

        let pool = blend.pool_factory.mock_all_auths().deploy(
            &deployer,
            &String::from_str(&env, "test"),
            &BytesN::<32>::random(&env),
            &env.register(oracle::MockOracle, ()),
            &0_1000000,
            &4,
            &ONE,
        );
        let pool_client = pool::Client::new(&env, &pool);
        pool_client.mock_all_auths().queue_set_reserve(
            &usdc,
            &pool::ReserveConfig {
                supply_cap,
                ..default_reserve_config()
            },
        );
        pool_client.mock_all_auths().set_reserve(&usdc);
        blend
            .backstop
            .mock_all_auths()
            .deposit(&deployer, &pool, &(50_000 * ONE));
        pool_client.mock_all_auths().set_status(&3);
        assert_eq!(pool_client.mock_all_auths().update_status(), 1);

        let stardust = env.register(Stardust, (pool.clone(), usdc.clone()));
        let payer = Address::generate(&env);
        StellarAssetClient::new(&env, &usdc)
            .mock_all_auths()
            .mint(&payer, &START_BALANCE);

        Setup {
            recipient: Address::generate(&env),
            env,
            pool,
            usdc,
            stardust,
            payer,
        }
    }

    fn client(&self) -> StardustClient<'_> {
        StardustClient::new(&self.env, &self.stardust)
    }

    fn balance(&self, who: &Address) -> i128 {
        TokenClient::new(&self.env, &self.usdc).balance(who)
    }

    /// Pays and returns the amount saved.
    fn pay(&self, amount: i128) -> i128 {
        self.receipt(amount).saved
    }

    fn receipt(&self, amount: i128) -> Receipt {
        self.client()
            .mock_all_auths()
            .pay(&self.payer, &self.recipient, &self.usdc, &amount)
    }

    /// Runs one request against the Blend pool directly, without Stardust.
    fn blend_direct(&self, user: &Address, request_type: u32, amount: i128) {
        let request = pool::Request {
            request_type,
            address: self.usdc.clone(),
            amount,
        };
        pool::Client::new(&self.env, &self.pool)
            .mock_all_auths()
            .submit(user, user, user, &vec![&self.env, request]);
    }

    /// The token issuer blocks an account from sending or receiving.
    fn block(&self, who: &Address) {
        StellarAssetClient::new(&self.env, &self.usdc)
            .mock_all_auths()
            .set_authorized(who, &false);
    }

    /// The pool admin freezes the pool, which makes Blend refuse every deposit.
    fn freeze_pool(&self) {
        pool::Client::new(&self.env, &self.pool)
            .mock_all_auths()
            .set_status(&4);
    }

    /// A third party borrows most of a deposit and a year passes, so suppliers earn interest.
    fn accrue_a_year_of_yield(&self) {
        let whale = Address::generate(&self.env);
        StellarAssetClient::new(&self.env, &self.usdc)
            .mock_all_auths()
            .mint(&whale, &(1_000 * ONE));
        self.blend_direct(&whale, 2, 1_000 * ONE);
        self.blend_direct(&whale, 4, 500 * ONE);
        self.env.ledger().with_mut(|l| l.timestamp += 31_536_000);
    }
}

#[test]
fn exact_unit_payment_saves_nothing() {
    let s = Setup::new();

    assert_eq!(s.pay(3 * ONE), 0);

    assert_eq!(s.balance(&s.recipient), 3 * ONE);
    assert_eq!(s.balance(&s.payer), START_BALANCE - 3 * ONE);
    assert_eq!(s.client().saved(&s.payer), 0);
}

#[test]
fn payment_with_change_sends_the_amount_and_supplies_the_round_up() {
    let s = Setup::new();

    assert_eq!(s.pay(3_4000000), 0_6000000);

    assert_eq!(s.balance(&s.recipient), 3_4000000);
    assert_eq!(s.balance(&s.payer), START_BALANCE - 4 * ONE);
    assert_eq!(s.balance(&s.pool), 0_6000000);
    assert_eq!(s.balance(&s.stardust), 0);
}

#[test]
fn round_up_is_a_non_collateral_position_owned_by_the_payer() {
    let s = Setup::new();
    s.pay(3_4000000);

    let pool = pool::Client::new(&s.env, &s.pool);
    let payer = pool.get_positions(&s.payer);
    assert_eq!(payer.supply.get(0), Some(0_6000000));
    assert!(payer.collateral.is_empty());
    assert!(pool.get_positions(&s.stardust).supply.is_empty());
}

#[test]
fn saved_adds_up_round_ups_per_user() {
    let s = Setup::new();
    s.pay(3_4000000);
    s.pay(1_7500000);

    assert_eq!(s.client().saved(&s.payer), 0_8500000);
    assert_eq!(s.client().saved(&s.recipient), 0);
}

#[test]
fn saved_grows_with_yield_and_the_yield_can_be_withdrawn() {
    let s = Setup::new();
    s.pay(3_4000000);
    s.accrue_a_year_of_yield();

    let saved = s.client().saved(&s.payer);
    assert!(saved > 0_6000000, "no yield: {saved}");

    // Asking for more than is saved withdraws everything, never more.
    let before = s.balance(&s.payer);
    s.client().mock_all_auths().withdraw(&s.payer, &(100 * ONE));
    assert_eq!(s.balance(&s.payer) - before, saved);
    assert_eq!(s.client().saved(&s.payer), 0);
}

#[test]
fn withdraw_returns_part_of_the_savings_to_the_user() {
    let s = Setup::new();
    s.pay(3_4000000);
    let before = s.balance(&s.payer);

    s.client().mock_all_auths().withdraw(&s.payer, &0_2000000);

    assert_eq!(s.balance(&s.payer) - before, 0_2000000);
    assert_eq!(s.client().saved(&s.payer), 0_4000000);
}

#[test]
fn withdraw_fails_when_signed_by_someone_else() {
    let s = Setup::new();
    s.pay(3_4000000);
    let attacker = Address::generate(&s.env);
    let withdraw_signed_by = |signer: &Address| {
        let args = (s.payer.clone(), 0_2000000_i128).into_val(&s.env);
        let request = pool::Request {
            request_type: 1,
            address: s.usdc.clone(),
            amount: 0_2000000,
        };
        s.client()
            .mock_auths(&[MockAuth {
                address: signer,
                invoke: &MockAuthInvoke {
                    contract: &s.stardust,
                    fn_name: "withdraw",
                    args,
                    sub_invokes: &[MockAuthInvoke {
                        contract: &s.pool,
                        fn_name: "submit",
                        args: (&s.payer, &s.payer, &s.payer, vec![&s.env, request])
                            .into_val(&s.env),
                        sub_invokes: &[],
                    }],
                },
            }])
            .try_withdraw(&s.payer, &0_2000000)
            .is_ok()
    };

    assert!(!withdraw_signed_by(&attacker));
    assert_eq!(s.client().saved(&s.payer), 0_6000000);
    // Same call, right signer: proves the failure above is about who signed.
    assert!(withdraw_signed_by(&s.payer));
    assert_eq!(s.client().saved(&s.payer), 0_4000000);
}

#[test]
fn pay_fails_without_the_payers_signature() {
    let s = Setup::new();

    let result = s
        .client()
        .try_pay(&s.payer, &s.recipient, &s.usdc, &3_4000000);

    assert!(result.is_err());
    assert_eq!(s.balance(&s.payer), START_BALANCE);
}

#[test]
fn pay_rejects_other_tokens_and_non_positive_amounts() {
    let s = Setup::new();
    let other = s
        .env
        .register_stellar_asset_contract_v2(s.payer.clone())
        .address();
    let try_pay = |token: &Address, amount: i128| {
        s.client()
            .mock_all_auths()
            .try_pay(&s.payer, &s.recipient, token, &amount)
    };

    assert_eq!(try_pay(&other, 3_4000000), Err(Ok(Error::WrongToken)));
    assert_eq!(try_pay(&s.usdc, 0), Err(Ok(Error::InvalidAmount)));
    assert_eq!(try_pay(&s.usdc, -1), Err(Ok(Error::InvalidAmount)));
}

/// Once a pool share is worth more than one base unit, Blend refuses a deposit of a single base
/// unit (0.0000001).
#[test]
fn a_round_up_too_small_for_blend_is_skipped_and_the_payment_succeeds() {
    let s = Setup::new();
    s.pay(3_4000000);
    s.accrue_a_year_of_yield();
    let before = s.balance(&s.payer);

    assert_eq!(
        s.receipt(3_9999999),
        Receipt {
            paid: 3_9999999,
            saved: 0,
            status: SaveStatus::TooSmall,
        }
    );

    assert_eq!(s.balance(&s.recipient), 3_4000000 + 3_9999999);
    assert_eq!(s.balance(&s.payer), before - 3_9999999);
}

#[test]
fn a_frozen_pool_does_not_block_the_payment_or_strand_funds() {
    let s = Setup::new();
    s.freeze_pool();

    assert_eq!(
        s.receipt(3_4000000),
        Receipt {
            paid: 3_4000000,
            saved: 0,
            status: SaveStatus::DepositFailed,
        }
    );

    assert_eq!(s.balance(&s.recipient), 3_4000000);
    assert_eq!(s.balance(&s.payer), START_BALANCE - 3_4000000);
    assert_eq!(s.balance(&s.stardust), 0);
    assert_eq!(s.balance(&s.pool), 0);
    assert_eq!(s.client().stats(&s.payer), Stats::default());
}

#[test]
fn a_full_pool_does_not_block_the_payment() {
    let s = Setup::with_supply_cap(0_5000000);

    let receipt = s.receipt(3_4000000);

    assert_eq!(receipt.status, SaveStatus::DepositFailed);
    assert_eq!(s.balance(&s.recipient), 3_4000000);
    assert_eq!(s.balance(&s.payer), START_BALANCE - 3_4000000);
    assert_eq!(s.balance(&s.stardust), 0);
}

#[test]
fn a_payment_the_token_refuses_is_a_clear_error_and_saves_nothing() {
    let s = Setup::new();
    s.block(&s.recipient);

    assert_eq!(
        s.client()
            .mock_all_auths()
            .try_pay(&s.payer, &s.recipient, &s.usdc, &3_4000000),
        Err(Ok(Error::PaymentFailed))
    );
    assert_eq!(s.balance(&s.payer), START_BALANCE);
    assert_eq!(s.client().stats(&s.payer), Stats::default());
}

#[test]
fn a_refused_withdrawal_is_a_clear_error_and_keeps_the_savings() {
    let s = Setup::new();
    s.pay(3_4000000);
    s.block(&s.payer);
    let before = s.client().stats(&s.payer);

    assert_eq!(
        s.client().mock_all_auths().try_withdraw_all(&s.payer),
        Err(Ok(Error::WithdrawFailed))
    );
    assert_eq!(s.client().stats(&s.payer), before);
}

#[test]
fn a_payer_who_cannot_afford_the_round_up_still_pays() {
    let s = Setup::new();
    TokenClient::new(&s.env, &s.usdc)
        .mock_all_auths()
        .transfer(&s.payer, &s.recipient, &0_5000000);

    // 0.1 is left after the payment, but the round-up is 0.6.
    let amount = START_BALANCE - 0_6000000;
    assert_eq!(
        s.receipt(amount),
        Receipt {
            paid: amount,
            saved: 0,
            status: SaveStatus::InsufficientBalance,
        }
    );

    assert_eq!(s.balance(&s.payer), 0_1000000);
}

#[test]
fn receipt_reports_a_saved_round_up_and_an_exact_amount() {
    let s = Setup::new();

    assert_eq!(
        s.receipt(3_4000000),
        Receipt {
            paid: 3_4000000,
            saved: 0_6000000,
            status: SaveStatus::Saved,
        }
    );
    assert_eq!(
        s.receipt(3 * ONE),
        Receipt {
            paid: 3 * ONE,
            saved: 0,
            status: SaveStatus::ExactAmount,
        }
    );
}

#[test]
fn stats_track_payments_and_withdrawals() {
    let s = Setup::new();
    s.pay(3_4000000);
    s.pay(5 * ONE);
    s.pay(1_7500000);
    s.client().mock_all_auths().withdraw(&s.payer, &0_2000000);

    assert_eq!(
        s.client().stats(&s.payer),
        Stats {
            total_saved: 0_8500000,
            total_withdrawn: 0_2000000,
            round_ups: 2,
            current_value: 0_6500000,
            pool_position: 0_6500000,
        }
    );
    assert_eq!(s.client().stats(&s.recipient), Stats::default());
}

#[test]
fn stats_separate_stardust_savings_from_the_users_own_blend_supply() {
    let s = Setup::new();
    s.blend_direct(&s.payer, 0, 10 * ONE);
    s.pay(3_4000000);

    let stats = s.client().stats(&s.payer);
    assert_eq!(stats.total_saved, 0_6000000);
    assert_eq!(stats.current_value, 0_6000000);
    assert_eq!(stats.pool_position, 10_6000000);
    assert_eq!(s.client().saved(&s.payer), 10_6000000);
}

#[test]
fn withdraw_all_pays_out_every_unit_including_yield() {
    let s = Setup::new();
    s.pay(3_4000000);
    s.accrue_a_year_of_yield();
    s.pay(2_1234567); // a second deposit at a share price that does not divide evenly
    let value = s.client().stats(&s.payer).current_value;
    assert!(value > 0_6000000 + 0_8765433, "no yield: {value}");
    let before = s.balance(&s.payer);

    assert_eq!(s.client().mock_all_auths().withdraw_all(&s.payer), value);

    assert_eq!(s.balance(&s.payer) - before, value);
    let stats = s.client().stats(&s.payer);
    assert_eq!(stats.total_withdrawn, value);
    assert_eq!((stats.current_value, stats.pool_position), (0, 0));
    assert!(pool::Client::new(&s.env, &s.pool)
        .get_positions(&s.payer)
        .supply
        .is_empty());
}

#[test]
fn withdraw_all_leaves_the_users_own_blend_supply_alone() {
    let s = Setup::new();
    s.blend_direct(&s.payer, 0, 10 * ONE);
    s.pay(3_4000000);

    assert_eq!(
        s.client().mock_all_auths().withdraw_all(&s.payer),
        0_6000000
    );

    let stats = s.client().stats(&s.payer);
    assert_eq!((stats.current_value, stats.pool_position), (0, 10 * ONE));
}

#[test]
fn savings_already_taken_out_through_blend_are_not_counted_twice() {
    let s = Setup::new();
    s.pay(3_4000000);
    s.blend_direct(&s.payer, 1, 0_6000000); // the user withdraws directly from Blend
    assert_eq!(s.client().stats(&s.payer).current_value, 0);

    s.pay(1_9000000);
    s.blend_direct(&s.payer, 0, 10 * ONE); // and later supplies money of their own

    assert_eq!(
        s.client().mock_all_auths().withdraw_all(&s.payer),
        0_1000000
    );
    assert_eq!(s.client().stats(&s.payer).pool_position, 10 * ONE);
}

#[test]
fn withdrawing_with_nothing_saved_is_a_clear_error() {
    let s = Setup::new();
    let client = s.client();

    assert_eq!(
        client.mock_all_auths().try_withdraw_all(&s.payer),
        Err(Ok(Error::NothingSaved))
    );
    assert_eq!(
        client.mock_all_auths().try_withdraw(&s.payer, &ONE),
        Err(Ok(Error::NothingSaved))
    );
}

#[test]
fn withdraw_all_fails_without_the_users_signature() {
    let s = Setup::new();
    s.pay(3_4000000);

    assert!(s.client().try_withdraw_all(&s.payer).is_err());
    assert_eq!(s.client().saved(&s.payer), 0_6000000);
}

#[test]
fn withdraw_rejects_non_positive_amounts() {
    let s = Setup::new();
    s.pay(3_4000000);
    for amount in [0, -1] {
        assert_eq!(
            s.client().mock_all_auths().try_withdraw(&s.payer, &amount),
            Err(Ok(Error::InvalidAmount))
        );
    }
}

#[test]
fn paying_yourself_is_rejected() {
    let s = Setup::new();
    assert_eq!(
        s.client()
            .mock_all_auths()
            .try_pay(&s.payer, &s.payer, &s.usdc, &3_4000000),
        Err(Ok(Error::SelfPayment))
    );
}

#[test]
fn paying_more_than_the_balance_is_a_clear_error() {
    let s = Setup::new();
    assert_eq!(
        s.client()
            .mock_all_auths()
            .try_pay(&s.payer, &s.recipient, &s.usdc, &(START_BALANCE + 1)),
        Err(Ok(Error::InsufficientBalance))
    );
}

#[test]
fn initialisation_cannot_be_repeated() {
    let s = Setup::new();
    let args: Vec<Val> = (s.recipient.clone(), s.recipient.clone()).into_val(&s.env);
    s.env.mock_all_auths();

    let again = s.env.try_invoke_contract::<(), soroban_sdk::Error>(
        &s.stardust,
        &Symbol::new(&s.env, "__constructor"),
        args,
    );

    assert!(again.is_err());
    assert_eq!(s.pay(3_4000000), 0_6000000); // still uses the original pool and token
}

#[test]
#[should_panic(expected = "Error(Contract, #8)")]
fn initialisation_rejects_a_token_the_pool_does_not_list() {
    let s = Setup::new();
    let other = s
        .env
        .register_stellar_asset_contract_v2(s.payer.clone())
        .address();
    s.env.register(Stardust, (s.pool.clone(), other));
}

#[test]
fn a_round_up_emits_an_event() {
    let s = Setup::new();
    s.pay(3_4000000);

    assert_eq!(
        s.env.events().all().filter_by_contract(&s.stardust),
        [RoundUp {
            payer: s.payer.clone(),
            recipient: s.recipient.clone(),
            token: s.usdc.clone(),
            paid: 3_4000000,
            saved: 0_6000000,
        }
        .to_xdr(&s.env, &s.stardust)]
    );
}

#[test]
fn a_skipped_save_emits_an_event_with_the_reason() {
    let s = Setup::new();
    let skipped = |paid: i128, reason: SaveStatus| {
        SaveSkipped {
            payer: s.payer.clone(),
            recipient: s.recipient.clone(),
            token: s.usdc.clone(),
            paid,
            reason,
        }
        .to_xdr(&s.env, &s.stardust)
    };

    s.pay(3 * ONE);
    assert_eq!(
        s.env.events().all().filter_by_contract(&s.stardust),
        [skipped(3 * ONE, SaveStatus::ExactAmount)]
    );

    s.freeze_pool();
    s.pay(3_4000000);
    assert_eq!(
        s.env.events().all().filter_by_contract(&s.stardust),
        [skipped(3_4000000, SaveStatus::DepositFailed)]
    );
}

#[test]
fn withdrawals_emit_the_amount_actually_withdrawn() {
    let s = Setup::new();
    s.pay(3_4000000);
    let withdrawn = |amount: i128| {
        Withdraw {
            user: s.payer.clone(),
            amount,
        }
        .to_xdr(&s.env, &s.stardust)
    };

    s.client().mock_all_auths().withdraw(&s.payer, &0_2000000);
    assert_eq!(
        s.env.events().all().filter_by_contract(&s.stardust),
        [withdrawn(0_2000000)]
    );

    s.client().mock_all_auths().withdraw_all(&s.payer);
    assert_eq!(
        s.env.events().all().filter_by_contract(&s.stardust),
        [withdrawn(0_4000000)]
    );
}

#[test]
fn user_records_are_kept_alive_for_months() {
    let s = Setup::new();
    s.pay(3_4000000);

    let ttl = s.env.as_contract(&s.stardust, || {
        s.env
            .storage()
            .persistent()
            .get_ttl(&DataKey::Account(s.payer.clone()))
    });
    assert!(ttl >= 100 * 17_280, "expires after {ttl} ledgers");
}

/// The user signs the exact Blend request, but interest keeps accruing until the transaction is
/// confirmed. The request must therefore not depend on the current value of the savings.
#[test]
fn a_signed_full_withdrawal_stays_valid_while_interest_accrues() {
    let s = Setup::new();
    let signed_amount = || {
        let (_, call) = s.env.auths().first().unwrap().clone();
        let AuthorizedFunction::Contract((_, _, args)) = &call.sub_invocations[0].function else {
            panic!("expected a call to Blend");
        };
        let requests: Vec<pool::Request> = args.get_unchecked(3).into_val(&s.env);
        requests.get_unchecked(0).amount
    };
    let withdraw_all = || {
        let paid_out = s.client().mock_all_auths().withdraw_all(&s.payer);
        (signed_amount(), paid_out)
    };
    let withdraw_too_much = || {
        let paid_out = s.client().mock_all_auths().withdraw(&s.payer, &(100 * ONE));
        (signed_amount(), paid_out)
    };

    s.pay(3_4000000);
    let first = withdraw_all();
    s.pay(3_4000000);
    s.accrue_a_year_of_yield();
    let second = withdraw_all();
    assert_ne!(first.1, second.1, "the payouts should differ by the yield");
    assert_eq!(first.0, second.0);

    s.pay(3_4000000);
    let first = withdraw_too_much();
    s.pay(3_4000000);
    s.accrue_a_year_of_yield();
    let second = withdraw_too_much();
    assert_ne!(first.1, second.1, "the payouts should differ by the yield");
    assert_eq!(first.0, second.0);
}

/// With the user's own supply in the same pool, Blend cannot be asked for "everything", so the
/// amount is rounded down to 0.0001 to stay the same for as long as possible.
#[test]
fn withdraw_all_next_to_the_users_own_supply_leaves_at_most_a_trace() {
    let s = Setup::new();
    s.pay(3_4000000);
    s.accrue_a_year_of_yield();
    s.blend_direct(&s.payer, 0, 10 * ONE);
    let before = s.client().stats(&s.payer);

    let paid_out = s.client().mock_all_auths().withdraw_all(&s.payer);

    let after = s.client().stats(&s.payer);
    assert_eq!(paid_out % 0_0001000, 0);
    assert!(before.current_value - paid_out < 0_0001000);
    assert!(after.current_value < 0_0001000);
    let own = |stats: &Stats| stats.pool_position - stats.current_value;
    assert!((own(&before) - own(&after)).abs() <= 1); // Blend rounds by one base unit
}
