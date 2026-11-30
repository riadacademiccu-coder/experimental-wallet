import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { canUseService, sessionIsCurrent } from "./access-policy";
import { resolveAccountNumber } from "./account-number";
// Fixed per-user time window, durable across serverless instances. No secrets in QR.
export async function findQrRecipient(db:Firestore, user:{uid:string;authTime:number}, number:string, mode:"lookup"|"pay") {
  const limit = mode === "lookup" ? 20 : 12;
  const now = Math.floor(Date.now()/60000);
  return db.runTransaction(async tx=>{
    const rateRef=db.collection("wallet_qr_rate_limits").doc(user.uid);
    const [sender,rate]=await Promise.all([tx.get(db.collection("profiles").doc(user.uid)),tx.get(rateRef)]);
    const profile=sender.data(), old=rate.data();
    if(profile?.user_id!==user.uid || profile.role!=="USER" || !canUseService(profile,"qr_payment") || !sessionIsCurrent(profile,user.authTime))return {kind:"denied"} as const;
    const previous=old?.window===now?old:undefined;
    const count=typeof previous?.[mode]==="number"?previous[mode]:0;
    if(count>=limit)return {kind:"limited"} as const;
    const target=await resolveAccountNumber(db,tx,number);
    const receiver=target&&target.uid!==user.uid?(await tx.get(db.collection("profiles").doc(target.uid))).data():null;
    tx.set(rateRef,{window:now,lookup:mode==="lookup"?count+1:previous?.lookup??0,pay:mode==="pay"?count+1:previous?.pay??0});
    if(!target||target.uid===user.uid||!canUseService(receiver,"qr_receive"))return {kind:"unavailable"} as const;
    return {kind:"ok",target} as const;
  });
}
