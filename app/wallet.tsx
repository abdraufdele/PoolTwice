"use client";
import {useCallback, useEffect, useRef, useState} from "react";
import {format, units, UNIT} from "../lib/decision";
import {testnetSigningEligibility} from "../lib/earn";
import {lookupDeposit, NETWORK, SubmissionRejected, submitAndVerify, VAULT} from "../lib/testnet";
import {readTestPosition} from "../lib/testnet-evidence";
import {expiredMessage, secondsLeft, testFailure, testIntent, TestnetProtection, type TestCheck, type TestPreview} from "../lib/testnet-protection";

const explorer = "https://stellar.expert/explorer/testnet/";
type Position = Awaited<ReturnType<typeof readTestPosition>>;
type Pending = {hash: string; account: string; amount: bigint};
type Receipt = Awaited<ReturnType<typeof lookupDeposit>> & {amount: bigint};
const pendingKey = "pooltwice.testnet.pending";

function rememberPending(tx?: Pending) {
  // Save only public lookup details. Never persist an envelope or approval.
  try {
    if (tx) sessionStorage.setItem(pendingKey, JSON.stringify({...tx, amount: String(tx.amount)}));
    else sessionStorage.removeItem(pendingKey);
  } catch { /* In-memory protection still works when storage is disabled. */ }
}

function TestResult({preview, label}: {preview: TestPreview; label: string}) {
  const {intent} = preview;
  return <div className="card">
    <p className="eyebrow">{label}</p>
    <h2>{format(intent.amount)} test XLM</h2>
    {"reason" in preview ? <p><span className="status unknown">Can’t verify</span> {preview.reason}</p> : <>
      <p><span className={"status " + preview.decision.status}>{preview.decision.status === "pass" ? "Within cap" : "Over cap"}</span>
        {" "}· {format(intent.cap)}% vault cap</p>
      <p>Vault share of checked XLM<br/><strong>≈ {format(preview.decision.beforePercent)}% → {format(preview.decision.afterPercent)}%</strong></p>
      <p>Vault value · {format(preview.decision.before)} → {format(preview.decision.after)} test XLM</p>
      <p><strong>Maximum fee · {format(preview.evidence.fee)} test XLM</strong><br/>
        Remaining available · {format(preview.decision.remaining)} test XLM</p>
      {preview.evidence.fee > intent.amount && <p className="note">The maximum network fee exceeds this deposit. Review the fee in Varial before signing.</p>}
      {preview.decision.status === "over" && !preview.decision.candidate &&
        <p>No positive smaller candidate is available under this cap.</p>}
      <details>
        <summary>Simulation ledger {preview.evidence.ledger.toLocaleString("en-US")}</summary>
        <p>{preview.evidence.owned.toString()} existing + {preview.evidence.minted.toString()} minted share units.
          Total supply before deposit · {preview.evidence.supply.toString()} units.
          Managed funds · {format(preview.evidence.total)} test XLM.</p>
        <p>Minimum {format(intent.minimum)} test XLM · Auto-invest off</p>
        <p style={{overflowWrap:"anywhere"}}>Unsigned transaction hash · {preview.evidence.hash}</p>
      </details>
      <p className="muted">Checked {new Date(preview.evidence.checkedAt).toUTCString()}<br/>
        Expires {new Date(preview.evidence.expiresAt).toUTCString()}</p>
    </>}
  </div>;
}

export function WalletDemo() {
  const [flow] = useState(() => new TestnetProtection());
  const [position, setPosition] = useState<Position>();
  const [amount, setAmount] = useState("0.1");
  const [limit, setLimit] = useState("0.001");
  const [check, setCheck] = useState<TestCheck>();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending>();
  const [receipt, setReceipt] = useState<Receipt>();
  const [retry, setRetry] = useState(false);
  const [walletNotice, setWalletNotice] = useState("");
  const [, tick] = useState(0);
  const lock = useRef(false);
  const walletVersion = useRef(0);
  const account = position?.account;
  const input = units(amount), cap = units(limit);
  const intent = account && input && cap !== null && cap <= 100n * UNIT
    ? testIntent(account, input, cap) : null;
  const active = check && intent && testnetSigningEligibility(flow, check, intent).active;
  const revised = check?.revised;
  const original = check?.original;
  const remaining = check && secondsLeft(check);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(pendingKey) ?? "null");
      if (saved && /^[a-f0-9]{64}$/.test(saved.hash) && /^G[A-Z2-7]{55}$/.test(saved.account) &&
          /^[1-9][0-9]{0,15}$/.test(saved.amount)) {
        setPending({...saved, amount: BigInt(saved.amount)});
      }
    } catch { /* Storage may be unavailable. */ }
  }, []);

  function invalidate() {
    flow.clear();
    setCheck(undefined);
    setNote("");
  }

  const observe = useCallback((expected: string, state: Parameters<TestnetProtection["observeWallet"]>[1]) => {
    const status = flow.observeWallet(expected, state);
    if (status === "match") {
      setWalletNotice("");
      return;
    }
    walletVersion.current++;
    setCheck(undefined);
    setRetry(true);
    if (status === "unavailable") {
      setWalletNotice("Varial couldn’t confirm the account and network. Your amount is saved. Re-simulate when the wallet responds.");
    } else {
      setPosition(undefined);
      setWalletNotice(status === "network" ? "Wallet network changed. Reconnect on Stellar Testnet."
        : "Wallet account changed. Reconnect on Stellar Testnet.");
    }
  }, [flow]);

  useEffect(() => {
    if (!account) return;
    let stopped = false;
    let watcher: import("@stellar/freighter-api").WatchWalletChanges | undefined;
    import("@stellar/freighter-api").then(({WatchWalletChanges}) => {
      if (stopped) return;
      watcher = new WatchWalletChanges();
      watcher.watch(state => { if (!stopped) observe(account, state); });
    });
    return () => { stopped = true; watcher?.stop(); flow.clear(); };
  }, [account, flow, observe]);

  async function confirmAccount(expected: string) {
    const version = walletVersion.current;
    const wallet = await import("@stellar/freighter-api");
    const net = await wallet.getNetworkDetails().catch(() => undefined);
    const current = await wallet.getAddress().catch(() => undefined);
    if (version === walletVersion.current) {
      observe(expected, {address: current?.address, networkPassphrase: net?.networkPassphrase,
        error: net?.error || current?.error});
    }
    if (version !== walletVersion.current) throw new Error("Wallet check interrupted. Nothing was submitted.");
    return wallet;
  }

  useEffect(() => {
    if (!check || secondsLeft(check) === null) return;
    const update = () => {
      const left = secondsLeft(check);
      if (left === 0 && flow.clear(check)) {
        setCheck(undefined);
        setNote(lock.current ? "Testnet approval expired. Nothing was submitted. Close Varial if it’s open, then re-simulate the selected amount." : expiredMessage);
      }
      tick(left ?? 0);
    };
    update();
    const timer = window.setInterval(update, 250);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("focus", update);
    };
  }, [check, flow]);

  async function run(task: () => Promise<void>) {
    if (lock.current || (pending && task !== refreshStatus)) return;
    lock.current = true;
    setBusy(true);
    try {
      await task();
    } catch (error) {
      invalidate();
      const expired = task === sign && check && secondsLeft(check) === 0 && !(error instanceof SubmissionRejected);
      setNote(expired ? expiredMessage : error instanceof Error ? error.message : "Couldn’t verify the Testnet deposit.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function connect() {
    invalidate();
    setWalletNotice("");
    setNote("Connecting to Varial on Stellar Testnet…");
    const wallet = await import("@stellar/freighter-api");
    const connection = await wallet.isConnected();
    if (!connection.isConnected) throw new Error("Open this page in a browser with the Varial extension installed.");
    const net = await wallet.getNetworkDetails();
    if (net.error || !net.networkPassphrase) throw new Error("Varial couldn’t confirm its network. Try connecting again.");
    if (net.networkPassphrase !== NETWORK) throw new Error("Switch Varial to Stellar Testnet first.");
    const access = await wallet.requestAccess();
    if (access.error || !access.address) throw new Error("Wallet access was not approved.");
    setNote("Reading available XLM and vault shares…");
    const current = await readTestPosition(access.address).catch(error => {throw new Error(testFailure(error));});
    await confirmAccount(access.address);
    setPosition(current);
    setNote("");
  }

  async function simulate() {
    if (!intent) return;
    invalidate();
    setRetry(true);
    setNote("Checking the exact deposit and a smaller amount if needed…");
    await confirmAccount(intent.account);
    const result = await flow.check(intent);
    if (!result) {
      setNote("The check was interrupted. Re-simulate the selected amount.");
      return;
    }
    await confirmAccount(intent.account);
    const last = result.revised ?? result.original;
    if ("evidence" in last) setPosition(last.evidence);
    setCheck(result);
    setNote("");
  }

  function showStatus(tx: Pending, result: Awaited<ReturnType<typeof lookupDeposit>>) {
    setNote("");
    if (!result.ledger) return;
    rememberPending();
    setPending(undefined);
    setReceipt({...result, amount: tx.amount});
  }

  async function refreshStatus() {
    if (!pending) return;
    setNote("Checking Testnet confirmation…");
    showStatus(pending, await lookupDeposit(pending.hash, pending.account, pending.amount));
  }

  async function sign() {
    if (!check || !intent || !active || pending) return;
    setNote("Rechecking your Testnet position…");
    const {transaction, wallet} = await flow.prepareSigning(check, intent, confirmAccount);
    setNote("Review the exact test XLM deposit and fee in Varial.");
    const signed = await wallet.signTransaction(transaction.toXDR(), {networkPassphrase: NETWORK, address: intent.account})
      .catch(() => undefined);
    flow.requireApproval(check, intent);
    if (signed?.error || !signed?.signedTxXdr || signed.signerAddress !== intent.account)
      throw new Error("The expected wallet didn’t sign. Nothing was submitted. Re-simulate to retry.");
    setNote("Rechecking the signed deposit before submission…");
    await flow.recheck(check, intent);
    await confirmAccount(intent.account);
    const tx = flow.signedTransaction(check, intent, signed.signedTxXdr);
    const submission = {hash: active.evidence.hash, account: intent.account, amount: intent.amount};
    rememberPending(submission);
    if (secondsLeft(check) === 0) {
      rememberPending();
      throw new Error(expiredMessage);
    }
    setCheck(undefined);
    setReceipt(undefined);
    setPosition(undefined);
    setPending(submission);
    setNote("Submitting to Stellar Testnet…");
    try {
      const result = await submitAndVerify(tx, intent.account, intent.amount, () => {
        setNote("Submitted. Waiting for Testnet confirmation…");
      });
      showStatus(submission, result);
    } catch (error) {
      if (error instanceof SubmissionRejected) {
        rememberPending();
        setPending(undefined);
        throw error;
      }
      setNote("Confirmation unavailable. Check this transaction’s status before making another deposit.");
    }
  }

  return <section className="card wallet" id="testnet">
    <p className="eyebrow">VARIAL · STELLAR TESTNET ONLY</p>
    <h2>Protect a test XLM deposit</h2>
    <p>Check concentration in <a href={explorer + "contract/" + VAULT}>one DeFindex vault</a>.
      This uses your connected Testnet account. Mainnet examples and other assets are excluded.</p>
    <p className="note">PoolTwice checks the vault’s share of available test XLM plus your vault position.
      Reserves and selling liabilities are excluded. The projection deducts the maximum transaction fee.
      The cap applies only in this app.</p>
    <button type="button" onClick={() => run(connect)} disabled={busy || !!pending}>{position ? "Refresh Testnet balances" : "Connect Varial on Testnet"}</button>
    {position && <>
      <p><a href={explorer + "account/" + position.account}>{position.account.slice(0,8)}…{position.account.slice(-6)}</a> · Ledger {position.ledger.toLocaleString("en-US")}</p>
      <p>Wallet · {format(position.balance)} test XLM<br/>
        Available before fees · {format(position.available)} test XLM<br/>
        Vault · {position.owned.toString()} share units worth approximately {format(position.owned * position.total / position.supply)} test XLM</p>
      <div className="inputs">
        <label>Deposit (test XLM)<input inputMode="decimal" value={amount} disabled={busy || !!pending} onChange={e=>{invalidate();setAmount(e.target.value);}}/></label>
        <label>Vault cap (%)<input inputMode="decimal" value={limit} disabled={busy || !!pending} onChange={e=>{invalidate();setLimit(e.target.value);}}/></label>
      </div>
      <p><button type="button" disabled={busy || !intent || !!pending} onClick={() => run(simulate)}>
        {retry && intent ? `Re-simulate ${format(intent.amount)} test XLM` : "Check Testnet deposit"}</button></p>
      {!intent && <p>Enter a positive test XLM amount and a cap from 0 to 100%, with up to seven decimal places.</p>}
    </>}
    {check && original && intent && <>
      <div className={revised ? "panels" : ""}>
        <TestResult label="Original Testnet deposit" preview={original}/>
        {revised && <TestResult label="Revised Testnet deposit" preview={revised}/>}
      </div>
      {remaining != null && <p role="timer"><strong>{remaining}s remaining</strong> · Re-simulate for fresh evidence if you need more time.</p>}
      {revised && !check.selected && <p><button type="button"
        disabled={busy || !remaining || !("decision" in revised) || revised.decision.status !== "pass"}
        onClick={() => {
          const selected = flow.useSmaller(check, intent);
          if (selected) {setAmount(format(revised.intent.amount));setCheck(selected);}
        }}>Use smaller Testnet amount</button></p>}
      {!active && <p className="note">Signing blocked. Only a fresh, selected, within-cap amount can be signed.</p>}
      {active && <p><button type="button" disabled={busy || !!pending} onClick={() => run(sign)}>
        Sign {format(active.intent.amount)} test XLM in Varial</button> · Maximum fee {format(active.evidence.fee)} test XLM</p>}
    </>}
    {walletNotice && <p role="alert">{walletNotice}</p>}
    {note && <p role="status">{note}</p>}
    {pending && <div>
      <p role="status">Confirmation pending for {format(pending.amount)} test XLM · <a href={explorer + "tx/" + pending.hash}>Inspect Testnet transaction</a></p>
      <button type="button" disabled={busy} onClick={() => run(refreshStatus)}>Check transaction status</button>
    </div>}
    {receipt && <p role="status"><a href={explorer + "tx/" + receipt.hash}>Testnet receipt</a>
      {" "}· Ledger {receipt.ledger} · {"failed" in receipt && receipt.failed ? "Transaction failed" : receipt.verified
        ? "Confirmed exact transfer of " + format(receipt.amount) + " test XLM to the vault"
        : "Transaction confirmed. Exact transfer unverified."}</p>}
  </section>;
}
