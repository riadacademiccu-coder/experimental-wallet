// Shared, pure policy. No Firebase credentials or server-only dependencies.
export const SERVICE_KEYS = ["transfer", "receive", "deposit", "withdraw", "edit_profile", "qr_payment", "qr_receive", "statement"] as const;
export type ServiceKey = typeof SERVICE_KEYS[number];
export type Permissions = Record<ServiceKey, boolean>;
export type AccountStatus = "ACTIVE" | "FROZEN" | "SUSPENDED";
export const LIVE_SERVICES = ["transfer", "receive", "deposit", "withdraw", "edit_profile", "qr_payment", "qr_receive", "statement"] as const;
export const DEFAULT_PERMISSIONS: Readonly<Permissions> = Object.freeze({
  transfer: true, receive: true, deposit: true, withdraw: true, edit_profile: true,
  qr_payment: false, qr_receive: false, statement: false,
});
function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
export function normalizePermissions(value: unknown): Permissions {
  const source = record(value);
  const result = { ...DEFAULT_PERMISSIONS };
  for (const key of SERVICE_KEYS) {
    if (value !== undefined && !source) result[key] = false;
    else if (source && Object.prototype.hasOwnProperty.call(source, key)) result[key] = source[key] === true;
  }
  return result;
}
export function canSignIn(profile: unknown): boolean {
  const p = record(profile);
  return !!p && ((p.role === "ADMIN" && p.status === "ACTIVE") || (p.role === "USER" && (p.status === "ACTIVE" || p.status === "FROZEN")));
}
export function sessionIsCurrent(profile: unknown, authTime: unknown): boolean {
  const p = record(profile);
  if (!p || typeof authTime !== "number" || !Number.isSafeInteger(authTime) || authTime <= 0) return false;
  const cutoff = p.session_not_before;
  return cutoff === undefined || (typeof cutoff === "number" && Number.isSafeInteger(cutoff) && authTime >= cutoff);
}
export function canUseService(profile: unknown, key: ServiceKey): boolean {
  const p = record(profile);
  if (!p) return false;
  if (key === "statement") return p.role === "USER" && (p.status === "ACTIVE" || p.status === "FROZEN") && normalizePermissions(p.permissions).statement;
  if (p.status !== "ACTIVE" || (p.role !== "USER" && p.role !== "ADMIN")) return false;
  // QR permissions are additive; they must not bypass ordinary transfer restrictions.
  const permissions = normalizePermissions(p.permissions);
  if (key === "qr_payment") return p.role === "USER" && permissions.transfer && permissions.qr_payment;
  if (key === "qr_receive") return p.role === "USER" && permissions.receive && permissions.qr_receive;
  return permissions[key];
}
export function restrictedMessage(): string {
  return "This service is temporarily restricted. Contact your administrator if you need assistance.";
}
