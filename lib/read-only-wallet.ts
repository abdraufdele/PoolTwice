import {Networks, StrKey} from "@stellar/stellar-sdk";

type Reply = {error?: unknown};
type WalletState = {address?: string; networkPassphrase?: string; error?: unknown};
// Deliberately no transaction, signature, secret, or submission methods.
export type PublicWallet = {
  isConnected(): Promise<Reply & {isConnected: boolean}>;
  requestAccess(): Promise<Reply & {address: string}>;
  getAddress(): Promise<Reply & {address: string}>;
  getNetworkDetails(): Promise<Reply & {networkPassphrase: string}>;
};

export type WalletStatus = "match" | "network" | "account" | "unavailable";
export function publicWalletStatus(expected: string, state: WalletState): WalletStatus {
  if (state.error || !state.networkPassphrase || !state.address ||
      !StrKey.isValidEd25519PublicKey(state.address)) return "unavailable";
  if (state.networkPassphrase !== Networks.PUBLIC) return "network";
  return state.address === expected ? "match" : "account";
}

export function walletStatusMessage(status: Exclude<WalletStatus, "match">): string {
  if (status === "network") return "Switch Varial to Stellar Mainnet, then reconnect. No money will move.";
  if (status === "account") return "Your wallet account changed. Reconnect to check the new account.";
  return "Couldn’t confirm your wallet. Reconnect or enter a public Stellar address.";
}

export async function verifyPublicWallet(wallet: PublicWallet, expected: string): Promise<WalletStatus> {
  try {
    const [address, network] = await Promise.all([wallet.getAddress(), wallet.getNetworkDetails()]);
    return publicWalletStatus(expected, {address:address.address, networkPassphrase:network.networkPassphrase,
      error:address.error || network.error});
  } catch {return "unavailable";}
}

// Caller invokes this only after a user clicks Connect wallet. Access requests
// return the public address, never sign a transaction or authenticate a spend.
export async function connectPublicWallet(wallet: PublicWallet): Promise<string> {
  const connected = await wallet.isConnected();
  if (connected.error || !connected.isConnected)
    throw new Error("Varial wallet was not found. Install Varial or enter a public Stellar address below.");
  const network = await wallet.getNetworkDetails();
  if (network.error || !network.networkPassphrase)
    throw new Error(walletStatusMessage("unavailable"));
  if (network.networkPassphrase !== Networks.PUBLIC)
    throw new Error(walletStatusMessage("network"));
  const access = await wallet.requestAccess();
  if (access.error || !StrKey.isValidEd25519PublicKey(access.address))
    throw new Error("Wallet access wasn’t approved or the address is unavailable. You can still enter a public address.");
  const status = await verifyPublicWallet(wallet, access.address);
  if (status !== "match") throw new Error(walletStatusMessage(status));
  return access.address;
}
