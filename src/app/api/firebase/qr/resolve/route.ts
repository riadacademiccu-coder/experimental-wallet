import { NextRequest,NextResponse } from "next/server";
import { getAdminDb,getAdminAuth } from "@/lib/firebase/admin";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { canUseService } from "@/lib/firebase/access-policy";
import { ACCOUNT_NUMBER } from "@/lib/firebase/account-number";
import { findQrRecipient } from "@/lib/firebase/qr-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function reply(body:object,status=200){return NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});}
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==request.nextUrl.origin)return reply({error:"Invalid origin."},403);
 if(!request.headers.get("content-type")?.includes("application/json"))return reply({error:"JSON required."},415);
 const user=await getCurrentWalletUser();
 if(!user||user.role!=="USER"||!canUseService(user,"qr_payment"))return reply({error:"QR payment is restricted."},403);
 let number:unknown;try{const raw=await request.text();if(raw.length>300)return reply({error:"Invalid request."},400);number=JSON.parse(raw)?.accountNumber;}catch{return reply({error:"Invalid request."},400);}
 if(typeof number!=="string"||!ACCOUNT_NUMBER.test(number))return reply({error:"Invalid account number."},400);
 try{
  const found=await findQrRecipient(getAdminDb(),user,number,"lookup");
  if(found.kind==="limited")return reply({error:"Too many attempts. Try again in a minute."},429);
  if(found.kind==="denied")return reply({error:"QR payment is restricted."},403);
  if(found.kind!=="ok")return reply({error:"Recipient cannot receive QR payments."},409);
  const auth=await getAdminAuth().getUser(found.target.uid);
  if(auth.disabled||!auth.emailVerified)return reply({error:"Recipient cannot receive QR payments."},409);
  return reply({success:true,accountNumber:number,fullName:found.target.fullName});
 }catch(error){console.error("QR lookup failed",error);return reply({error:"Recipient could not be verified."},409);}
}
