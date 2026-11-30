import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import BannerManager from "./BannerManager";
export const runtime="nodejs";export const dynamic="force-dynamic";
export default async function BannerManagement(){const user=await getCurrentWalletUser();if(!user)redirect("/firebase-login");if(user.role!=="ADMIN")redirect("/firebase-dashboard");return <main className="min-h-screen bg-[#F8FAFC] px-4 py-8 text-slate-900"><div className="mx-auto max-w-6xl space-y-6"><Link href="/firebase-admin" className="text-sm font-bold text-blue-700">← Admin dashboard</Link><header><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Kids Bank · Campaign management</p><h1 className="mt-2 text-3xl font-extrabold">Banner &amp; popup management</h1><p className="mt-2 text-sm text-slate-500">Create announcements and promotions without changing website code.</p></header><BannerManager/></div></main>;}
