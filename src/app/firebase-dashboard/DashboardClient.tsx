"use client";

import BannerHost from "@/app/components/BannerHost";
import Link from "next/link";
import { canUseService, type Permissions, type ServiceKey } from "@/lib/firebase/access-policy";
import { useState, type ReactNode } from "react";

export type IconName =
  | "bell"
  | "user"
  | "eye"
  | "eyeOff"
  | "home"
  | "accounts"
  | "deposit"
  | "withdraw"
  | "transfer"
  | "bill"
  | "mobile"
  | "utility"
  | "card"
  | "qr"
  | "savings"
  | "beneficiaries"
  | "calendar"
  | "statement"
  | "payments"
  | "more"
  | "sparkles"
  | "arrowRight"
  | "shield";

export function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  const drawings: Record<IconName, ReactNode> = {
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    user: <><circle cx="12" cy="8" r="3.5" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></>,
    eye: <><path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
    eyeOff: <><path d="m3 3 18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.2 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.7M6.2 6.3C3.8 8 2.5 12 2.5 12s3.3 6 9.5 6c1.3 0 2.5-.3 3.5-.8" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
    home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z" /><path d="M9 21v-8h6v8" /></>,
    accounts: <><rect x="3" y="5" width="18" height="15" rx="2.5" /><path d="M3 9h18M7 15h4" /></>,
    deposit: <><path d="M12 3v13m-5-5 5 5 5-5" /><path d="M4 17v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></>,
    withdraw: <><path d="M12 21V8m-5 5 5-5 5 5" /><path d="M4 7V4a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v3" /></>,
    transfer: <><path d="M4 7h16m-5-4 5 4-5 4M20 17H4m5-4-5 4 5 4" /></>,
    bill: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
    mobile: <><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M10 5.5h4M11 18.5h2" /></>,
    utility: <path d="m13 2-9 12h7l-1 8 10-13h-7Z" />,
    card: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3 10h18M7 15h4" /></>,
    qr: <><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3z" /><path d="M14 14h3v3h-3zM20 14v2M17 20h4M20 18v3" /></>,
    savings: <><path d="M5 11a7 7 0 0 1 13-3h2v4h-2a7 7 0 0 1-12 4H4v-3H2v-2h3Z" /><circle cx="14" cy="10" r="1" /><path d="M8 18v2M17 17l1 3" /></>,
    beneficiaries: <><circle cx="9" cy="8" r="3" /><path d="M3 20a6 6 0 0 1 12 0M17 8h5m-2.5-2.5v5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18M8 14h2M14 14h2M8 17h2" /></>,
    statement: <><path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5M8 12h8M8 16h8" /></>,
    payments: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h4" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    sparkles: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15ZM5 3l.7 1.8L7.5 5.5l-1.8.7L5 8l-.7-1.8L2.5 5.5l1.8-.7L5 3Z" /></>,
    arrowRight: <path d="M5 12h14m-6-6 6 6-6 6" />,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></>,
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {drawings[name]}
    </svg>
  );
}

type NavigationItem = "home" | "accounts" | "transfer" | "payments" | "more";

type Access = { status: "ACTIVE" | "FROZEN"; permissions: Permissions; role: "USER" };
function allowedHref(href: string | undefined, access?: Access): boolean {
  if (!href) return false;
  if (href === "/firebase-qr") return true; // Page shows separate send/receive restrictions.
  const keys: Record<string, ServiceKey> = { "/firebase-transfer": "transfer", "/firebase-deposit": "deposit", "/firebase-withdraw": "withdraw" };
  return !access || !keys[href] || canUseService(access, keys[href]);
}
export function DashboardNavigation({ active, access }: { active: NavigationItem; access?: Access }) {
  const items: {
    id: NavigationItem;
    label: string;
    href: string;
    icon: IconName;
  }[] = [
    { id: "home", label: "Home", href: "/firebase-dashboard", icon: "home" },
    { id: "accounts", label: "Accounts", href: "/firebase-dashboard#account-balance", icon: "accounts" },
    { id: "transfer", label: "Transfer", href: "/firebase-transfer", icon: "transfer" },
    { id: "payments", label: "Payments", href: "/firebase-services#payments", icon: "payments" },
    { id: "more", label: "More", href: "/firebase-services", icon: "more" },
  ];

  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] shadow-[0_-8px_28px_rgba(15,23,42,0.06)] backdrop-blur-xl sm:inset-x-auto sm:bottom-5 sm:left-1/2 sm:w-[min(680px,calc(100%-2rem))] sm:-translate-x-1/2 sm:rounded-2xl sm:border sm:px-3 sm:pb-3 lg:inset-y-0 lg:left-0 lg:right-auto lg:flex lg:w-60 lg:translate-x-0 lg:flex-col lg:rounded-none lg:border-0 lg:border-r lg:border-blue-100 lg:bg-[#EAF2FF] lg:px-4 lg:py-7 lg:shadow-none"
    >
      <Link href="/firebase-dashboard" className="mb-10 hidden items-center gap-3 px-2 lg:flex">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-700 text-sm font-black text-white">KB</span>
        <span><span className="block text-sm font-extrabold text-slate-900">Kids Bank Ltd</span><span className="block text-xs text-slate-500">Digital wallet</span></span>
      </Link>
      <p className="mb-3 hidden px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 lg:block">Workspace</p>
      <div className="mx-auto flex max-w-xl items-center justify-between gap-1 lg:mx-0 lg:w-full lg:flex-col lg:items-stretch lg:gap-2">
        {items.map((item) => {
          const selected = item.id === active;
          if (!allowedHref(item.href, access)) return <span key={item.id} aria-disabled="true" title="Restricted by administrator" className="flex min-w-0 flex-1 cursor-not-allowed flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] text-slate-400 lg:flex-row lg:gap-3 lg:px-3 lg:py-3 lg:text-sm"><Icon name={item.icon} className="h-5 w-5"/><span>{item.label}</span></span>;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={selected ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold transition-colors sm:py-2.5 sm:text-[11px] lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:py-3 lg:text-sm ${selected ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}
            >
              <Icon name={item.icon} className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
      <div className="mt-8 hidden space-y-2 border-t border-blue-200 pt-6 lg:block">
        {[
          { label: "Deposit", href: "/firebase-deposit", icon: "deposit" },
          { label: "Withdraw", href: "/firebase-withdraw", icon: "withdraw" },
          { label: "Transactions", href: "/firebase-transactions", icon: "statement" },
          { label: "Notifications", href: "/firebase-notifications", icon: "bell" },
          { label: "Profile", href: "/firebase-profile", icon: "user" },
        ].map((item) => !allowedHref(item.href, access) ? <span key={item.href} aria-disabled="true" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-400"><Icon name={item.icon as IconName} className="h-5 w-5"/>{item.label} · Restricted</span> : (
          <Link key={item.href} href={item.href} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-blue-700">
            <Icon name={item.icon as IconName} className="h-5 w-5" />{item.label}
          </Link>
        ))}
      </div>
      <div className="mt-auto hidden rounded-xl border border-blue-200 bg-white/80 p-4 lg:block">
        <div className="flex items-center gap-2 text-xs font-bold text-blue-700"><Icon name="shield" className="h-4 w-4" /> Simulated wallet</div>
        <p className="mt-2 text-xs leading-5 text-slate-500">Test funds only. No real money or payments.</p>
      </div>
    </nav>
  );
}

const quickActions: {
  label: string;
  icon: IconName;
  href?: string;
}[] = [
  { label: "Deposit", icon: "deposit", href: "/firebase-deposit" },
  { label: "Withdraw", icon: "withdraw", href: "/firebase-withdraw" },
  { label: "Transfer", icon: "transfer", href: "/firebase-transfer" },
  { label: "Scan & Pay", icon: "qr", href: "/firebase-qr" },
];

const services: {
  label: string;
  icon: IconName;
  href?: string;
}[] = [
  { label: "Mobile Recharge", icon: "mobile" },
  { label: "Utility Bills", icon: "utility" },
  { label: "Card Management", icon: "card" },
  { label: "My QR / Pay", icon: "qr", href: "/firebase-qr" },
  { label: "Savings Account", icon: "savings" },
  { label: "Beneficiaries", icon: "beneficiaries" },
  { label: "Scheduled Payments", icon: "calendar" },
  { label: "Bank Statement", icon: "statement", href: "/firebase-statement" },
];

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (
    words.length > 1
      ? `${words[0][0]}${words[words.length - 1][0]}`
      : (words[0] ?? "KB").slice(0, 2)
  ).toUpperCase();
}

type DashboardClientProps = {
  fullName: string;
  accountNumber?: string;
  availableBalance: string;
  currency: string;
  status: "ACTIVE" | "FROZEN";
  permissions: Permissions;
  recentUnread?: number;
  announcement?: { title: string; message: string };
};

export default function DashboardClient({
  fullName,
  availableBalance,
  currency, status, permissions, recentUnread, announcement, accountNumber,
}: DashboardClientProps) {
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [copied,setCopied]=useState(false);
  const firstName = fullName.trim().split(/\s+/)[0] || "there";
  const initials = getInitials(fullName);
  const access: Access = { status, permissions, role: "USER" };

  return (
    <main className="min-h-screen bg-[#F8FAFC] text-slate-900 lg:pl-60">
      <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-4 sm:px-6 sm:pt-7 lg:px-8 lg:pb-12">
        <header className="flex items-center justify-between gap-4">
          <Link href="/firebase-dashboard" className="flex min-w-0 items-center gap-3" aria-label="Kids Bank Ltd home">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-700 text-sm font-black text-white shadow-sm shadow-blue-900/10">
              KB
            </span>
            <span className="min-w-0">
              <span className="block truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">Kids Bank Ltd</span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.17em] text-slate-400">Digital wallet</span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <Link href="/firebase-notifications" aria-label={recentUnread === undefined ? "Notifications" : `Notifications, ${recentUnread} recent unread`} className="relative flex h-10 w-10 items-center justify-center rounded-full border border-blue-200 bg-white text-blue-700 hover:bg-blue-50">
              <Icon name="bell" className="h-[18px] w-[18px]" />
              {!!recentUnread && <span className="absolute -right-1 -top-1 rounded-full bg-blue-700 px-1.5 py-0.5 text-[10px] font-bold text-white">{recentUnread}</span>}
            </Link>
            <Link
              href="/firebase-profile"
              aria-label="Open profile and settings"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-blue-100 bg-blue-100 text-xs font-extrabold text-blue-700 transition hover:bg-blue-200"
            >
              {initials}
            </Link>
          </div>
        </header>
        <BannerHost scope="entry" />
        {announcement && <Link href="/firebase-notifications" className="mt-5 block rounded-2xl border border-blue-200 bg-[#EAF2FF] p-4"><p className="text-xs font-bold uppercase tracking-wide text-blue-700">Announcement</p><p className="mt-1 break-words font-bold text-slate-900">{announcement.title}</p><p className="mt-1 line-clamp-2 break-words text-sm text-slate-600">{announcement.message}</p><p className="mt-2 text-xs font-bold text-blue-700">Read in notifications →</p></Link>}


        <section className="mt-8 sm:mt-10">
          <p className="text-sm font-semibold text-slate-500">Your wallet at a glance</p>
          <h1 className="mt-1.5 text-[27px] font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Welcome back, {firstName}!
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Everything you need to manage your money, in one place.
          </p>
        </section>

        {status === "FROZEN" && <div role="status" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p className="font-bold">Your account is temporarily frozen.</p><p className="mt-1">Balance and transaction history remain available. Financial actions and profile edits are restricted.</p></div>}
        {status === "ACTIVE" && ["transfer", "receive", "deposit", "withdraw", "edit_profile"].some(k => !permissions[k as ServiceKey]) && <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Some services have been restricted by your administrator. { !permissions.receive && "Incoming transfers are disabled." }</p>}
        <section id="account-balance" aria-label="Account balance" className="mt-7 scroll-mt-6">
          <div className="relative isolate overflow-hidden rounded-[26px] border border-blue-100 bg-gradient-to-br from-[#DCEAFF] via-[#EAF2FF] to-[#EFF6FF] p-6 shadow-[0_14px_40px_rgba(14,165,233,0.08)] sm:rounded-[28px] sm:p-8">
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border border-blue-200" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-5 -top-9 h-40 w-40 rounded-full bg-blue-50 blur-2xl" />

            <div className="relative">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-600">Available balance</p>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-blue-200 bg-white/75 px-3 py-1.5 text-[10px] font-extrabold tracking-wide text-blue-800">
                    {currency} · ৳
                  </span>
                  <button
                    type="button"
                    onClick={() => setBalanceVisible((visible) => !visible)}
                    aria-label={balanceVisible ? "Hide balance" : "Show balance"}
                    title={balanceVisible ? "Hide balance" : "Show balance"}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-blue-200 bg-white/80 text-blue-700 transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <Icon name={balanceVisible ? "eyeOff" : "eye"} className="h-[18px] w-[18px]" />
                  </button>
                </div>
              </div>

              <p className="mt-6 break-words text-[34px] font-extrabold leading-tight tracking-tight text-blue-700 tabular-nums sm:text-5xl">
                {balanceVisible ? availableBalance : "৳ ••••••"}
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-blue-200 pt-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-blue-800">Kids Bank Ltd</p>
                  <p className="mt-1 text-xs font-medium text-slate-500">Member wallet · {currency}</p>
                  <p className="mt-3 text-xs font-semibold text-slate-600">Account number</p>
                  <p className="font-mono text-sm font-bold text-blue-800">{accountNumber ?? "Temporarily unavailable"}</p>
                  {accountNumber&&<button type="button" className="mt-1 text-xs font-bold text-blue-700 underline" onClick={async()=>{try{await navigator.clipboard.writeText(accountNumber);setCopied(true);}catch{setCopied(false);}}}>{copied?"Copied":"Copy account number"}</button>}
                </div>
                <span className={`inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-[11px] font-bold ${status === "FROZEN" ? "text-amber-800" : "text-emerald-700"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${status === "FROZEN" ? "bg-amber-500" : "bg-emerald-600"}`} />
                  {status === "FROZEN" ? "Frozen" : "Active"}
                </span>
              </div>
            </div>
          </div>
        </section>

        <BannerHost scope="inline" />
        <section aria-label="Wallet offer" className="mt-4">
          <div className="flex items-center gap-3 rounded-2xl border border-blue-100 bg-white px-4 py-3.5 shadow-[0_4px_18px_rgba(15,23,42,0.025)] sm:px-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Icon name="sparkles" className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900">A simpler way to move money</p>
              <p className="mt-0.5 text-xs text-slate-500">Send funds to another Kids Bank member.</p>
            </div>
            {allowedHref("/firebase-transfer", access) ? <Link href="/firebase-transfer" className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold text-blue-700 transition hover:text-blue-700">
              Transfer <Icon name="arrowRight" className="h-4 w-4" />
            </Link> : <span className="text-xs font-bold text-slate-400">Restricted</span>}
          </div>
        </section>

        <section aria-labelledby="quick-actions-heading" className="mt-8">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="quick-actions-heading" className="text-lg font-extrabold tracking-tight text-slate-900">Quick Actions</h2>
              <p className="mt-1 text-xs text-slate-500">Your most-used wallet tools.</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2.5 sm:gap-4">
            {quickActions.map((action) => {
              const allowed = allowedHref(action.href, access);
              const content = (
                <>
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-blue-700 transition group-hover:bg-blue-200">
                    <Icon name={action.icon} className="h-5 w-5" />
                  </span>
                  <span className="mt-2 text-center text-[11px] font-bold leading-tight text-slate-900 sm:text-sm">
                    {action.label}
                  </span>
                  {!allowed && <span className="mt-1 text-center text-[9px] font-semibold text-slate-400 sm:text-[10px]">{action.href ? "Restricted" : "Not available"}</span>}
                </>
              );

              return allowed && action.href ? (
                <Link
                  key={action.label}
                  href={action.href}
                  className="group flex min-h-[104px] flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-1.5 py-4 shadow-[0_3px_12px_rgba(15,23,42,0.025)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_8px_22px_rgba(14,165,233,0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:min-h-[116px]"
                >
                  {content}
                </Link>
              ) : (
                <button
                  key={action.label}
                  type="button"
                  disabled
                  title={action.href ? "Restricted by administrator" : "Not available yet"}
                  aria-label={`${action.label} unavailable`}
                  className="group flex min-h-[104px] cursor-not-allowed flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-1.5 py-4 sm:min-h-[116px]"
                >
                  {content}
                </button>
              );
            })}
          </div>
        </section>

        <section id="more-services" aria-labelledby="more-services-heading" className="mt-9 scroll-mt-6">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="more-services-heading" className="text-lg font-extrabold tracking-tight text-slate-900">More Services</h2>
              <p className="mt-1 text-xs text-slate-500">Everyday services, all in one place.</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-x-2 gap-y-4 sm:gap-x-4 sm:gap-y-5">
            {services.map((service) => {
              const tile = (
                <>
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 transition group-hover:bg-blue-100">
                    <Icon name={service.icon} className="h-5 w-5" />
                  </span>
                  <span className="mt-2 text-center text-[10px] font-semibold leading-snug text-slate-700 sm:text-xs">
                    {service.label}
                  </span>
                  <span className="mt-1 text-center text-[9px] font-medium text-slate-400">
                    {service.href === "/firebase-qr" ? "Open QR" : service.href === "/firebase-statement" ? "PDF statement" : service.href ? "View history" : "Not available"}
                  </span>
                </>
              );

              return service.href ? (
                <Link
                  key={service.label}
                  href={service.href}
                  className="group flex min-w-0 flex-col items-center rounded-2xl border border-blue-100 bg-white px-1 py-3 transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  {tile}
                </Link>
              ) : (
                <div key={service.label} aria-disabled="true" className="flex min-w-0 cursor-not-allowed flex-col items-center rounded-2xl border border-blue-100 bg-white px-1 py-3">
                  {tile}
                </div>
              );
            })}
          </div>

          <div className="mt-6">
            <Link
              href="/firebase-services"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-3 text-sm font-bold text-blue-700 transition hover:border-blue-300 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              View More Services <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <footer className="mt-9 text-center text-[11px] text-slate-400">
          Kids Bank Ltd · Simulated wallet · No real payments are processed
        </footer>
      </div>

      <DashboardNavigation active="home" access={access} />
    </main>
  );
}
