import "server-only";
import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { canUseService, canSignIn, sessionIsCurrent } from "@/lib/firebase/access-policy";
import { ACCOUNT_NUMBER } from "@/lib/firebase/account-number";
import { parseRange, summarize, checkedAmount, StatementError, MAX_LEDGER_RECORDS } from "./core";
import { buildStatementPdf } from "./pdf";
const UID=/^[a-zA-Z0-9_-]{1,128}$/;
const headers={"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff"};
const fail=(message:string,status:number)=>NextResponse.json({success:false,error:message},{status,headers});
export async function statementPost(request:NextRequest,adminMode:boolean){
 if(request.headers.get("origin")!==request.nextUrl.origin)return fail("Invalid request origin.",403);
 if(!request.headers.get("content-type")?.toLowerCase().includes("application/json"))return fail("JSON required.",415);
 const actor=await getCurrentWalletUser();if(!actor||actor.role!==(adminMode?"ADMIN":"USER"))return fail("Access denied.",403);
 try{
  const raw=await request.text();if(raw.length>3000)return fail("Request too large.",413);
  let body:Record<string,unknown>;try{const p:unknown=JSON.parse(raw);if(!p||typeof p!=="object"||Array.isArray(p))throw Error();body=p as Record<string,unknown>;}catch{return fail("Invalid request.",400);}
  const range=parseRange(body.from,body.to);const target=adminMode?body.targetUid:actor.uid;
  if(typeof target!=="string"||!UID.test(target)||(!adminMode&&"targetUid" in body))return fail("Invalid customer.",400);
  const reason=typeof body.reason==="string"?body.reason.trim():"";if(adminMode&&(reason.length<5||reason.length>200))return fail("Enter an admin reason of 5–200 characters.",400);
  const db=getAdminDb(),profiles=db.collection("profiles"),id=`KBL-ST-${randomUUID()}`;
  const pdf=await db.runTransaction(async tx=>{
   const caller=(await tx.get(profiles.doc(actor.uid))).data();
   if(!caller||caller.user_id!==actor.uid||caller.role!==actor.role||!canSignIn(caller)||!sessionIsCurrent(caller,actor.authTime)||(!adminMode&&!canUseService(caller,"statement")))throw new StatementError("Statement access is restricted.",403);
   const [p,a]=await Promise.all([tx.get(profiles.doc(target)),tx.get(db.collection("accounts").doc(target))]);const profile=p.data(),account=a.data();
   if(!profile||profile.user_id!==target||profile.role!=="USER"||!account||account.user_id!==target)throw new StatementError("Customer wallet not found.",404);
   const number=profile.account_number;
   if(typeof number!=="string"||!ACCOUNT_NUMBER.test(number))throw new StatementError("Account number is not ready. Open the dashboard or customer control panel first.",409);
   const mapping=(await tx.get(db.collection("wallet_account_numbers").doc(number))).data();if(mapping?.user_id!==target)throw new StatementError("Account number mapping could not be verified.",409);
   // Equality only: no new composite index; read every owned record to account for withdrawal review dates.
   const ledger=await tx.get(db.collection("transactions").where("user_id","==",target).limit(MAX_LEDGER_RECORDS+1));
   const summary=summarize(ledger.docs.map(doc=>({id:doc.id,data:doc.data()})),target,range);
   const available=checkedAmount(account.available_balance_poisha),held=checkedAmount(account.held_balance_poisha);
   const result=buildStatementPdf({id,name:typeof profile.full_name==="string"?profile.full_name:"Customer",accountNumber:number,status:typeof profile.status==="string"&&["ACTIVE","FROZEN","SUSPENDED"].includes(profile.status)?profile.status:"UNKNOWN",generatedAt:new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Dhaka",dateStyle:"medium",timeStyle:"short"}).format(new Date()),range,available,held,summary});
   if(adminMode)tx.create(db.collection("admin_audit_logs").doc(),{actor_user_id:actor.uid,target_user_id:target,action:"ADMIN_GENERATE_STATEMENT",statement_id:id,period_from:range.from,period_to:range.to,reason,created_at:FieldValue.serverTimestamp()});
   return result;
  });
  // Copy into a plain ArrayBuffer for compatibility with DOM BodyInit typings.
  const bodyBuffer=new ArrayBuffer(pdf.byteLength);new Uint8Array(bodyBuffer).set(pdf);
  return new Response(bodyBuffer,{headers:{...headers,"Content-Type":"application/pdf","Content-Disposition":`attachment; filename="${id}.pdf"`}});
 }catch(e){if(e instanceof StatementError)return fail(e.message,e.status);console.error("Wallet statement generation failed",e);return fail("Statement unavailable. Retry later or ask the administrator to review server logs.",500);}
}
