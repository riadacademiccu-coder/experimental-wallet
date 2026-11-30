"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Counts = { scanned: number; customers: number; changed: number; alreadyEnabled: number; skipped: number };
type BatchReply = Counts & { success: boolean; nextAfter: string | null; error?: string };
const empty: Counts = { scanned: 0, customers: 0, changed: 0, alreadyEnabled: 0, skipped: 0 };
export default function BulkQrControls() {
  const router = useRouter();
  const lock = useRef(false);
  const [reason, setReason] = useState("Enable QR services for all customers");
  const [busy, setBusy] = useState(false);
  const [counts, setCounts] = useState<Counts>(empty);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function enableAll() {
    if (lock.current || reason.trim().length < 5 || reason.trim().length > 200) return;
    if (!window.confirm("Enable QR payment and QR receive for ALL existing customers, including previously disabled QR permissions? Frozen, suspended and ordinary transfer restrictions will remain. Continue?")) return;
    lock.current = true; setBusy(true); setCounts(empty); setMessage(""); setError("");
    let after: string | null = null;
    let total: Counts = { ...empty };
    try {
      do {
        const response = await fetch("/api/firebase-admin/qr-bulk", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ after, reason: reason.trim() }) });
        const data: BatchReply = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || "Unable to confirm this batch.");
        if (![data.scanned,data.customers,data.changed,data.alreadyEnabled,data.skipped].every(v => Number.isSafeInteger(v) && v >= 0)) throw new Error("Invalid batch counts.");
        total = { scanned: total.scanned + data.scanned, customers: total.customers + data.customers, changed: total.changed + data.changed, alreadyEnabled: total.alreadyEnabled + data.alreadyEnabled, skipped: total.skipped + data.skipped };
        setCounts(total);
        if (data.nextAfter !== null && (typeof data.nextAfter !== "string" || data.nextAfter === after)) throw new Error("Invalid pagination response.");
        after = data.nextAfter;
      } while (after !== null);
      setMessage(total.skipped ? "Finished scanning. Some invalid customer profiles were skipped; review them before enabling QR." : "QR permissions enabled for all existing customers scanned. Existing account restrictions still apply.");
      router.refresh();
    } catch (e) {
      setError(`${e instanceof Error ? e.message : "Request failed."} Earlier batches may already be saved. Review the audit log; you can restart to process remaining customers.`);
      router.refresh();
    } finally { lock.current = false; setBusy(false); }
  }
  return <section className="mt-8 rounded-[26px] border border-blue-100 bg-white p-5 shadow-sm sm:p-7" aria-label="Bulk QR permissions">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Bulk service controls</p><h3 className="mt-2 text-xl font-extrabold text-slate-900">QR payment management</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Enable QR payment and QR receive for all existing customer profiles, not just the current page. Individual controls remain available.</p></div><span className="rounded-xl bg-[#EAF2FF] px-4 py-2 text-xs font-bold text-blue-800">All customers</span></div>
    <p className="mt-4 rounded-xl bg-[#F8FAFC] p-3 text-xs leading-5 text-slate-600">This overrides previous QR-only restrictions. Frozen/suspended accounts and ordinary Send/Receive restrictions remain blocked. New registrations still default to QR off. No balances are changed.</p>
    <label htmlFor="bulk-qr-reason" className="mt-4 block text-sm font-semibold">Reason (required)</label>
    <input id="bulk-qr-reason" value={reason} onChange={e=>setReason(e.target.value)} disabled={busy} maxLength={200} minLength={5} className="mt-2 w-full rounded-xl border border-blue-100 bg-[#F8FAFC] p-3 text-sm focus:outline-blue-600" />
    <button type="button" onClick={()=>void enableAll()} disabled={busy || reason.trim().length<5} className="mt-4 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50">{busy ? "Enabling QR permissions…" : "Enable QR for all customers"}</button>
    {(busy || counts.scanned > 0 || message || error) && <div aria-live="polite" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{([{label:"Profiles scanned",value:counts.scanned},{label:"Customers updated",value:counts.changed},{label:"Already enabled",value:counts.alreadyEnabled},{label:"Invalid profiles skipped",value:counts.skipped}]).map(({label,value})=><div key={label} className="rounded-xl border border-blue-100 bg-[#F8FAFC] p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-extrabold text-blue-700">{value}</p></div>)}</div>}
    {busy && <p className="mt-3 text-sm text-blue-700" role="status">Keep this page open while batches are processed.</p>}
    {message && <p className="mt-3 rounded-xl bg-blue-50 p-3 text-sm text-blue-800" role="status">{message}</p>}
    {error && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800" role="alert">{error}</p>}
  </section>;
}
