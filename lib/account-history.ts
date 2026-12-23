import type {AccountEarnResult,AccountPreview} from "./account.ts";

// Display-only evidence. Deliberately not an AccountEarnResult: it carries no
// selection handle, active intent, eligibility, signing or resize authority.
export type HistoricalAccountEvidence=Readonly<{
  kind:"expired"; expiredAt:number; original?:AccountPreview; revised?:AccountPreview; selectedAtCheck:boolean;
}>;

export function expiredAccountEvidence(result:AccountEarnResult,now=Date.now()):HistoricalAccountEvidence|undefined {
  if(result.expiresAt===null||now<result.expiresAt)return;
  const verified=(p:AccountPreview|undefined)=>p&&p.decision.status!=="unknown"&&
    p.evidence.deposit.status==="Simulated"&&!!p.evidence.portfolio;
  if(!verified(result.original)&&!verified(result.revised))return;
  // Copy only the proof display fields, and remove candidate values from any
  // known result. No historical data is passed to the protection session.
  const display=(p:AccountPreview|undefined):AccountPreview|undefined=>{
    if(!p)return;
    const copy=structuredClone(p);
    if(copy.decision.status!=="unknown")copy.decision.candidate=null;
    return copy;
  };
  return Object.freeze({kind:"expired",expiredAt:result.expiresAt,original:display(result.original),
    revised:display(result.revised),selectedAtCheck:result.selected});
}
