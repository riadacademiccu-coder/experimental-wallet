import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { getInbox, type Notice } from "@/lib/firebase/communication";
import InboxClient from "./InboxClient";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export default async function Notifications(){const user=await getCurrentWalletUser();if(!user)redirect("/firebase-login");if(user.role!=="USER")redirect("/firebase-admin");let items:Notice[]=[];let failed=false;try{items=await getInbox(user.uid,user.status);}catch{failed=true;}return <main className="min-h-screen bg-[#F8FAFC] px-4 py-8 text-slate-900"><div className="mx-auto max-w-3xl space-y-6"><Link href="/firebase-dashboard" className="text-sm font-bold text-blue-700">← Back to wallet</Link><header><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Kids Bank · Inbox</p><h1 className="mt-2 text-3xl font-extrabold">Notifications</h1><p className="mt-2 text-sm text-slate-500">Your latest 50 personal messages and 50 active announcements.</p></header><InboxClient initial={items} failed={failed}/></div></main>}
