import { xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { failedFromStaleSimulation } from "./stale-simulation";

const result = (base64: string) => xdr.TransactionResult.fromXDR(base64, "base64");

describe("failedFromStaleSimulation", () => {
  it("recognises the withdrawal that failed while another wallet used the same pool", () => {
    // Transaction 0497f606...: "refundable resource fee was not sufficient to cover the ledger
    // storage rent: 32086 > 8221"
    expect(failedFromStaleSimulation(result("AAAAAAAARxr/////AAAAAQAAAAAAAAAY////+wAAAAA="))).toBe(
      true,
    );
  });

  it("does not retry a call the contract itself refused", () => {
    expect(failedFromStaleSimulation(result("AAAAAAAARxr/////AAAAAQAAAAAAAAAY/////gAAAAA="))).toBe(
      false,
    );
  });
});
