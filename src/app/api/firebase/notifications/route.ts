import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getCurrentWalletUser } from "@/lib/firebase/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { inbox, reads, getInbox, MESSAGE_ID, publishedCollection } from "@/lib/firebase/communication";
import { canSignIn, sessionIsCurrent } from "@/lib/firebase/access-policy";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function reply(body: object, status = 200) { return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } }); }
export async function GET() {
  const user = await getCurrentWalletUser();
  if (!user || user.role !== "USER") return reply({ error: "Customer sign-in required." }, 401);
  try { return reply({ items: await getInbox(user.uid,user.status) }); } catch { return reply({ error: "Notifications temporarily unavailable." }, 503); }
}
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin || !request.headers.get("content-type")?.includes("application/json")) return reply({ error: "Invalid request." }, 403);
  const user = await getCurrentWalletUser();
  if (!user || user.role !== "USER") return reply({ error: "Customer sign-in required." }, 401);
  try {
    const raw = await request.text(); if (raw.length > 30000) return reply({ error: "Request too large." }, 413);
    const body = JSON.parse(raw);
    if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 100) return reply({ error: "Invalid selection." }, 400);
    const items = body.items as {id: string; source: string}[];
    if (items.some(i => !i || typeof i.id !== "string" || !MESSAGE_ID.test(i.id) || !["personal", "announcement"].includes(i.source))) return reply({ error: "Invalid selection." }, 400);
    const unique = [...new Map(items.map(i => [`${i.source}:${i.id}`, i])).values()];
    const db = getAdminDb();
    const ok = await db.runTransaction(async tx => {
      const profile = (await tx.get(db.collection("profiles").doc(user.uid))).data();
      if (!profile || profile.user_id !== user.uid || profile.role !== "USER" || !canSignIn(profile) || !sessionIsCurrent(profile, user.authTime)) return false;
      const refs = unique.map(i => i.source === "personal" ? [inbox(db, user.uid).doc(i.id)] : [db.collection("published_announcements").doc(i.id), db.collection(publishedCollection(profile.status === "FROZEN" ? "frozen" : "active")).doc(i.id)]);
      const docs = await Promise.all(refs.map(list => Promise.all(list.map(r => tx.get(r)))));
      unique.forEach((i, n) => {
        if (!docs[n].some(d => d.exists)) return;
        if (i.source === "personal") tx.update(refs[n][0], { read: true });
        else tx.set(reads(db, user.uid).doc(i.id), { read_at: FieldValue.serverTimestamp() });
      });
      return true;
    });
    return ok ? reply({ success: true }) : reply({ error: "Session no longer valid." }, 403);
  } catch { return reply({ error: "Unable to mark notifications as read." }, 400); }
}
