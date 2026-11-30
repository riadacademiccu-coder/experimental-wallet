import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { ACCOUNT_NUMBER, ensureAccountNumber } from "@/lib/firebase/account-number";
import { millis, SAFE_ID } from "@/lib/firebase/communication";
import Composer from "./Composer";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export default async function Communications({searchParams}:{searchParams:Promise<{uid?:string;account?:string}>}){
 const admin=await getCurrentWalletUser();if(!admin)redirect("/firebase-login");if(admin.role!=="ADMIN")redirect("/firebase-dashboard");
 const params=await searchParams;const uid=typeof params.uid==="string"&&SAFE_ID.test(params.uid)?params.uid:"";const db=getAdminDb();
 let account=typeof params.account==="string"&&ACCOUNT_NUMBER.test(params.account)?params.account:"";
 if(!account&&uid)try{account=await ensureAccountNumber(db,uid,admin);}catch{/* Legacy prefill link can fail safely. */}
 let history:{id:string;title:string;message:string;kind:string;audience:string;target:string;status:string;date:number}[]=[];let failed=false;
 try{const s=await db.collection("communications").orderBy("created_at","desc").limit(50).get();history=s.docs.map(d=>{const x=d.data();return {id:d.id,title:String(x.title??""),message:String(x.message??""),kind:String(x.kind??""),audience:String(x.audience??""),target:String(x.target_account_number??x.target_user_id??""),status:String(x.status??""),date:millis(x.created_at)};});}catch{failed=true;}
 return <main className="min-h-screen bg-[#F8FAFC] px-4 py-8 text-slate-900"><div className="mx-auto max-w-5xl space-y-6"><Link href="/firebase-admin" className="text-sm font-bold text-blue-700">← Admin dashboard</Link><header><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Kids Bank · Communication</p><h1 className="mt-2 text-3xl font-extrabold">Notifications & announcements</h1><p className="mt-2 text-sm text-slate-500">Send a private in-app message or publish a notice to all customers.</p></header><Composer initialAccount={account} history={history} failed={failed}/></div></main>;
}
