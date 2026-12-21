/** Turns every error, status and refusal into plain words. Technical details belong in the console. */
import { TEST_DOLLARS, USDC_UNIT } from "./config";
import type { AmountProblem } from "./money";
import type { RecipientProblem } from "./recipient";

/** The contract's SaveStatus: what happened to the round-up of a payment. */
export type SaveStatus =
  "Saved" | "ExactAmount" | "TooSmall" | "InsufficientBalance" | "DepositFailed";

/** Why the server did not send test dollars. */
export type TestDollarsRefusal = "already_claimed" | "daily_cap" | "rate_limited" | "unavailable";

/** Sent by the server when one visitor makes too many requests. */
export const RATE_LIMITED = "RATE_LIMITED";

/** Marks errors from a Stellar server that has too much to do. Nothing was signed or sent. */
export const NETWORK_BUSY = "NETWORK_BUSY";

/** The Stardust contract's error codes, from contracts/stardust/src/lib.rs. */
const CONTRACT_ERRORS: Record<number, string> = {
  1: "Stardust only works with test USDC, so this payment was not sent.",
  2: "The amount has to be more than zero.",
  3: "You cannot pay yourself. Choose someone else's address.",
  4: "You do not have enough test dollars for this payment.",
  5: "The payment was refused. The person you are paying may not be able to receive test USDC yet.",
  6: "You have no Stardust savings to withdraw.",
  7: "The savings pool could not pay this out right now. Your savings are safe.",
  8: "The savings pool does not support this kind of money.",
};
const WITHDRAW_FAILED = 7;

/** The error and everything that caused it, outermost first. */
function chain(error: unknown): Error[] {
  const errors: Error[] = [];
  for (let e = error; e instanceof Error && errors.length < 10; e = e.cause) errors.push(e);
  return errors;
}

/** The Stardust error code inside an error, or null. Codes from other contracts are ignored. */
export function contractErrorCode(error: unknown): number | null {
  for (const { message } of chain(error)) {
    // The first code is the outermost one. Later ones come from contracts Stardust called.
    const code = Number(/Error\(Contract, #(\d+)\)/.exec(message)?.[1]);
    if (code) return code in CONTRACT_ERRORS ? code : null;
  }
  return null;
}

/** The savings pool refused a withdrawal. Signing the same withdrawal again often works. */
export function isWithdrawRefused(error: unknown): boolean {
  return contractErrorCode(error) === WITHDRAW_FAILED;
}

const OUTCOME_UNKNOWN = /confirmation timed out|request timed out|ended as NOT_FOUND/i;

const KNOWN_FAILURES: [pattern: RegExp, message: string][] = [
  [/NotAllowedError|AbortError/, "The passkey check was cancelled or timed out. Nothing was sent."],
  [
    /WebAuthn is not supported|WebAuthnNotSupported/,
    "This browser does not support passkeys. Try a current version of Safari, Chrome, Edge or Brave.",
  ],
  [
    /NETWORK_BUSY/,
    "Stellar's test network is busy right now. Nothing was sent. Try again in a moment.",
  ],
  [/RATE_LIMITED/, "Too many requests in a short time. Wait a few minutes and try again."],
  [
    OUTCOME_UNKNOWN,
    "We could not confirm whether this went through. Check your balance and history before you try again.",
  ],
  [
    /contract not found on-chain/,
    "No Stardust wallet was found for this passkey. Choose another passkey, or create a new wallet.",
  ],
  [
    /WalletProvenanceError|IndexerError/,
    "We could not look up this wallet. Wait a minute and try again.",
  ],
  [/WalletOwnershipError/, "This passkey does not unlock that wallet. Try another passkey."],
  [
    /WalletAmbiguousError/,
    "This passkey belongs to more than one wallet, so we cannot tell which one to open.",
  ],
  [
    /WalletCodeNotAcceptedError/,
    "This wallet was changed in another app and cannot be opened here.",
  ],
  [
    /Failed to fetch|NetworkError|Load failed/,
    "The connection failed. Check your internet and try again.",
  ],
];

/** Whether the transaction may or may not have gone through. */
export function isOutcomeUnknown(error: unknown): boolean {
  return chain(error).some((e) => OUTCOME_UNKNOWN.test(e.message));
}

/** One or two plain sentences for any error. */
export function explainError(error: unknown): string {
  const code = contractErrorCode(error);
  if (code !== null) return CONTRACT_ERRORS[code];
  const text = chain(error)
    .map((e) => `${e.name}: ${e.message}`)
    .join("\n");
  const known = KNOWN_FAILURES.find(([pattern]) => pattern.test(text));
  return known?.[1] ?? "Something went wrong and this was not completed. Please try again.";
}

/** Like `explainError`, for signing in. A browser gives the same answer for "cancelled" and "none". */
export function explainSignInError(error: unknown): string {
  const nothingChosen = chain(error).some((e) => e.name === "NotAllowedError");
  if (!nothingChosen) return explainError(error);
  return (
    "No passkey was chosen. If you do not have a wallet on this site yet, choose Create wallet. " +
    "Passkeys made on another address do not work here."
  );
}

/** Why nothing was saved, or null if the round-up was saved. */
export function explainSaveStatus(status: SaveStatus): string | null {
  switch (status) {
    case "Saved":
      return null;
    case "ExactAmount":
      return "This amount is already a whole number.";
    case "TooSmall":
      return "The round-up was too small for the savings pool.";
    case "InsufficientBalance":
      return "There was not enough left in your wallet for the round-up.";
    case "DepositFailed":
      return "The savings pool refused the deposit, so the round-up stayed in your wallet.";
  }
}

export function explainAmountProblem(problem: AmountProblem): string {
  switch (problem) {
    case "empty":
      return "Enter an amount.";
    case "not_a_number":
      return "Enter the amount as a number, such as 3.40.";
    case "not_positive":
      return "The amount has to be more than zero.";
    case "too_many_decimals":
      return "Use at most 2 decimal places.";
    case "too_large":
      return "That amount is too large.";
  }
}

export function explainRecipientProblem(problem: RecipientProblem): string {
  switch (problem) {
    case "empty":
      return "Enter the address to pay.";
    case "invalid":
      return "That is not a valid address. It should start with G or C and be 56 characters long.";
    case "own_wallet":
      return "That is your own wallet. Enter someone else's address.";
  }
}

export function testDollarsArrived(): string {
  return `${TEST_DOLLARS / USDC_UNIT} test dollars have arrived.`;
}

/** When the day's test dollars come back: midnight UTC, said as a rough time from `now`. */
function untilMidnightUtc(now: Date): string {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const hours = Math.ceil((next - now.getTime()) / 3_600_000);
  return hours <= 1 ? "in less than an hour" : `in about ${hours} hours`;
}

export function explainTestDollars(refusal: TestDollarsRefusal, now = new Date()): string {
  switch (refusal) {
    case "already_claimed":
      return `You have already claimed your ${TEST_DOLLARS / USDC_UNIT} test dollars.`;
    case "daily_cap":
      return `Test dollars have run out for today. More arrive at midnight UTC, ${untilMidnightUtc(now)}.`;
    case "rate_limited":
      return "Too many requests in a short time. Wait a few minutes and try again.";
    case "unavailable":
      return "Test dollars could not be sent right now. Please try again in a moment.";
  }
}
