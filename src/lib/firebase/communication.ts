import "server-only";
import { FieldValue, type Transaction, type Firestore, type DocumentData } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";

export const INBOX_LIMIT = 50;
export const SAFE_ID = /^[a-zA-Z0-9_-]{1,128}$/;
export const MESSAGE_ID = /^[a-zA-Z0-9_-]{1,180}$/;
export const MESSAGE_KINDS = ["Announcement", "Important notice", "Security alert", "Account update", "Service update"] as const;
export type Notice = { id: string; source: "personal" | "announcement"; title: string; message: string; kind: string; createdAt: number; read: boolean };
export function inbox(db: Firestore, uid: string) { return db.collection(`customer_inboxes/${uid}/items`); }
export function publishedCollection(audience: unknown): string {
  return audience === "active" ? "published_announcements_active" : audience === "frozen" ? "published_announcements_frozen" : "published_announcements";
}
export function reads(db: Firestore, uid: string) { return db.collection(`customer_inboxes/${uid}/announcement_reads`); }
export function money(poisha: number) { return `BDT ${(poisha / 100).toFixed(2)}`; }
// Called only on the new-operation path, inside the existing money transaction.
export function queueAlert(tx: Transaction, db: Firestore, uid: string, id: string, title: string, message: string, kind = "Transaction") {
  tx.create(inbox(db, uid).doc(id), { title, message, kind, read: false, created_at: FieldValue.serverTimestamp() });
}
export function millis(value: unknown): number {
  if (value && typeof value === "object" && "toMillis" in value && typeof value.toMillis === "function") {
    const n: unknown = value.toMillis(); return typeof n === "number" && Number.isFinite(n) ? n : 0;
  }
  return 0;
}
function notice(id: string, d: DocumentData, source: Notice["source"], read: boolean): Notice {
  return { id, source, title: String(d.title ?? "Notification"), message: String(d.message ?? ""), kind: String(d.kind ?? "Update"), createdAt: millis(d.created_at), read };
}
export async function getInbox(uid: string, status: "ACTIVE" | "FROZEN"): Promise<Notice[]> {
  const db = getAdminDb();
  const [personal, global, group] = await Promise.all([
    inbox(db, uid).orderBy("created_at", "desc").limit(INBOX_LIMIT).get(),
    db.collection("published_announcements").orderBy("created_at", "desc").limit(INBOX_LIMIT).get(),
    db.collection(publishedCollection(status === "FROZEN" ? "frozen" : "active")).orderBy("created_at", "desc").limit(INBOX_LIMIT).get(),
  ]);
  const announcements = [...global.docs, ...group.docs].sort((a,b)=>millis(b.data().created_at)-millis(a.data().created_at)||a.id.localeCompare(b.id)).slice(0,INBOX_LIMIT);
  const markers = announcements.length === 0 ? [] : await db.getAll(...announcements.map(d => reads(db, uid).doc(d.id)));
  return [...personal.docs.map(d => notice(d.id, d.data(), "personal", d.data().read === true)),
    ...announcements.map((d, i) => notice(d.id, d.data(), "announcement", markers[i].exists))]
    .sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}
