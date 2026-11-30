import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { canUseService } from "@/lib/firebase/access-policy";
import { ensureAccountNumber } from "@/lib/firebase/account-number";
import { qrPayload } from "@/lib/firebase/qr-format";
import QRCode from "@/lib/vendor/qr";
import QrClient from "./QrClient";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export default async function Page(){
 const user=await getCurrentWalletUser();if(!user)redirect("/firebase-login");if(user.role!=="USER")redirect("/firebase-admin");
 const pay=canUseService(user,"qr_payment"),receive=canUseService(user,"qr_receive");
 let number="",path="",size=0;
 if(receive){try{number=await ensureAccountNumber(getAdminDb(),user.uid,user);const qr=new QRCode(-1,0);qr.addData(qrPayload(number));qr.make();size=qr.getModuleCount()+8;const cells=[];for(let y=0;y<size-8;y++)for(let x=0;x<size-8;x++)if(qr.isDark(y,x))cells.push(`M${x+4} ${y+4}h1v1h-1z`);path=cells.join("");}catch(e){console.error("QR generation failed",e);number="";}}
 return <main className="min-h-screen bg-[#F8FAFC] px-4 py-8 text-slate-900"><div className="mx-auto max-w-5xl space-y-6"><Link href="/firebase-dashboard" className="text-sm font-bold text-blue-700">← Dashboard</Link><header><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Kids Bank · Internal wallet</p><h1 className="mt-2 text-3xl font-extrabold">Scan &amp; Pay</h1><p className="mt-2 text-sm text-slate-500">Send or receive test wallet funds using a Kids Bank QR code. No external payment networks or real money.</p></header><QrClient canPay={pay} canReceive={receive} accountNumber={number} qrPath={path} qrSize={size} fullName={user.fullName}/></div></main>;
}
