import test from 'node:test';
import assert from 'node:assert/strict';
import {assessAccount} from '../lib/account-decision.ts';
import {units} from '../lib/decision.ts';
const u=n=>units(String(n));
const b=(owned, pool='same')=>({vault:'Beans', pool, total:u(1000), invested:u(1000), idle:0n,supply:u(1000),owned:u(owned)});
const m=(owned, pool='same')=>({vault:'Meru', pool, total:u(1000), invested:u(1000), idle:0n,supply:u(1000),owned:u(owned)});
const assess=(cash,beans,meru,amount,cap=8000n,supplied=amount,minted=amount)=>assessAccount(u(cash),beans,meru,u(amount),u(minted),u(supplied),cap);

test('measured cash and both vault positions count once; exact shared-pool resize',()=>{
 const d=assess(1000,b(600),m(400),1000);
 assert.equal(d.status,'over'); assert.equal(d.beansValue,u(600)); assert.equal(d.meruValue,u(400));
 assert.equal(d.totalBefore,u(2000)); assert.equal(d.totalAfter,u(2000));
 assert.equal(d.pools.length,1); assert.equal(d.pools[0].before,u(1000)); assert.equal(d.pools[0].after,u(2000));
 assert.equal(d.candidate,u(600));
 const fit=assess(1000,b(600),m(400),600);
 assert.equal(fit.status,'pass'); assert.equal(fit.pools[0].after,u(1600)); assert.equal(fit.remainingCash,u(400));
});
test('a base unit over the exact cap fails even if rounded display matches',()=>{
 const d=assessAccount(u(1000),b(600),m(400),u(600)+1n,u(600)+1n,u(600)+1n,8000n);
 assert.equal(d.status,'over');
 assert.equal(assess(1000,b(600),m(400),600).status,'pass');
});
test('distinct pools are compared independently, including existing Meru ownership',()=>{
 const d=assess(500,b(100,'source'),m(400,'target'),500,6000n);
 assert.equal(d.status,'over'); assert.equal(d.pools.length,2);
 assert.deepEqual(d.pools.map(p=>[p.pool,p.before,p.after,p.over]),[['source',u(100),u(100),false],['target',u(400),u(900),true]]);
 assert.equal(d.candidate,u(200));
});
test('idle deposit gains existing exposure; owned shares in both positions are included',()=>{
 const d=assess(1000,b(600),m(400),1000,6400n,0);
 assert.equal(d.status,'over'); assert.equal(d.pools[0].before,u(1000)); assert.equal(d.pools[0].after,u(1300));
 assert.equal(d.candidate,u(280));
});
test('existing over-cap position offers no speculative resize',()=>{
 const d=assess(100,b(600),m(400),100,5000n);
 assert.equal(d.status,'over'); assert.equal(d.candidate,null);
});
test('zero shares are allowed when explicitly measured, not absent',()=>{
 assert.equal(assess(1000,b(0),m(0),100,8000n).status,'pass');
 assert.equal(assess(1000,{...b(0),owned:undefined},m(0),100).status,'unknown');
 assert.equal(assess(1000,b(0),null,100).status,'unknown');
});
test('insufficient cash, share balance over supply and inconsistent funds fail closed',()=>{
 assert.equal(assess(10,b(0),m(0),11).status,'unknown');
 assert.equal(assess(1000,b(1001),m(0),100).status,'unknown');
 assert.equal(assess(1000,b(0),{...m(0),idle:1n},100).status,'unknown');
 assert.equal(assess(1000,b(0),m(0),100,8000n,100,99).status,'unknown');
});
test('post-mint rounding uses actual post-deposit portfolio value',()=>{
 const meru={vault:'Meru',pool:'pool',owned:1n,supply:3n,total:10n,invested:10n,idle:0n};
 const beans={vault:'Beans',pool:'pool',owned:0n,supply:1n,total:1n,invested:1n,idle:0n};
 // 4 token-base units mint 1 share, not a fractional 1.2 share. Exact post share value is 7.
 const d=assessAccount(10n,beans,meru,4n,1n,4n,6000n);
 assert.equal(d.status,'pass'); assert.equal(d.totalBefore,13n); assert.equal(d.totalAfter,13n);
 assert.equal(d.meruValue,3n); assert.equal(d.meruValueAfter,7n);
});
