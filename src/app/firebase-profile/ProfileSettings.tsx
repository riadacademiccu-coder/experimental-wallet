"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { sendPasswordResetEmail } from "firebase/auth";
import { useRef, useState, type FormEvent } from "react";

import { firebaseAuth } from "@/lib/firebase/client";

type Props = {
  initialFullName: string;
  email: string;
  canEdit: boolean;
};

export default function ProfileSettings({ initialFullName, email, canEdit }: Props) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialFullName);
  const [savedName, setSavedName] = useState(initialFullName);
  const [saving, setSaving] = useState(false);
  const [nameMessage, setNameMessage] = useState("");
  const [nameError, setNameError] = useState("");
  const [sendingReset, setSendingReset] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const [resetError, setResetError] = useState("");
  const savingRef = useRef(false);
  const sendingResetRef = useRef(false);

  const normalizedName = fullName.trim().replace(/\s+/g, " ");
  const nameIsValid = normalizedName.length >= 2 && normalizedName.length <= 80;
  const hasChanges = normalizedName !== savedName;

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || savingRef.current || !hasChanges) return;
    setNameError("");
    setNameMessage("");

    if (!nameIsValid) {
      setNameError("Please enter a name with 2 to 80 characters.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const response = await fetch("/api/firebase/profile", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: normalizedName }),
      });
      const result: { success?: boolean; error?: string; fullName?: string } = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error ?? "Unable to update your profile.");
      }
      const nextName = result.fullName ?? normalizedName;
      setFullName(nextName);
      setSavedName(nextName);
      setNameMessage("Your display name has been updated.");
      router.refresh();
    } catch (error) {
      setNameError(error instanceof Error ? error.message : "Unable to update your profile.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function sendResetEmail() {
    if (sendingResetRef.current) return;
    setResetError("");
    setResetMessage("");
    sendingResetRef.current = true;
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(firebaseAuth, email);
      setResetMessage(`Password reset instructions have been sent to ${email}. Check your inbox and spam folder.`);
    } catch {
      setResetError("Unable to send the reset email right now. Try again later.");
    } finally {
      sendingResetRef.current = false;
      setSendingReset(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={saveName} className="rounded-[30px] border border-blue-100 bg-white p-6 shadow-lg shadow-blue-950/5 backdrop-blur-xl sm:p-9">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-blue-700">Personal details</p>
            <h2 className="mt-3 text-2xl font-extrabold">Profile information</h2>
            <p className="mt-2 text-sm leading-7 text-slate-500">Update the name displayed on your account.</p>
          </div>
          <span className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700">Firebase secured</span>
        </div>

        {!canEdit && <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Profile editing has been restricted by your administrator.</p>}
        <div className="mt-8">
          <label htmlFor="profileFullName" className="mb-3 block text-sm font-semibold text-slate-700">Full name</label>
          <input
            id="profileFullName"
            name="fullName"
            type="text"
            required
            autoComplete="name"
            minLength={2}
            maxLength={80}
            value={fullName}
            disabled={saving || !canEdit}
            onChange={(event) => {
              setFullName(event.target.value);
              setNameMessage("");
              setNameError("");
            }}
            className="w-full rounded-2xl border border-blue-100 bg-white px-5 py-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-600 focus:border-blue-300 focus:ring-4 focus:ring-blue-200 disabled:opacity-60"
            placeholder="Enter your full name"
          />
          <p className="mt-2 text-xs text-slate-500">2–80 characters. This won&apos;t change your login email.</p>
        </div>

        <div className="mt-7">
          <label htmlFor="profileEmail" className="mb-3 block text-sm font-semibold text-slate-700">Verified email address</label>
          <div className="flex items-center gap-3 rounded-2xl border border-blue-100 bg-white px-5 py-4">
            <input id="profileEmail" type="email" value={email} readOnly className="min-w-0 flex-1 bg-transparent text-sm text-slate-600 outline-none" />
            <span className="shrink-0 text-xs font-bold text-emerald-700">✓ Verified</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">Email changes are disabled to protect wallet identity and transaction records.</p>
        </div>

        {nameError && <p role="alert" className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{nameError}</p>}
        {nameMessage && <p role="status" className="mt-6 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">{nameMessage}</p>}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!canEdit || saving || !hasChanges || !nameIsValid}
            className="rounded-2xl bg-gradient-to-r from-blue-700 to-blue-600 px-7 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-900/10 transition hover:from-blue-700 hover:to-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
          {hasChanges && <button type="button" disabled={saving || !canEdit} onClick={() => { setFullName(savedName); setNameError(""); }} className="rounded-2xl border border-blue-100 px-5 py-3.5 text-sm font-bold text-slate-600 hover:bg-blue-50">Cancel</button>}
        </div>
      </form>

      <section className="rounded-[30px] border border-blue-100 bg-white p-6 backdrop-blur-xl sm:p-9">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-blue-700">Account security</p>
        <h2 className="mt-3 text-2xl font-extrabold">Password &amp; login</h2>
        <p className="mt-3 text-sm leading-7 text-slate-500">Need a new password? We&apos;ll send a secure password-reset link to your verified email address.</p>
        <button
          type="button"
          disabled={sendingReset}
          onClick={sendResetEmail}
          className="mt-6 inline-flex rounded-2xl border border-blue-200 bg-blue-50 px-6 py-3.5 text-sm font-bold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sendingReset ? "Sending email..." : "Email me a password reset link"}
        </button>
        {resetError && <p role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{resetError}</p>}
        {resetMessage && <p role="status" className="mt-4 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">{resetMessage}</p>}
        <div className="mt-7 border-t border-blue-100 pt-6">
          <Link href="/firebase-logout" className="inline-flex rounded-2xl border border-blue-100 px-6 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-blue-50">Sign out of this device →</Link>
        </div>
      </section>
    </div>
  );
}
