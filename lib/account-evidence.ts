import {Networks} from "@stellar/stellar-sdk";
import {intentFor, simulateDeposit, usdcId} from "./deposit.ts";
import {mainnetReader, readBeans, readShares, Unverified, requireData, vaults, type Reader} from "./mainnet.ts";
import {validAccountIntent, type AccountEvidence, type AccountIntent} from "./account.ts";
import type {rpc} from "@stellar/stellar-sdk";

type AccountReader=Reader & Pick<rpc.Server,"getHealth">;

// All the reads use the same verified Stellar Mainnet RPC and the caller's
// public account. No signatures, private material, or submission route.
export async function simulateAccount(intent:AccountIntent, reader:AccountReader=mainnetReader()):Promise<AccountEvidence>{
  const failure=(reason:string):AccountEvidence=>({deposit:{status:"Unknown",
    intent:intentFor(intent.amount,intent.invest,intent.account),checkedAt:Date.now(),reason}});
  try{
    requireData(validAccountIntent(intent),"Unsupported Stellar account or deposit intent.");
    const network=await reader.getNetwork();
    requireData(network.passphrase===Networks.PUBLIC,"Couldn’t verify Stellar mainnet.");
    const paired={
      getNetwork:async()=>network,getHealth:reader.getHealth.bind(reader),
      getLedgerEntries:reader.getLedgerEntries.bind(reader),simulateTransaction:reader.simulateTransaction.bind(reader),
    };
    // Finish the share getters before simulating. A later ownership read cannot
    // establish the portfolio that owned the shares at the deposit ledger.
    const [ownedBeans,ownedMeru]=await Promise.all([
      readShares(paired,"Beans",intent.account),readShares(paired,"Meru",intent.account),
    ]);
    const [beans,deposit]=await Promise.all([
      readBeans(paired,intent.account),simulateDeposit(intent.amount,paired,intent.invest,intent.account),
    ]);
    if(deposit.status!=="Simulated")return {deposit};
    requireData(beans.asset===usdcId && beans.network===Networks.PUBLIC && beans.vault===vaults.Beans &&
      ownedBeans.vault===vaults.Beans && ownedMeru.vault===vaults.Meru && ownedBeans.owner===intent.account &&
      ownedMeru.owner===intent.account && deposit.funding.owner===intent.account,"The USDC vault or account reads disagree.");
    const portfolio={
      account:intent.account,network:Networks.PUBLIC,asset:usdcId,available:deposit.funding.available,
      balance:deposit.funding.balance,selling:deposit.funding.selling,sequence:deposit.funding.sequence,cashLedger:deposit.accountLedger,
      beans:{vault:beans.vault,pool:beans.pool,strategy:beans.strategy,total:beans.total,idle:beans.idle,invested:beans.invested,
        supply:beans.supply,owned:ownedBeans.units,allocationLedger:beans.ledger,configLedger:beans.configLedger,ownedLedger:ownedBeans.ledger},
      meru:{vault:vaults.Meru,pool:deposit.pool,strategy:deposit.strategy,total:deposit.totalBefore,idle:deposit.idleBefore,
        invested:deposit.investedBefore,supply:deposit.supplyBefore,owned:ownedMeru.units,
        allocationLedger:deposit.ledger,configLedger:deposit.configLedger,ownedLedger:ownedMeru.ledger},
    };
    return {deposit,portfolio};
  }catch(error){return failure(error instanceof Unverified?error.message:"Couldn’t read the supported Stellar account, share balances or vault funds. Check again.");}
}
