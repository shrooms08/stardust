#![cfg(test)]
#![allow(clippy::zero_prefixed_literal, clippy::inconsistent_digit_grouping)] // 0_6000000 = 0.6 at 7 decimals

use super::*;
use blend_contract_sdk::{
    pool,
    testutils::{default_reserve_config, BlendFixture},
};
use soroban_sdk::{
    contract, contractimpl, contracttype,
    testutils::{Address as _, BytesN as _, Ledger, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    vec, Address, BytesN, Env, IntoVal, String, Symbol,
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
        let env = Env::default();
        env.ledger().set_timestamp(1_700_000_000);
        let deployer = Address::generate(&env);
        let asset = || {
            env.register_stellar_asset_contract_v2(deployer.clone())
                .address()
        };
        let (blnd, usdc) = (asset(), asset());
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
        pool_client
            .mock_all_auths()
            .queue_set_reserve(&usdc, &default_reserve_config());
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

    fn pay(&self, amount: i128) -> i128 {
        self.client()
            .mock_all_auths()
            .pay(&self.payer, &self.recipient, &self.usdc, &amount)
    }

    /// A third party borrows most of a deposit and a year passes, so suppliers earn interest.
    fn accrue_a_year_of_yield(&self) {
        let whale = Address::generate(&self.env);
        StellarAssetClient::new(&self.env, &self.usdc)
            .mock_all_auths()
            .mint(&whale, &(1_000 * ONE));
        let request = |request_type: u32, amount: i128| pool::Request {
            request_type,
            address: self.usdc.clone(),
            amount,
        };
        pool::Client::new(&self.env, &self.pool)
            .mock_all_auths()
            .submit(
                &whale,
                &whale,
                &whale,
                &vec![&self.env, request(2, 1_000 * ONE), request(4, 500 * ONE)],
            );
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

/// Known limit: once a pool share is worth more than one base unit, Blend refuses a deposit of a
/// single base unit (0.0000001). The whole payment then fails and no money moves.
#[test]
fn a_round_up_too_small_for_blend_reverts_the_whole_payment() {
    let s = Setup::new();
    s.pay(3_4000000);
    s.accrue_a_year_of_yield();
    let before = s.balance(&s.payer);

    let result = s
        .client()
        .mock_all_auths()
        .try_pay(&s.payer, &s.recipient, &s.usdc, &3_9999999);

    assert!(result.is_err());
    assert_eq!(s.balance(&s.payer), before);
}
