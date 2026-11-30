import Link from "next/link";
import { redirect } from "next/navigation";
import { Timestamp, type Query } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { dateRange, dayKey, summarize, sumWalletBalances, type Event } from "@/lib/firebase/analytics-core";
import { millis } from "@/lib/firebase/communication";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const CAP=5000;
class ReportQueryError extends Error { constructor(readonly section:string){super(`Analytics query failed: ${section}`);} }
async function querySection<T>(section:string,run:()=>Promise<T>):Promise<T>{try{return await run();}catch(error){console.error(`Analytics query failed [${section}]`,error);throw new ReportQueryError(section);}}
const money=(n:number)=>`৳${(n/100).toLocaleString("en-BD",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
export default async function Analytics({searchParams}:{searchParams:Promise<{period?:string;from?:string;to?:string}>}) {
  const user=await getCurrentWalletUser(); if(!user) redirect("/firebase-login"); if(user.role!=="ADMIN") redirect("/firebase-dashboard");
  const p=await searchParams; const period=typeof p.period==="string"?p.period:"7"; const range=dateRange(period,p.from??"",p.to??"");
  async function load(){
    if(!range)return null;
    const db=getAdminDb();
    const bounded=(q:Query,field:string)=>q.where(field,">=",Timestamp.fromMillis(range.start)).where(field,"<",Timestamp.fromMillis(range.end)).limit(CAP+1).get();
    const customers=db.collection("profiles").where("role","==","USER");
    // Count statuses via a bounded profile scan for compatibility without composite indexes.
    const [profiles,accounts,ledger,transfers,reviews,pending]=await Promise.all([
      querySection("Customer profiles",()=>customers.limit(CAP+1).get()),
      querySection("Wallet balances",()=>db.collection("accounts").limit(CAP+1).get()),
      querySection("Deposit ledger",()=>bounded(db.collection("transactions"),"created_at")),
      querySection("Transfer records",()=>bounded(db.collection("wallet_transfers"),"created_at")),
      querySection("Withdrawal reviews",()=>bounded(db.collection("withdrawal_requests"),"reviewed_at")),
      querySection("Pending withdrawals",()=>db.collection("withdrawal_requests").where("status","==","PENDING").limit(CAP+1).get()),
    ]);
    if([profiles,accounts,ledger,transfers,reviews,pending].some(s=>s.size>CAP))return {overflow:true} as const;
    const counts={active:0,frozen:0,suspended:0,other:0,newCustomers:0};
    for(const doc of profiles.docs){const d=doc.data();if(d.status==="ACTIVE")counts.active++;else if(d.status==="FROZEN")counts.frozen++;else if(d.status==="SUSPENDED")counts.suspended++;else counts.other++;const t=millis(d.created_at);if(t>=range.start&&t<range.end)counts.newCustomers++;}
    const events:Event[]=[];
    let qrCount=0,qrPoisha=0;
    for(const doc of ledger.docs){const d=doc.data();if(d.type==="DEPOSIT"&&d.status==="COMPLETED")events.push({day:dayKey(millis(d.created_at)),kind:"deposits",amount:d.amount_poisha});}
    for(const doc of transfers.docs){const d=doc.data();if(d.status==="COMPLETED"){events.push({day:dayKey(millis(d.created_at)),kind:"transfers",amount:d.amount_poisha});if(d.channel==="QR"&&Number.isSafeInteger(d.amount_poisha)&&d.amount_poisha>0&&Number.isSafeInteger(qrPoisha+d.amount_poisha)){qrCount++;qrPoisha+=d.amount_poisha;}}}
    for(const doc of reviews.docs){const d=doc.data();if(d.status==="APPROVED"||d.status==="REJECTED")events.push({day:dayKey(millis(d.reviewed_at)),kind:d.status==="APPROVED"?"withdrawals":"rejected",amount:d.amount_poisha});}
    return {overflow:false as const,counts,total:profiles.size,balances:await querySection("Wallet balance validation",async()=>sumWalletBalances(accounts.docs.map(d=>d.data()))),pending:pending.size,qrCount,qrPoisha,...summarize(range.start,range.end,events)};
  }
  let data:Awaited<ReturnType<typeof load>>=null;let failed="";try{data=await load();}catch(e){console.error("Analytics report failed",e);failed=e instanceof ReportQueryError?e.section:"Report setup";}
  const card="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm";
  return <main className="min-h-screen bg-[#F8FAFC] px-4 py-8 text-slate-900"><div className="mx-auto max-w-6xl space-y-6">
    <Link href="/firebase-admin" className="text-sm font-bold text-blue-700">← Admin dashboard</Link><header><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Kids Bank · Analytics</p><h1 className="mt-2 text-3xl font-extrabold">Bank overview</h1><p className="mt-2 text-sm text-slate-500">Wallet activity · Bangladesh time · BDT · Simulated deposit and withdrawal operations</p></header>
    <form className={`${card} flex flex-wrap items-end gap-3`}><label className="text-sm font-semibold">Period<select name="period" defaultValue={period} className="mt-1 block rounded-xl border border-blue-200 p-2.5">{[["today","Today"],["yesterday","Yesterday"],["7","Last 7 days"],["30","Last 30 days"],["month","This month"],["year","This year"],["custom","Custom range"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label className="text-sm font-semibold">Custom from<input name="from" type="date" defaultValue={p.from??range?.from} className="mt-1 block rounded-xl border border-blue-200 p-2.5"/></label><label className="text-sm font-semibold">Custom to<input name="to" type="date" defaultValue={p.to??range?.to} className="mt-1 block rounded-xl border border-blue-200 p-2.5"/></label><button className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white">Apply filter</button></form>
    {!range?<p role="alert" className={card}>Invalid custom range. Select up to 366 days, ending no later than today.</p>:failed?<div role="alert" className={card}><p className="font-bold text-amber-800">Analytics unavailable: {failed}</p><p className="mt-2 text-sm text-slate-600">Check the Vercel runtime logs for the named query and its Firebase error, then retry. No incomplete totals are displayed.</p><Link href={`/firebase-admin/analytics?${new URLSearchParams({period,from:p.from??"",to:p.to??""}).toString()}`} className="mt-3 inline-block font-bold text-blue-700">Retry analytics</Link></div>:data?.overflow?<p role="alert" className={card}>Too many records for this report (5,000 per source). Try a shorter period. If a current snapshot exceeds the cap, a larger-scale reporting upgrade is needed. No partial totals are shown.</p>:data&&<>
      <p className="text-sm font-semibold text-slate-600">Selected period: {range.from} to {range.to} · Account counts and balances are current snapshots, not historical balances.</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[["Customers now",data.total],["Active now",data.counts.active],["Frozen now",data.counts.frozen],["Suspended now",data.counts.suspended],["Other status now",data.counts.other],["New customers in period",data.counts.newCustomers],["Available wallet balances",money(data.balances.available)],["Held wallet balances",money(data.balances.held)],["Pending withdrawals now",data.pending],["Deposits in period",money(data.totals.deposits.poisha)],["Approved withdrawals in period",money(data.totals.withdrawals.poisha)],["Transfers in period",money(data.totals.transfers.poisha)],["QR payments (subset of transfers)",money(data.qrPoisha)],["QR payment count",data.qrCount]].map(([label,value])=><div key={label} className={card}><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-2 break-words text-xl font-extrabold text-blue-800">{value}</p></div>)}</div>
      {data.invalid>0&&<p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{data.invalid} malformed records were excluded; totals may be incomplete.</p>}
      <section className={card}><h2 className="text-xl font-bold">Daily transaction volume</h2><p className="mt-1 text-xs text-slate-500">Deposits and transfers use completion/creation time. Withdrawals use review time. Transfer pairs are counted once.</p><div className="mt-5 max-h-[420px] space-y-3 overflow-auto">{data.rows.map(row=>{const max=Math.max(1,...data.rows.flatMap(r=>[r.deposits.poisha,r.withdrawals.poisha,r.transfers.poisha]));return <div key={row.day} className="grid grid-cols-[92px_1fr] items-center gap-3"><span className="text-xs text-slate-600">{row.day}</span><div className="space-y-1">{([[row.deposits,"bg-blue-700","Deposits"],[row.withdrawals,"bg-sky-400","Withdrawals"],[row.transfers,"bg-indigo-400","Transfers"]] as const).map(([metric,color,label])=><div key={label} className="flex items-center gap-2"><div className="h-2 flex-1 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${color}`} style={{width:`${100*metric.poisha/max}%`}}/></div><span className="w-28 text-right text-[11px] text-slate-600" title={label}>{money(metric.poisha)}</span></div>)}</div></div>})}</div><p className="mt-4 text-xs text-slate-600">Dark blue: deposits · Sky blue: withdrawals · Indigo: transfers</p></section>
      <section className={card}><h2 className="text-xl font-bold">Period summary</h2><div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-blue-100"><th className="p-2">Type</th><th className="p-2">Count</th><th className="p-2 text-right">Amount</th></tr></thead><tbody>{Object.entries(data.totals).map(([k,v])=><tr key={k} className="border-b border-blue-50"><td className="p-2 capitalize">{k==="rejected"?"Rejected withdrawals":k}</td><td className="p-2">{v.count}</td><td className="p-2 text-right">{money(v.poisha)}</td></tr>)}</tbody></table></div><p className="mt-3 text-xs text-slate-500">Rejected requests are not completed payouts. Internal transfers are not deposits or revenue.</p></section>
    </>}
  </div></main>;
}
