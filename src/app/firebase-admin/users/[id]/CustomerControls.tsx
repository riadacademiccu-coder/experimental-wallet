"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LIVE_SERVICES, type Permissions, type AccountStatus } from "@/lib/firebase/access-policy";
const labels = {
  transfer: ["Send money", "Transfer funds to another customer"],
  receive: ["Receive money", "Accept transfers from other customers"],
  deposit: ["Deposit money", "Redeem a wallet deposit"],
  withdraw: ["Withdraw money", "Submit and complete withdrawal requests"],
  qr_payment: ["QR payment", "Send via QR; Send money must also be enabled"],
  qr_receive: ["QR receive", "Receive via QR; Receive money must also be enabled"],
  statement: ["PDF statement", "Download personal wallet statements; frozen read-only access permitted"],
  edit_profile: ["Edit profile", "Change the display name"],
} as const;
const states: { value: AccountStatus; title: string; detail: string }[] = [
  { value: "ACTIVE", title: "Active", detail: "Use services enabled below." },
  { value: "FROZEN", title: "Frozen", detail: "Read-only access to balance and history. Financial actions blocked." },
  { value: "SUSPENDED", title: "Suspended", detail: "Sign-in blocked and old wallet sessions invalidated." },
];
export default function CustomerControls({ uid, initialStatus, initialPermissions }: { uid: string; initialStatus: string; initialPermissions: Permissions }) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [nextStatus, setNextStatus] = useState(initialStatus);
  const [saved, setSaved] = useState(initialPermissions);
  const [draft, setDraft] = useState(initialPermissions);
  const [statusReason, setStatusReason] = useState("");
  const [permissionReason, setPermissionReason] = useState("");
  const [extraAction, setExtraAction] = useState<"NOTE" | "REVOKE_SESSIONS">("NOTE");
  const [extraReason, setExtraReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const lock = useRef(false);
  const changed = LIVE_SERVICES.filter(k => draft[k] !== saved[k]);
  async function submit(mode: "status" | "permissions") {
    if (lock.current) return;
    const reason = (mode === "status" ? statusReason : permissionReason).trim();
    if (reason.length < 5 || reason.length > 200) { setError("Enter a reason of 5–200 characters."); return; }
    if (!window.confirm(mode === "status" ? `Change this customer's status to ${nextStatus}?` : `Save ${changed.length} permission change(s) for this customer?`)) return;
    lock.current = true; setBusy(true); setMessage(""); setError("");
    try {
      const response = await fetch(`/api/firebase-admin/${mode === "status" ? "user-status" : "permissions"}`, {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "status" ? { targetUid: uid, status: nextStatus, expectedStatus: status, reason } : {
          targetUid: uid, changes: Object.fromEntries(changed.map(k => [k, draft[k]])), expected: Object.fromEntries(changed.map(k => [k, saved[k]])), reason,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Unable to save changes.");
      if (mode === "status") { setStatus(nextStatus); setStatusReason(""); }
      else { setSaved(data.permissions); setDraft(data.permissions); setPermissionReason(""); }
      setMessage(data.revocationWarning ? "Status saved and wallet sessions blocked. Firebase token revocation could not be confirmed; contact the administrator responsible for Firebase." : "Changes saved and recorded in the audit log.");
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to confirm changes. Refresh before retrying."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function extraSubmit() {
    if (lock.current || extraReason.trim().length < 5) return;
    if (!window.confirm(extraAction === "NOTE" ? "Save this internal note to the audit log?" : "Invalidate this customer's active sessions?")) return;
    lock.current = true; setBusy(true); setMessage(""); setError("");
    try {
      const response = await fetch("/api/firebase-admin/customer-actions", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetUid: uid, action: extraAction, reason: extraReason.trim() }) });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Unable to confirm action.");
      setMessage(extraAction === "NOTE" ? "Internal note saved to the audit log." : data.revocationWarning ? "Wallet sessions invalidated. Firebase token revocation could not be confirmed." : "Existing sessions invalidated. Customer must sign in again.");
      setExtraReason(""); router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Check the audit log before retrying."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <section className="mt-8 space-y-5" aria-label="Customer controls">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-widest text-blue-700">Admin control center</p><h2 className="mt-1 text-2xl font-extrabold">Customer controls</h2></div><span className="rounded-full bg-blue-50 px-4 py-2 text-xs font-bold text-blue-800">{status}</span></div>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
    {message && <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">{message}</p>}
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <form onSubmit={e => { e.preventDefault(); void submit("status"); }} className="rounded-[26px] border border-blue-100 bg-white p-5 shadow-sm sm:p-7">
        <h3 className="text-lg font-extrabold">Account status</h3><p className="mt-1 text-sm text-slate-500">Freeze, suspend or restore this customer.</p>
        <fieldset disabled={busy} className="mt-5 space-y-3"><legend className="sr-only">Account status</legend>
          {states.map(s => <label key={s.value} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${nextStatus === s.value ? "border-blue-400 bg-[#EAF2FF]" : "border-slate-200 bg-white"}`}><input type="radio" name="customerStatus" value={s.value} checked={nextStatus === s.value} onChange={() => setNextStatus(s.value)} className="mt-1 accent-blue-700"/><span><span className="block text-sm font-bold">{s.title}</span><span className="mt-1 block text-xs leading-5 text-slate-600">{s.detail}</span></span></label>)}
        </fieldset>
        <label htmlFor="status-reason" className="mt-5 block text-sm font-semibold">Reason (required)</label><textarea id="status-reason" value={statusReason} onChange={e=>setStatusReason(e.target.value)} minLength={5} maxLength={200} required disabled={busy} rows={3} className="mt-2 w-full rounded-xl border border-blue-100 bg-[#F8FAFC] p-3 text-sm focus:outline-blue-600"/>
        <button disabled={busy || status === nextStatus || !states.some(s=>s.value===nextStatus) || statusReason.trim().length < 5} className="mt-4 w-full rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-40">{busy ? "Saving…" : "Confirm status change"}</button>
        <p className="mt-3 text-xs leading-5 text-slate-500">Pending withdrawals cannot be approved while restricted; rejection can return held funds. No balance is changed by status controls.</p>
      </form>
      <form onSubmit={e => { e.preventDefault(); void submit("permissions"); }} className="rounded-[26px] border border-blue-100 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex items-start justify-between gap-2"><div><h3 className="text-lg font-extrabold">Service permissions</h3><p className="mt-1 text-sm text-slate-500">Individual customer settings.</p></div><span className="rounded-lg bg-[#DCEAFF] px-3 py-2 text-xs font-bold text-blue-800">{LIVE_SERVICES.filter(k=>draft[k]).length}/{LIVE_SERVICES.length} enabled</span></div>
        <div className="mt-5 divide-y divide-blue-100">{LIVE_SERVICES.map(k=><label key={k} className="flex cursor-pointer items-center justify-between gap-4 py-4"><span><span className="block text-sm font-bold">{labels[k][0]}</span><span className="mt-1 block text-xs text-slate-500">{labels[k][1]}</span></span><input type="checkbox" role="switch" aria-label={labels[k][0]} checked={draft[k]} disabled={busy} onChange={e=>setDraft(p=>({...p,[k]:e.target.checked}))} className="h-5 w-5 shrink-0 accent-blue-700"/></label>)}</div>
        <div className="rounded-xl border border-blue-100 bg-[#F8FAFC] p-3 text-xs leading-5 text-slate-500">PDF statement permission controls self-service downloads. Transaction history remains available independently.</div>
        {status !== "ACTIVE" && <p className="mt-3 text-xs text-amber-800">Frozen accounts may download statements if enabled; suspended accounts cannot sign in. Financial actions remain blocked.</p>}
        <label htmlFor="permission-reason" className="mt-5 block text-sm font-semibold">Reason (required)</label><textarea id="permission-reason" value={permissionReason} onChange={e=>setPermissionReason(e.target.value)} minLength={5} maxLength={200} required disabled={busy} rows={3} className="mt-2 w-full rounded-xl border border-blue-100 bg-[#F8FAFC] p-3 text-sm focus:outline-blue-600"/>
        <div className="mt-4 flex gap-2"><button type="button" disabled={busy || !changed.length} onClick={()=>{setDraft(saved);setPermissionReason("");}} className="rounded-xl border border-blue-200 px-4 py-3 text-sm font-bold text-blue-700 disabled:opacity-40">Reset</button><button disabled={busy || !changed.length || permissionReason.trim().length < 5} className="flex-1 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-40">{busy?"Saving…":"Save permissions"}</button></div>
      </form>
    </div>
    <form onSubmit={e=>{e.preventDefault();void extraSubmit();}} className="rounded-[26px] border border-blue-100 bg-white p-5 shadow-sm sm:p-7">
      <h3 className="text-lg font-extrabold">Additional customer actions</h3><p className="mt-1 text-sm text-slate-500">Save an internal note or require the customer to sign in again.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Action<select value={extraAction} onChange={e=>{setExtraAction(e.target.value as "NOTE" | "REVOKE_SESSIONS");setExtraReason("");}} disabled={busy} className="mt-2 w-full rounded-xl border border-blue-100 bg-white p-3"><option value="NOTE">Add internal note</option><option value="REVOKE_SESSIONS">Force logout</option></select></label><label className="text-sm font-semibold">{extraAction === "NOTE" ? "Internal note" : "Reason"}<textarea value={extraReason} onChange={e=>setExtraReason(e.target.value)} required minLength={5} maxLength={200} rows={2} disabled={busy} className="mt-2 w-full rounded-xl border border-blue-100 bg-[#F8FAFC] p-3"/></label></div>
      <p className="mt-2 text-xs text-slate-500">Notes are visible in admin audit logs only. Never include passwords, PINs or other secrets.</p><button disabled={busy || extraReason.trim().length < 5} className="mt-4 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-40">{busy ? "Saving…" : extraAction === "NOTE" ? "Save note" : "Confirm force logout"}</button>
    </form>
  </section>;
}
