import "server-only";
import { randomInt } from "node:crypto";
import { FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";
import { sessionIsCurrent } from "./access-policy";

export const ACCOUNT_NUMBER = /^[1-9][0-9]{11}$/;
const UID = /^[a-zA-Z0-9_-]{1,128}$/;

// A private, server-managed index reserves each number permanently. Never replace a reservation.
export async function ensureAccountNumber(db: Firestore, uid: string, actor: {uid:string;role:"USER"|"ADMIN";authTime:number}): Promise<string> {
  if (!UID.test(uid) || !UID.test(actor.uid)) throw Error("Invalid customer");
  return db.runTransaction(async tx => {
    const profileRef = db.collection("profiles").doc(uid);
    const [p,a,w] = await Promise.all([tx.get(profileRef),tx.get(db.collection("profiles").doc(actor.uid)),tx.get(db.collection("accounts").doc(uid))]);
    const profile=p.data(), caller=a.data(), wallet=w.data();
    if (!caller || caller.user_id!==actor.uid || caller.role!==actor.role || !sessionIsCurrent(caller,actor.authTime) || (actor.role==="ADMIN"?caller.status!=="ACTIVE":actor.uid!==uid||!["ACTIVE","FROZEN"].includes(caller.status))) throw Error("Access denied");
    if (!profile || profile.user_id!==uid || profile.role!=="USER" || !wallet || wallet.user_id!==uid) throw Error("Wallet unavailable");
    return reserveNumber(db,tx,uid,profile.account_number,number=>tx.update(profileRef,{account_number:number}));
  });
}
// Call before any writes in the surrounding transaction.
export async function reserveNumber(db:Firestore,tx:Transaction,uid:string,existing:unknown,save:(number:string)=>void):Promise<string>{
  if (!UID.test(uid)) throw Error("Invalid customer");
  if (existing!==undefined){
    if(typeof existing!=="string" || !ACCOUNT_NUMBER.test(existing)) throw Error("Invalid stored account number");
    const index=(await tx.get(db.collection("wallet_account_numbers").doc(existing))).data();
    if(index?.user_id!==uid) throw Error("Account number mapping mismatch");
    return existing;
  }
  for(let i=0;i<8;i++){
    const number=String(randomInt(100000000000,1000000000000));
    const ref=db.collection("wallet_account_numbers").doc(number);
    if((await tx.get(ref)).exists)continue;
    tx.create(ref,{user_id:uid,created_at:FieldValue.serverTimestamp()});
    save(number); return number;
  }
  throw Error("Could not reserve account number");
}
export async function resolveAccountNumber(db:Firestore,tx:Transaction,number:string){
  if(!ACCOUNT_NUMBER.test(number))return null;
  const idx=(await tx.get(db.collection("wallet_account_numbers").doc(number))).data();
  const uid=idx?.user_id;
  if(typeof uid!=="string"||!UID.test(uid))return null;
  const [p,w]=await Promise.all([tx.get(db.collection("profiles").doc(uid)),tx.get(db.collection("accounts").doc(uid))]);
  const profile=p.data();
  if(!profile||profile.user_id!==uid||profile.role!=="USER"||profile.account_number!==number||w.data()?.user_id!==uid)return null;
  return {uid,accountNumber:number,fullName:typeof profile.full_name==="string"?profile.full_name:"Customer",status:String(profile.status??"UNKNOWN")};
}
