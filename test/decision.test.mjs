import test from "node:test";
import assert from "node:assert/strict";
import {evaluate,units,format} from "../lib/decision.ts";
test("derives 600 and checks the one-stroop boundary",()=>{
  assert.equal(format(evaluate("shared",units("1000"),8000n).max),"600");
  assert.equal(evaluate("shared",units("600"),8000n).status,"pass");
  assert.equal(evaluate("shared",units("600.0000001"),8000n).status,"over");
});
test("normal pass; unknown route doesn't invent a verdict",()=>{
  assert.equal(evaluate("distinct",units("1000"),8000n).status,"pass");
  assert.deepEqual(evaluate("unknown",units("1000"),8000n),{status:"unknown"});
});
test("no deposit if already over cap; reject excess and invalid units",()=>{
  assert.equal(evaluate("distinct",units("1"),4000n).max,0n);
  assert.equal(evaluate("shared",units("1001"),8000n).status,"invalid");
  assert.equal(units("1e3"),null);
});
test("idle cash still buys existing exposure and caps correctly",()=>{
  const a=evaluate("shared",units("1000"),7400n,false);
  assert.equal(a.after,units("1500"));
  assert.equal(a.status,"over");
  assert.equal(evaluate("shared",a.max,7400n,false).status,"pass");
  assert.equal(evaluate("shared",a.max+1n,7400n,false).status,"over");
});
