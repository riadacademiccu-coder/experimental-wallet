import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { dhakaDay } from "@/lib/statement/core";
import StatementDownload from "@/app/components/StatementDownload";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{id:string}>}){const user=await getCurrentWalletUser();if(!user)redirect("/firebase-login");if(user.role!=="ADMIN")redirect("/firebase-dashboard");const {id}=await params;if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))notFound();const p=(await getAdminDb().collection("profiles").doc(id).get()).data();if(!p||p.user_id!==id||p.role!=="USER")notFound();const now=Date.now();return <main className="min-h-screen bg-[#F8FAFC] px-4 py-8 text-slate-900"><div className="mx-auto max-w-3xl space-y-6"><Link href={`/firebase-admin/users/${id}`} className="text-sm font-bold text-blue-700">← Customer controls</Link><header><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Kids Bank Ltd. · Administration</p><h1 className="mt-2 text-3xl font-extrabold">Customer statement</h1><p className="mt-2 text-sm text-slate-600">{typeof p.full_name==="string"?p.full_name:"Customer"} · {typeof p.account_number==="string"?p.account_number:"Account number not ready"}</p><p className="mt-2 text-xs text-slate-500">Admin downloads are audited and are independent of customer self-service permission.</p></header><StatementDownload targetUid={id} today={dhakaDay(now)} initialFrom={dhakaDay(now-29*86400000)}/></div></main>}
