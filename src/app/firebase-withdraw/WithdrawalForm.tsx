"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";

export type WithdrawalAgent = {
  id: string;
  name: string;
  area: string;
  phone: string;
};

type Props = {
  agents: WithdrawalAgent[];
  availableBalancePoisha: number;
  heldBalancePoisha: number;
};

type FormStatus = "editing" | "submitting" | "success" | "uncertain";

const MAX_WITHDRAWAL_POISHA = 1_000_000;

function formatMoney(poisha: number): string {
  return `৳${(poisha / 100).toLocaleString("en-BD", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// Convert BDT to integer poisha without floating-point rounding errors.
function parsePoisha(raw: string): number | null {
  const match = raw.trim().match(/^(0|[1-9]\d{0,4})(?:\.(\d{1,2}))?$/);
  if (!match) return null;

  const taka = Number(match[1]);
  const poisha = Number((match[2] ?? "").padEnd(2, "0"));
  const total = taka * 100 + poisha;

  return Number.isSafeInteger(total) && total > 0 && total <= MAX_WITHDRAWAL_POISHA
    ? total
    : null;
}

export default function WithdrawalForm({
  agents,
  availableBalancePoisha,
  heldBalancePoisha,
}: Props) {
  const [agentId, setAgentId] = useState("");
  const [amount, setAmount] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [status, setStatus] = useState<FormStatus>("editing");
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const inFlight = useRef(false);

  const selectedAgent = agents.find((agent) => agent.id === agentId);
  const parsedAmount = parsePoisha(amount);
  const isValidAmount =
    parsedAmount !== null && parsedAmount <= availableBalancePoisha;
  const canSubmit =
    status === "editing" &&
    selectedAgent !== undefined &&
    isValidAmount &&
    confirmed;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || status !== "editing") return;

    setError("");
    const amountPoisha = parsePoisha(amount);

    if (!selectedAgent) {
      setError("Please select a verified agent.");
      return;
    }
    if (amountPoisha === null) {
      setError("Enter a valid amount from ৳0.01 to ৳10,000.00.");
      return;
    }
    if (amountPoisha > availableBalancePoisha) {
      setError("This amount is greater than your displayed available balance.");
      return;
    }
    if (!confirmed) {
      setError("Please confirm the request details.");
      return;
    }

    // Generate this ID exactly once for this attempt. Never auto-retry
    // a wallet request with a different ID if the result is uncertain.
    const operationId = crypto.randomUUID();
    setReference(operationId);
    inFlight.current = true;
    setStatus("submitting");

    try {
      const response = await fetch("/api/firebase/withdraw/request", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: selectedAgent.id,
          amountPoisha,
          operationId,
        }),
      });

      const result: {
        success?: boolean;
        error?: string;
        requestId?: string;
      } = await response.json();

      if (!response.ok || result.success !== true) {
        throw new Error(result.error ?? "Unable to confirm the withdrawal request.");
      }

      setReference(result.requestId ?? operationId);
      setStatus("success");
    } catch {
      // The server might have reserved money before a network error.
      // Lock this attempt and ask the user to verify the ledger first.
      setStatus("uncertain");
      setError(
        "The request result could not be confirmed. Check your wallet balance and transaction history before attempting another withdrawal."
      );
    } finally {
      inFlight.current = false;
    }
  }

  if (status === "success") {
    return (
      <section className="rounded-[30px] border border-blue-200 bg-blue-50 p-7 shadow-lg shadow-blue-950/5 backdrop-blur-xl sm:p-10">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-700 text-3xl font-black text-white">
          ✓
        </div>
        <p className="mt-7 text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Request received</p>
        <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Withdrawal submitted</h2>
        <p className="mt-4 text-sm leading-7 text-slate-600">
          Your withdrawal request for <strong className="text-slate-900">{formatMoney(parsedAmount ?? 0)}</strong> has been placed in the review queue.
          The amount is reserved until an administrator approves or rejects it.
        </p>
        <div className="mt-7 rounded-2xl border border-blue-100 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Request reference</p>
          <p className="mt-2 break-all font-mono text-sm text-blue-700">{reference}</p>
          <p className="mt-4 text-sm text-slate-500">Status: <span className="font-bold text-amber-800">PENDING</span></p>
        </div>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/firebase-transactions" className="rounded-2xl bg-blue-700 px-5 py-3 font-bold text-white transition hover:bg-blue-800">
            View transaction history
          </Link>
          <Link href="/firebase-dashboard" className="rounded-2xl border border-blue-100 px-5 py-3 font-semibold text-slate-700 transition hover:bg-blue-50">
            Dashboard
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[30px] border border-blue-100 bg-white p-6 shadow-lg shadow-blue-950/5 backdrop-blur-xl sm:p-9"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">New request</p>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight">Withdrawal details</h2>
          <p className="mt-2 text-sm leading-7 text-slate-500">Select your preferred test agent and enter the requested amount.</p>
        </div>
        <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-bold text-slate-600">BDT</span>
      </div>

      <div className="mt-8">
        <label htmlFor="agent" className="mb-3 block text-sm font-semibold text-slate-700">
          Withdrawal agent
        </label>
        <select
          id="agent"
          required
          value={agentId}
          onChange={(event) => {
            setAgentId(event.target.value);
            setError("");
            setConfirmed(false);
          }}
          disabled={status !== "editing"}
          className="w-full rounded-2xl border border-blue-100 bg-white px-4 py-4 text-sm font-semibold text-slate-900 outline-none transition focus:border-blue-300 focus:ring-4 focus:ring-blue-200 disabled:opacity-60"
        >
          <option value="">Select an approved agent</option>
          {agents.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.name} — {agent.area}
            </option>
          ))}
        </select>

        {selectedAgent && (
          <div className="mt-3 flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 font-black text-emerald-700">✓</span>
            <div className="min-w-0">
              <p className="font-bold text-slate-900">{selectedAgent.name}</p>
              <p className="mt-1 text-xs text-emerald-700">Verified & active · {selectedAgent.area}</p>
              {selectedAgent.phone && <p className="mt-1 text-xs text-slate-500">{selectedAgent.phone}</p>}
            </div>
          </div>
        )}
      </div>

      <div className="mt-7">
        <label htmlFor="withdrawalAmount" className="mb-3 block text-sm font-semibold text-slate-700">
          Withdrawal amount (BDT)
        </label>
        <div className="flex items-center rounded-2xl border border-blue-100 bg-white transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-200">
          <span className="pl-5 text-2xl font-black text-blue-700">৳</span>
          <input
            id="withdrawalAmount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            required
            placeholder="0.00"
            maxLength={9}
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setError("");
              setConfirmed(false);
            }}
            disabled={status !== "editing"}
            className="min-w-0 w-full bg-transparent py-4 pl-4 pr-5 text-xl font-bold text-slate-900 outline-none placeholder:text-slate-600 disabled:opacity-60"
          />
        </div>
        <p className="mt-2 text-xs leading-6 text-slate-500">Minimum ৳0.01 · Maximum ৳10,000.00 per request</p>
        {parsedAmount !== null && parsedAmount > availableBalancePoisha && (
          <p className="mt-2 text-xs font-semibold text-rose-700" role="alert">
            Insufficient available balance for this amount.
          </p>
        )}
      </div>

      {parsedAmount !== null && isValidAmount && (
        <div className="mt-7 rounded-2xl border border-blue-100 bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Balance preview</p>
          <div className="mt-4 flex flex-wrap justify-between gap-3 text-sm">
            <span className="text-slate-500">Available after request</span>
            <span className="font-extrabold tabular-nums text-blue-700">
              {formatMoney(availableBalancePoisha - parsedAmount)}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap justify-between gap-3 text-sm">
            <span className="text-slate-500">Held after request</span>
            <span className="font-extrabold tabular-nums text-slate-900">
              {formatMoney(heldBalancePoisha + parsedAmount)}
            </span>
          </div>
          <p className="mt-4 text-xs leading-6 text-slate-500">
            This is a preview. The server checks your current balance again when you submit.
          </p>
        </div>
      )}

      <label className="mt-7 flex cursor-pointer items-start gap-3 rounded-2xl border border-blue-100 bg-white p-5">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          disabled={status !== "editing"}
          className="mt-1 h-4 w-4 shrink-0 accent-blue-700"
        />
        <span className="text-sm leading-6 text-slate-600">
          I confirm the selected agent and amount. I understand this request reserves wallet funds for administrator review.
        </span>
      </label>

      <p className="mt-5 text-xs leading-6 text-slate-500">
        Simulated withdrawal — no real cash is paid out.
      </p>

      {error && (
        <div role="alert" className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-800">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="mt-7 flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-blue-700 via-blue-700 to-blue-600 px-6 py-4 text-sm font-extrabold text-white shadow-lg shadow-blue-900/10 transition duration-300 hover:-translate-y-0.5 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
      >
        {status === "submitting"
          ? "Submitting request..."
          : status === "uncertain"
            ? "Check transaction history"
            : "Confirm withdrawal request →"}
      </button>

      {status === "uncertain" && (
        <div className="mt-5 rounded-2xl border border-blue-100 bg-white p-5">
          <p className="text-xs text-slate-500">Request reference (save this)</p>
          <p className="mt-2 break-all font-mono text-sm text-slate-900">{reference}</p>
          <Link href="/firebase-transactions" className="mt-4 inline-flex text-sm font-semibold text-blue-700 underline">
            Review transaction history
          </Link>
        </div>
      )}

      <div className="mt-6 flex justify-center">
        <Link href="/firebase-dashboard" className="text-sm font-semibold text-slate-500 transition hover:text-slate-900">
          ← Return to dashboard
        </Link>
      </div>
    </form>
  );
}
