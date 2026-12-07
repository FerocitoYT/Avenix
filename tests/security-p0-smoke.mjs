import { test } from "node:test";
import assert from "node:assert/strict";
const base = process.env.SECURITY_TEST_BASE_URL || "http://127.0.0.1:3000";
if (!["localhost","127.0.0.1"].includes(new URL(base).hostname)) throw new Error("Run only against an isolated local test instance");
const cases = [
  ["GET","/api/quotes",403],
  ["GET","/api/admin/quotes",403],
  ["GET","/api/checkout/status?orderId=test",401],
  ["GET","/api/customer/bots",401],
  ["GET","/api/customer/security",401],
  ["GET","/api/bot/custom-instance",401],
  ["POST","/api/bots/test/action",401],
  ["POST","/api/bot/custom-instance",401],
  ["POST","/api/customer/reconcile-payment",401]
];
for (const [method,path,status] of cases) test(method+" "+path+" rejects anonymous access",async()=>{
  const response=await fetch(base+path,{method,redirect:"manual",signal:AbortSignal.timeout(10000),...(method==="POST"?{headers:{"Content-Type":"application/json"},body:"{}"}:{})});
  assert.equal(response.status,status);
});
test("cross-site state-changing request is rejected",async()=>{
  const response=await fetch(base+"/api/contact",{method:"POST",headers:{"Content-Type":"application/json","Origin":"https://untrusted.example","Sec-Fetch-Site":"cross-site"},body:"{}",signal:AbortSignal.timeout(10000)});
  assert.equal(response.status,403);
});
