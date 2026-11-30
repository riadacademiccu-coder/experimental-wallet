import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { getCurrentWalletUser } from "@/lib/firebase/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function reply(body: object, status = 200) { return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } }); }
function fail(error: string, status: number) { return reply({ success: false, error }, status); }
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return fail("Invalid request origin.", 403);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return fail("JSON required.", 415);
  const admin = await getCurrentWalletUser();
  if (!admin || admin.role !== "ADMIN") return fail("Administrator access required.", 403);
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 4000) return fail("Request too large.", 413);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fail("Invalid request.", 400);
    body = parsed as Record<string, unknown>;
  } catch { return fail("Invalid request.", 400); }
  const { targetUid, action, reason } = body;
  if (typeof targetUid !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(targetUid) || targetUid === admin.uid) return fail("Invalid customer.", 400);
  if (action !== "NOTE" && action !== "REVOKE_SESSIONS") return fail("Invalid action.", 400);
  if (typeof reason !== "string" || reason.trim().length < 5 || reason.trim().length > 200) return fail("Enter 5–200 characters.", 400);
  const db = getAdminDb();
  const targetRef = db.collection("profiles").doc(targetUid);
  const adminRef = db.collection("profiles").doc(admin.uid);
  const auditRef = db.collection("admin_audit_logs").doc();
  try {
    const result = await db.runTransaction(async tx => {
      const [a, t] = await Promise.all([tx.get(adminRef), tx.get(targetRef)]);
      const actor = a.data(), target = t.data();
      if (actor?.user_id !== admin.uid || actor.role !== "ADMIN" || actor.status !== "ACTIVE") return { error: "Administrator access denied.", status: 403 } as const;
      if (target?.user_id !== targetUid || target.role !== "USER") return { error: "Customer not found.", status: 404 } as const;
      if (action === "REVOKE_SESSIONS") {
        tx.update(targetRef, { session_not_before: Math.max(typeof target.session_not_before === "number" ? target.session_not_before : 0, Math.floor(Date.now()/1000)+1), updated_at: FieldValue.serverTimestamp() });
      }
      // Notes are admin-only audit records, not customer-facing profile fields.
      tx.create(auditRef, { actor_user_id: admin.uid, target_user_id: targetUid, action: action === "NOTE" ? "ADMIN_USER_NOTE" : "ADMIN_USER_REVOKE_SESSIONS", reason: reason.trim(), created_at: FieldValue.serverTimestamp() });
      return { ok: true } as const;
    });
    if ("error" in result && typeof result.error === "string") return fail(result.error, result.status ?? 500);
    let revocationWarning = false;
    if (action === "REVOKE_SESSIONS") {
      try { await getAdminAuth().revokeRefreshTokens(targetUid); }
      catch (e) { revocationWarning = true; console.error("Token revocation failed", e); }
    }
    return reply({ success: true, revocationWarning });
  } catch (e) {
    console.error("Customer action failed", e);
    return fail("Unable to confirm action. Refresh and check the audit log before retrying.", 500);
  }
}
