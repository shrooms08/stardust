import { expect, it } from "vitest";
import { checkRecipient, shortAddress } from "./recipient";

const ACCOUNT = "GBHDEM7A3LSLA2DGWZPWCNQSQJJ25HOHUMITWGWK7HIH7A2PZ7VF2UZC";
const WALLET = "CBJJHPIDWGZN55MULTG6NBDLSGDAGBQZV63AASQBLPVNJEEVCJB3HO36";

it("accepts G and C addresses and trims spaces", () => {
  expect(checkRecipient(` ${ACCOUNT} `, WALLET)).toEqual({ ok: true, address: ACCOUNT });
  expect(checkRecipient(WALLET, ACCOUNT)).toEqual({ ok: true, address: WALLET });
});

it("refuses typos, secret keys, empty text and the user's own wallet", () => {
  expect(checkRecipient("", WALLET)).toEqual({ ok: false, problem: "empty" });
  expect(checkRecipient(ACCOUNT.slice(0, -1) + "A", WALLET)).toEqual({ ok: false, problem: "invalid" });
  expect(checkRecipient("S" + ACCOUNT.slice(1), WALLET)).toEqual({ ok: false, problem: "invalid" });
  expect(checkRecipient(WALLET, WALLET)).toEqual({ ok: false, problem: "own_wallet" });
});

it("shortens addresses", () => {
  expect(shortAddress(WALLET)).toBe("CBJJ...HO36");
});
