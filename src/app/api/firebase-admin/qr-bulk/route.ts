import { NextRequest, NextResponse } from "next/server";
import { FieldPath, FieldValue, type Query } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { normalizePermissions, sessionIsCurrent } from "@/lib/firebase/access-policy";
import { queueAlert } from "@/lib/firebase/communication";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const PAGE_SIZE = 30;
type BatchResult = { denied: true } | { denied: false; scanned: number; customers: number; changed: number; alreadyEnabled: number; skipped: number; nextAfter: string | null };
const safeId = /^[a-zA-Z0-9_-]{1,128}$/;
function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
function fail(error: string, status: number) { return reply({ success: false, error }, status); }

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return fail("Invalid request origin.", 403);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return fail("JSON required.", 415);
  const admin = await getCurrentWalletUser();
  if (!admin || admin.role !== "ADMIN") return fail("Administrator access required.", 403);
  let input: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 2000) return fail("Request too large.", 413);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fail("Invalid request.", 400);
    input = parsed as Record<string, unknown>;
  } catch { return fail("Invalid request.", 400); }
  const { reason, after } = input;
  if (typeof reason !== "string" || reason.trim().length < 5 || reason.trim().length > 200) return fail("Enter a reason of 5–200 characters.", 400);
  if (after !== null && (typeof after !== "string" || !safeId.test(after))) return fail("Invalid page cursor.", 400);
  const db = getAdminDb();
  const profiles = db.collection("profiles");
  const adminRef = profiles.doc(admin.uid);
  let query: Query = profiles.orderBy(FieldPath.documentId()).limit(PAGE_SIZE + 1);
  if (typeof after === "string") query = query.startAfter(after);
  try {
    const result = await db.runTransaction<BatchResult>(async tx => {
      const actor = (await tx.get(adminRef)).data();
      if (actor?.user_id !== admin.uid || actor.role !== "ADMIN" || actor.status !== "ACTIVE" || !sessionIsCurrent(actor, admin.authTime)) return { denied: true } as const;
      const page = await tx.get(query);
      const docs = page.docs.slice(0, PAGE_SIZE);
      let customers = 0, changed = 0, alreadyEnabled = 0, skipped = 0;
      for (const doc of docs) {
        const profile = doc.data();
        if (profile.role !== "USER") continue;
        if (profile.user_id !== doc.id || !safeId.test(doc.id) || doc.id === admin.uid) { skipped++; continue; }
        customers++;
        const previous = normalizePermissions(profile.permissions);
        if (previous.qr_payment && previous.qr_receive) { alreadyEnabled++; continue; }
        const next = { ...previous, qr_payment: true, qr_receive: true };
        // Preserve other fields and the effective non-QR permissions, including legacy defaults.
        const raw: unknown = profile.permissions;
        const stored: Record<string, unknown> = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : previous;
        const audit = db.collection("admin_audit_logs").doc();
        tx.update(doc.ref, { permissions: { ...stored, qr_payment: true, qr_receive: true }, updated_at: FieldValue.serverTimestamp() });
        tx.create(audit, {
          actor_user_id: admin.uid, target_user_id: doc.id, action: "ADMIN_SET_USER_PERMISSIONS",
          previous_permissions: previous, new_permissions: next,
          previous_status: `qr_payment: ${previous.qr_payment ? "on" : "off"}, qr_receive: ${previous.qr_receive ? "on" : "off"}`,
          new_status: "qr_payment: on, qr_receive: on", reason: reason.trim(), source: "BULK_QR_ENABLE",
          created_at: FieldValue.serverTimestamp(),
        });
        queueAlert(tx, db, doc.id, `permissions-${audit.id}`, "QR permissions enabled", "An administrator enabled your QR payment and receive permissions. Existing account and transfer restrictions still apply.", "Account update");
        changed++;
      }
      return { denied: false, scanned: docs.length, customers, changed, alreadyEnabled, skipped, nextAfter: page.size > PAGE_SIZE ? docs[docs.length - 1].id : null } as const;
    });
    if (result.denied) return fail("Administrator access denied.", 403);
    return reply({ success: true, ...result });
  } catch (error) {
    console.error("Bulk QR permissions failed", error);
    return fail("Unable to confirm this batch. Earlier batches may have been saved. Check the audit log before restarting.", 500);
  }
}
