import { Address, Keypair, StrKey, hash, xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE } from "../config";

const bytes = (text: string) => new TextEncoder().encode(text);

/**
 * The account smart-account-kit names as the creator of every wallet. Its key is public on purpose:
 * it only makes wallet addresses predictable and has no power over the wallets.
 */
const DEPLOYER = Keypair.fromRawEd25519Seed(hash(bytes("openzeppelin-smart-account-kit")));

/** What makes a wallet's address unique: its creator, and the id of its first passkey. */
export function walletIdentity(passkeyId: Uint8Array): xdr.ContractIdPreimage {
  return xdr.ContractIdPreimage.contractIdPreimageFromAddress(
    new xdr.ContractIdPreimageFromAddress({
      address: Address.fromString(DEPLOYER.publicKey()).toScAddress(),
      salt: hash(passkeyId),
    }),
  );
}

/** The address of the wallet that was, or would be, created with a passkey. */
export function walletAddressOf(passkeyId: Uint8Array): string {
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(bytes(NETWORK_PASSPHRASE)),
      contractIdPreimage: walletIdentity(passkeyId),
    }),
  );
  return StrKey.encodeContract(hash(preimage.toXdr()));
}
