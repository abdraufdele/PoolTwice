import {isTemporalRetry,retryFresh} from "./fresh-check.ts";
import {Networks,StrKey} from "@stellar/stellar-sdk";
import {BPS} from "./decision.ts";
import {usdcId, type DepositEvidence} from "./deposit.ts";
import {freshnessMs,vaults} from "./mainnet.ts";
import {assessAccount,type AccountDecision,type AccountVault} from "./account-decision.ts";

export const accountScope = "Available USDC + known Beans/Meru USDC vault shares only" as const;
export function accountIntent(account: string,amount: bigint,invest: boolean,cap: bigint) {
  return Object.freeze({network:Networks.PUBLIC,asset:usdcId,account,vault:vaults.Meru,beansVault:vaults.Beans,
    amount,minimum:amount,invest,cap,scope:accountScope} as const);
}
export type AccountIntent=ReturnType<typeof accountIntent>;
export function validAccountIntent(intent:AccountIntent) {
  if (!intent || typeof intent.account!=="string" || !StrKey.isValidEd25519PublicKey(intent.account) ||
    typeof intent.amount!=="bigint" || intent.amount<=0n || intent.amount>9223372036854775807n ||
    typeof intent.cap!=="bigint" || intent.cap<0n || intent.cap>BPS || typeof intent.invest!=="boolean") return false;
  return sameIntent(intent,accountIntent(intent.account,intent.amount,intent.invest,intent.cap));
}
function sameIntent(a:AccountIntent,b:AccountIntent) {
  const names=Object.keys(b) as (keyof AccountIntent)[];
  return Object.keys(a).length===names.length && names.every(n=>a[n]===b[n]);
}
export type MeasuredVault=AccountVault & Readonly<{strategy:string; allocationLedger:number; configLedger:number; ownedLedger:number}>;
export type MeasuredPortfolio=Readonly<{account:string;network:string;asset:string;available:bigint;balance:bigint;selling:bigint;sequence:bigint;
  cashLedger:number;beans:MeasuredVault;meru:MeasuredVault}>;
export type AccountEvidence=Readonly<{deposit:DepositEvidence;portfolio?:MeasuredPortfolio;reason?:string}>;
export type AccountPreview=Readonly<{intent:AccountIntent;evidence:AccountEvidence;decision:AccountDecision}>;
const unknownDecision=(reason:string):AccountDecision=>({status:"unknown",reason});

function measured(v:MeasuredVault, expected:string) {
  return v && v.vault===expected && StrKey.isValidContract(v.strategy) && StrKey.isValidContract(v.pool) &&
    !Object.values(vaults).includes(v.strategy) && !Object.values(vaults).includes(v.pool) &&
    v.strategy!==usdcId && v.pool!==usdcId && v.strategy!==v.pool;
}

export function evaluateAccountEvidence(evidence:AccountEvidence,intent:AccountIntent,now=Date.now()):AccountDecision {
  const d=evidence.deposit,p=evidence.portfolio;
  if (!validAccountIntent(intent)) return unknownDecision("Unsupported public account, asset, vault, deposit or cap.");
  if (d?.status!=="Simulated") return unknownDecision(d?.reason??"Couldn’t verify the exact deposit.");
  if (evidence.reason || !p) return unknownDecision(evidence.reason??"Supported wallet balances are unavailable.");
  if (d.intent.network!==intent.network || d.intent.asset!==intent.asset || d.intent.vault!==intent.vault ||
    d.intent.source!==intent.account || d.intent.depositor!==intent.account || d.intent.amount!==intent.amount ||
    d.intent.minimum!==intent.minimum || d.intent.invest!==intent.invest ||
    p.account!==intent.account || p.network!==intent.network || p.asset!==intent.asset) return unknownDecision("Evidence does not match this exact account and deposit intent.");
  const {beans,meru}=p;
  if (!measured(beans,vaults.Beans) || !measured(meru,vaults.Meru) || meru.strategy!==d.strategy || meru.pool!==d.pool ||
      meru.total!==d.totalBefore || meru.supply!==d.supplyBefore || meru.idle!==d.idleBefore || meru.invested!==d.investedBefore ||
      (beans.strategy===meru.strategy && beans.pool!==meru.pool) ||
      [beans.pool,meru.pool].some(id=>[beans.strategy,meru.strategy].includes(id))) return unknownDecision("Vault shares, strategy or pool evidence disagree.");
  if (!d.funding || d.funding.owner!==intent.account || d.funding.sequence!==p.sequence ||
    d.funding.available!==p.available || d.funding.balance!==p.balance || d.funding.selling!==p.selling ||
    typeof p.sequence!=="bigint" || p.sequence<0n || ![p.balance,p.selling,p.available].every(n=>typeof n==="bigint") || p.balance<0n || p.selling<0n ||
    p.available!==p.balance-p.selling || p.available<0n || p.available<intent.amount) return unknownDecision("Available USDC is insufficient or unverified.");
  const ledgers=[p.cashLedger,beans.allocationLedger,beans.configLedger,beans.ownedLedger,meru.allocationLedger,
      meru.configLedger,meru.ownedLedger,d.referenceLedger,d.accountLedger,d.ledger,d.configLedger];
  if (!ledgers.every(n=>Number.isSafeInteger(n)&&n>0) || Math.max(...ledgers)-Math.min(...ledgers)>2 ||
      p.cashLedger!==d.accountLedger || meru.allocationLedger!==d.ledger || meru.configLedger!==d.configLedger ||
      beans.configLedger<beans.allocationLedger || beans.ownedLedger>d.ledger || meru.ownedLedger>d.ledger ||
      Math.max(d.referenceLedger,d.accountLedger)>d.ledger || d.configLedger<d.ledger ||
      ![now,d.checkedAt,d.expiresAt].every(Number.isSafeInteger) || d.checkedAt>now ||
      d.expiresAt<=now || d.expiresAt>d.checkedAt+freshnessMs+5000 ||
      (intent.invest? d.supplied<=0n : d.supplied!==0n)) return unknownDecision("Account or simulation evidence expired or ledger readings disagree.");
  return assessAccount(p.available,beans,meru,intent.amount,d.shares,d.supplied,intent.cap);
}

export function compatibleAccount(a:AccountEvidence,b:AccountEvidence) {
  const x=a.deposit,y=b.deposit,p=a.portfolio,q=b.portfolio;
  if (x.status!=="Simulated" || y.status!=="Simulated" || !p || !q) return false;
  if (p.account!==q.account || p.asset!==q.asset || p.network!==q.network || p.available!==q.available ||
      p.balance!==q.balance || p.selling!==q.selling || p.sequence!==q.sequence || p.cashLedger>q.cashLedger || x.checkedAt>y.checkedAt ||
      x.referenceLedger>y.referenceLedger || x.ledger>y.ledger || x.configLedger>y.configLedger) return false;
  for(const k of ["beans","meru"] as const) {
    const u=p[k],v=q[k];
    if(u.vault!==v.vault||u.pool!==v.pool||u.strategy!==v.strategy||u.owned!==v.owned ||
      u.allocationLedger>v.allocationLedger||u.configLedger>v.configLedger||u.ownedLedger>v.ownedLedger||
      (u.configLedger===v.configLedger&&u.supply!==v.supply)||
      (u.allocationLedger===v.allocationLedger&&(u.supply!==v.supply||u.total!==v.total||u.idle!==v.idle||u.invested!==v.invested))) return false;
  }
  return true;
}
type AccountCheck={intent:AccountIntent; original:AccountEvidence; revised?:AccountEvidence; selected:boolean};
export type AccountEarnResult=Readonly<{intent:AccountIntent|null;scope:typeof accountScope;verdict:"pass"|"over"|"unknown";
  reason:string;original?:AccountPreview;revised?:AccountPreview;canUseSmaller:boolean;selected:boolean;eligibleAmount:bigint|null;
  expiresAt:number|null;canSign:false;signingReason:string}>;
const readOnly = {scope:accountScope,canSign:false,signingReason:"Mainnet is read-only. Other wallet assets and positions are not covered."} as const;
function unknown(reason:string):AccountEarnResult {
  return {...readOnly,intent:null,verdict:"unknown",reason,canUseSmaller:false,selected:false,eligibleAmount:null,expiresAt:null};
}
type Simulate=(intent:AccountIntent)=>Promise<AccountEvidence>;
export class AccountProtection {
  #generation=0;
  #current?: {check:AccountCheck;result:AccountEarnResult};
  readonly #simulate:Simulate;
  constructor(simulate:Simulate){this.#simulate=simulate;}
  clear(){this.#generation++;this.#current=undefined;}
  async #safe(intent:AccountIntent):Promise<AccountEvidence>{
    try{return await this.#simulate(intent);}catch{
      return {deposit:{status:"Unknown",intent:{network:intent.network,asset:intent.asset,vault:intent.vault,source:intent.account,
        depositor:intent.account,amount:intent.amount,minimum:intent.minimum,invest:intent.invest},checkedAt:Date.now(),
        reason:"Mainnet evidence unavailable. Check again."}};
    }
  }
  async check(intent:AccountIntent):Promise<AccountEarnResult|undefined>{
    this.clear(); if(!validAccountIntent(intent)) return unknown("Enter a valid public Stellar account, positive USDC amount and cap.");
    const input=accountIntent(intent.account,intent.amount,intent.invest,intent.cap), generation=this.#generation;
    const current=()=>generation===this.#generation;
    const check=await retryFresh(async()=>{
      const original=await this.#safe(input);
      if(!current())return;
      const first=evaluateAccountEvidence(original,input);
      const candidate=first.status==="over"?first.candidate:null;
      const revised=candidate!==null?await this.#safe(accountIntent(input.account,candidate,input.invest,input.cap)):undefined;
      if(!current())return;
      return {intent:input,original,revised,selected:false};
    },attempt=>{
      const first=evaluateAccountEvidence(attempt.original,input);
      const candidate=first.status==="over"?first.candidate:null;
      const second=candidate!==null&&attempt.revised?evaluateAccountEvidence(attempt.revised,accountIntent(input.account,candidate,input.invest,input.cap)):undefined;
      return [first,second].some(d=>d?.status==="unknown"&&isTemporalRetry(d.reason));
    },current);
    if(!current()||!check)return;
    return this.#report(check,input);
  }
  review(intent:AccountIntent):AccountEarnResult {
    if(!this.#current)return unknown("Run a fresh check for this deposit.");
    return this.#report(this.#current.check,intent);
  }
  useSmaller(result:AccountEarnResult,intent:AccountIntent):AccountEarnResult {
    if(!this.#current || result!==this.#current.result)return unknown("This result has been replaced. Check the current deposit.");
    const check=this.#current.check;
    const fresh=this.#report(check,intent);
    if(!fresh.canUseSmaller||!fresh.revised||!check.revised){this.clear();return unknown("The smaller amount is unverified, expired or changed. Check again.");}
    return this.#report({...check,selected:true},fresh.revised.intent);
  }
  #report(check:AccountCheck,current:AccountIntent):AccountEarnResult{
    const {intent,original,revised,selected}=check;
    const first:AccountPreview={intent,evidence:original,decision:evaluateAccountEvidence(original,intent)};
    const candidate=first.decision.status==="over"?first.decision.candidate:null;
    const secondIntent=candidate!==null?accountIntent(intent.account,candidate,intent.invest,intent.cap):null;
    let second:AccountPreview|undefined;
    if(secondIntent&&revised){
      const d=evaluateAccountEvidence(revised,secondIntent);
      second={intent:secondIntent,evidence:revised,decision:d.status!=="unknown"&&!compatibleAccount(original,revised)?
        unknownDecision("Account positions or pool reads changed between the checks. Check again."):d};
    }
    const active=selected?secondIntent:intent;
    const expiries=[original.deposit,revised?.deposit].flatMap(x=>x?.status==="Simulated"?[x.expiresAt]:[]);
    const expiresAt=expiries.length?Math.min(...expiries):null;
    if(!active||!validAccountIntent(current)||!sameIntent(current,active)|| (expiresAt!==null&&expiresAt<=Date.now())){
      this.clear();return unknown("Evidence expired or the account or deposit changed. Check again.");
    }
    const verified=second?.decision.status==="pass";
    const d=selected?second?.decision:first.decision;
    if(!d){this.clear();return unknown("Couldn’t verify the selected amount.");}
    const eligible=selected?verified:first.decision.status==="pass"&&!revised;
    // Keep internal checks private and clone the evidence shown to a host.
    const result:AccountEarnResult=Object.freeze({...readOnly,intent:active,verdict:d.status,
      reason:d.status==="unknown"?d.reason:d.status==="pass"?"The exact deposit fits the cap for the measured assets.":"The simulated deposit exceeds the selected cap in the measured scope.",
      original:structuredClone(first),revised:structuredClone(second),selected,canUseSmaller:!selected&&verified,eligibleAmount:eligible?active.amount:null,expiresAt});
    this.#current={check,result};return result;
  }
}
