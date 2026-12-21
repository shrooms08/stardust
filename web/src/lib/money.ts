/** Money arithmetic. Amounts are whole numbers of USDC base units (7 decimals), never floats. */
import { USDC_UNIT } from "./config";

const CENT = USDC_UNIT / 100n;

export type AmountProblem =
  | "empty"
  | "not_a_number"
  | "not_positive"
  | "too_many_decimals"
  | "too_large";
export type ParsedAmount = { ok: true; amount: bigint } | { ok: false; problem: AmountProblem };

/** Reads what a person typed, such as "3.40". Up to 2 decimals. */
export function parseAmount(text: string): ParsedAmount {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: false, problem: "empty" };
  const match = /^(\d*)(?:\.(\d*))?$/.exec(trimmed);
  const [whole = "", decimals = ""] = match?.slice(1) ?? [];
  if (!match || whole + decimals === "") return { ok: false, problem: "not_a_number" };
  if (decimals.length > 2) return { ok: false, problem: "too_many_decimals" };
  const amount = BigInt(whole || "0") * USDC_UNIT + BigInt(decimals.padEnd(2, "0")) * CENT;
  if (amount === 0n) return { ok: false, problem: "not_positive" };
  if (amount >= 1_000_000_000n * USDC_UNIT) return { ok: false, problem: "too_large" };
  return { ok: true, amount };
}

/** What Stardust saves on a payment: the distance to the next whole dollar. */
export function roundUpOf(amount: bigint): bigint {
  return (USDC_UNIT - (amount % USDC_UNIT)) % USDC_UNIT;
}

export type PaymentPreview = {
  amount: bigint;
  /** Goes to savings. 0 unless `outcome` is "saves". */
  saving: bigint;
  /** Leaves the wallet altogether. */
  total: bigint;
  outcome: "saves" | "exact_amount" | "round_up_not_affordable" | "balance_too_low";
};

/** What a payment will do, following the same rules as the contract's pay(). */
export function previewPayment(amount: bigint, balance: bigint): PaymentPreview {
  const roundUp = roundUpOf(amount);
  const outcome =
    balance < amount
      ? "balance_too_low"
      : roundUp === 0n
        ? "exact_amount"
        : balance - amount < roundUp
          ? "round_up_not_affordable"
          : "saves";
  const saving = outcome === "saves" ? roundUp : 0n;
  return { amount, saving, total: amount + saving, outcome };
}

/** Interest earned so far. Blend rounds down by one base unit, which must not show as a loss. */
export function yieldEarned(stats: {
  currentValue: bigint;
  totalWithdrawn: bigint;
  totalSaved: bigint;
}): bigint {
  const earned = stats.currentValue + stats.totalWithdrawn - stats.totalSaved;
  return earned > 0n ? earned : 0n;
}

/** The part of the savings that came from round-ups and is still there, without the interest. */
export function keptSavings(stats: {
  currentValue: bigint;
  totalWithdrawn: bigint;
  totalSaved: bigint;
}): bigint {
  const kept = stats.totalSaved - stats.totalWithdrawn;
  if (kept < 0n) return 0n;
  return kept < stats.currentValue ? kept : stats.currentValue;
}

/** "3.40", rounded to the nearest cent. Screens never show more than two decimals. */
export function formatMoney(amount: bigint): string {
  return formatCents((amount + CENT / 2n) / CENT);
}

/** Whether an amount would be shown as "0.00". */
export function showsAsZero(amount: bigint): boolean {
  return amount < CENT / 2n;
}

/** Interest, which is often a fraction of a cent: "less than 0.01". */
export function formatEarned(amount: bigint): string {
  return amount > 0n && amount < CENT ? "less than 0.01" : formatMoney(amount);
}

/**
 * "3.39" for 3.395. For balances, which should not look larger than they are. Blend rounds down by
 * one base unit now and then, so a balance under 0.0001 short of a cent still counts as that cent.
 */
export function formatMoneyDown(amount: bigint): string {
  return formatCents((amount + CENT / 100n - 1n) / CENT);
}

function formatCents(cents: bigint): string {
  const whole = (cents / 100n).toString().replace(/\B(?=(\d{3})+$)/g, ",");
  return `${whole}.${(cents % 100n).toString().padStart(2, "0")}`;
}
