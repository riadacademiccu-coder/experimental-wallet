import { queueAlert } from "@/lib/firebase/communication";
import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { LIVE_SERVICES, normalizePermissions, type ServiceKey } from "@/lib/firebase/access-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
function fail(error: string, status: number) { return reply({ success: false, error }, status); }

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return fail("Invalid request origin.", 403);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return fail("JSON required.", 415);
  const admin = await getCurrentWalletUser();
  if (!admin || admin.role !== "ADMIN") return fail("Administrator access required.", 403);
  let data: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 4000) return fail("Request too large.", 413);
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return fail("Invalid request.", 400);
    data = value as Record<string, unknown>;
  } catch { return fail("Invalid request.", 400); }
  const { targetUid, changes, expected, reason } = data;
  if (typeof targetUid !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(targetUid) || targetUid === admin.uid) return fail("Invalid target customer.", 400);
  if (typeof reason !== "string" || reason.trim().length < 5 || reason.trim().length > 200) return fail("Enter a reason of 5–200 characters.", 400);
  if (!changes || typeof changes !== "object" || Array.isArray(changes) || !expected || typeof expected !== "object" || Array.isArray(expected)) return fail("Invalid permissions.", 400);
  const updates = Object.entries(changes);
  const prior = expected as Record<string, unknown>;
  if (!updates.length || updates.some(([k, v]) => !(LIVE_SERVICES as readonly string[]).includes(k) || typeof v !== "boolean" || typeof prior[k] !== "boolean")) return fail("Only supported service permissions may be changed.", 400);
  const db = getAdminDb();
  const adminRef = db.collection("profiles").doc(admin.uid);
  const targetRef = db.collection("profiles").doc(targetUid);
  const auditRef = db.collection("admin_audit_logs").doc();
  try {
    const result = await db.runTransaction(async tx => {
      const [a, t] = await Promise.all([tx.get(adminRef), tx.get(targetRef)]);
      const actor = a.data(), target = t.data();
      if (actor?.user_id !== admin.uid || actor.role !== "ADMIN" || actor.status !== "ACTIVE") return { error: "Administrator access denied.", status: 403 } as const;
      if (target?.user_id !== targetUid || target.role !== "USER") return { error: "Customer not found.", status: 404 } as const;
      const previous = normalizePermissions(target.permissions);
      if (updates.some(([k]) => previous[k as ServiceKey] !== prior[k])) return { error: "Permissions changed. Refresh the page before retrying.", status: 409 } as const;
      const next = { ...previous };
      for (const [k, v] of updates) next[k as ServiceKey] = v as boolean;
      const changed = updates.filter(([k]) => previous[k as ServiceKey] !== next[k as ServiceKey]);
      if (changed.length) {
        tx.update(targetRef, { permissions: next, updated_at: FieldValue.serverTimestamp() });
        queueAlert(tx, db, targetUid, `permissions-${auditRef.id}`, "Service permissions updated", "An administrator updated your service permissions. Contact support for details.", "Account update");
        tx.create(auditRef, {
          actor_user_id: admin.uid, target_user_id: targetUid, action: "ADMIN_SET_USER_PERMISSIONS",
          previous_permissions: previous, new_permissions: next,
          previous_status: changed.map(([k]) => `${k}: ${previous[k as ServiceKey] ? "on" : "off"}`).join(", "),
          new_status: changed.map(([k]) => `${k}: ${next[k as ServiceKey] ? "on" : "off"}`).join(", "),
          reason: reason.trim(), created_at: FieldValue.serverTimestamp(),
        });
      }
      return { permissions: next, changed: changed.length > 0 } as const;
    });
    if ("error" in result && typeof result.error === "string") return fail(result.error, result.status ?? 500);
    return reply({ success: true, ...result });
  } catch (error) {
    console.error("Permission update failed", error);
    return fail("Unable to update permissions. Refresh to verify before retrying.", 500);
  }
}
