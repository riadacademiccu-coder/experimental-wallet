import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { sessionIsCurrent } from "@/lib/firebase/access-policy";
import { ACCOUNT_NUMBER, resolveAccountNumber } from "@/lib/firebase/account-number";
import { inbox, SAFE_ID, MESSAGE_KINDS, publishedCollection } from "@/lib/firebase/communication";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function reply(body: object, status = 200) { return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } }); }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin || !request.headers.get("content-type")?.includes("application/json")) return reply({ error: "Invalid request." }, 403);
  const admin = await getCurrentWalletUser();
  if (!admin || admin.role !== "ADMIN") return reply({ error: "Administrator access required." }, 403);
  let b: Record<string, unknown>;
  try { const raw = await request.text(); if (raw.length > 8000) return reply({error:"Request too large."},413); const v = JSON.parse(raw); if (!v || typeof v !== "object" || Array.isArray(v)) throw Error(); b = v; } catch { return reply({error:"Invalid request."},400); }
  const { action, operationId, audience, targetAccount, expectedUid, title, message, kind } = b;
  const db = getAdminDb();
  if(action==="lookup"){
    if(typeof targetAccount!=="string"||!ACCOUNT_NUMBER.test(targetAccount))return reply({error:"Enter a valid 12-digit account number."},400);
    try{
      const result=await db.runTransaction(async tx=>{
        const actor=(await tx.get(db.collection("profiles").doc(admin.uid))).data();
        if(!actor||actor.user_id!==admin.uid||actor.role!=="ADMIN"||actor.status!=="ACTIVE"||!sessionIsCurrent(actor,admin.authTime))return {status:403,customer:null};
        const customer=await resolveAccountNumber(db,tx,targetAccount);
        return {status:customer?200:404,customer};
      });
      return result.customer?reply({success:true,customer:result.customer}):reply({error:result.status===403?"Access denied.":"Account number not found. Open All Users to assign missing numbers."},result.status);
    }catch(e){console.error("Customer account lookup failed",e);return reply({error:"Customer lookup unavailable. Please retry."},500);}
  }
  if (typeof operationId !== "string" || !UUID.test(operationId) || (action !== "send" && action !== "archive")) return reply({error:"Invalid action."},400);
  if (action === "send" && (typeof title !== "string" || title.trim().length < 1 || title.trim().length > 100 || typeof message !== "string" || message.trim().length < 1 || message.trim().length > 1000 || !MESSAGE_KINDS.some(k => k === kind) || (audience !== "all" && audience !== "individual" && audience !== "active" && audience !== "frozen") || (audience === "individual" && (typeof targetAccount !== "string" || !ACCOUNT_NUMBER.test(targetAccount) || typeof expectedUid !== "string" || !SAFE_ID.test(expectedUid))))) return reply({error:"Check message, type and recipient."},400);
  const ref = db.collection("communications").doc(operationId);
  const audit = db.collection("admin_audit_logs").doc();
  try {
    const result = await db.runTransaction(async tx => {
      const [actorSnap, old] = await Promise.all([tx.get(db.collection("profiles").doc(admin.uid)), tx.get(ref)]);
      const actor = actorSnap.data();
      if (!actor || actor.user_id !== admin.uid || actor.role !== "ADMIN" || actor.status !== "ACTIVE" || !sessionIsCurrent(actor, admin.authTime)) return 403;
      if (action === "archive") {
        if (!old.exists || !["all","active","frozen"].includes(old.data()?.audience)) return 404;
        if (old.data()?.status === "ARCHIVED") return 200;
        tx.update(ref,{status:"ARCHIVED", archived_at:FieldValue.serverTimestamp(), archived_by:admin.uid});
        tx.delete(db.collection(publishedCollection(old.data()?.audience)).doc(operationId));
        tx.create(audit,{action:"ADMIN_ARCHIVE_ANNOUNCEMENT",actor_user_id:admin.uid,communication_id:operationId,created_at:FieldValue.serverTimestamp()});
        return 200;
      }
      const data = { title: String(title).trim(), message: String(message).trim(), kind: String(kind), audience, target_user_id: audience === "individual" ? expectedUid : null, ...(audience === "individual" ? {target_account_number: targetAccount} : {}), actor_user_id: admin.uid };
      if (old.exists) return Object.entries(data).every(([k,v]) => old.data()?.[k] === v) ? 200 : 409;
      if (audience === "individual") {
        const target=await resolveAccountNumber(db,tx,String(targetAccount));
        if (!target) return 404;
        if (target.uid !== expectedUid) return 409;
      }
      const payload = {title:data.title,message:data.message,kind:data.kind,created_at:FieldValue.serverTimestamp()};
      tx.create(ref,{...data,status:"PUBLISHED",created_at:FieldValue.serverTimestamp()});
      if (audience !== "individual") tx.create(db.collection(publishedCollection(audience)).doc(operationId),payload);
      else tx.create(inbox(db,String(expectedUid)).doc(`manual-${operationId}`),{...payload,read:false});
      tx.create(audit,{action:audience !== "individual" ? "ADMIN_PUBLISH_ANNOUNCEMENT" : "ADMIN_SEND_NOTIFICATION",actor_user_id:admin.uid,target_user_id:data.target_user_id,communication_id:operationId,created_at:FieldValue.serverTimestamp()});
      return 200;
    });
    return result === 200 ? reply({success:true}) : reply({error:result===404?"Customer or announcement not found.":result===409?"Recipient changed or operation ID already used. Verify the account number and retry.":"Access denied."},result);
  } catch { return reply({error:"Unable to confirm change. Refresh history before retrying."},500); }
}
