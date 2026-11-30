import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { canUseService } from "@/lib/firebase/access-policy";
import { dhakaDay } from "@/lib/statement/core";
import RestrictedService from "../components/RestrictedService";
import StatementDownload from "../components/StatementDownload";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export default async function Page(){const user=await getCurrentWalletUser();if(!user)redirect("/firebase-login");if(user.role!=="USER")redirect("/firebase-admin");if(!canUseService(user,"statement"))return <RestrictedService name="PDF statement"/>;const now=Date.now();return <main className="min-h-screen bg-[#F8FAFC] px-4 py-8 text-slate-900"><div className="mx-auto max-w-3xl space-y-6"><Link href="/firebase-dashboard" className="text-sm font-bold text-blue-700">← Dashboard</Link><header><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Kids Bank Ltd. · Personal wallet</p><h1 className="mt-2 text-3xl font-extrabold">Account statement</h1><p className="mt-2 text-sm text-slate-600">{user.fullName} · Download your private wallet activity report.</p></header><StatementDownload today={dhakaDay(now)} initialFrom={dhakaDay(now-29*86400000)}/></div></main>}
