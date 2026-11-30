// Internal wallet QR v1. Account numbers are public identifiers, not credentials.
export const QR_PREFIX = "KBL:1:";
export function parseQr(value: string): string | null {
  const match = /^(?:KBL:1:)?([1-9][0-9]{11})$/.exec(value.trim());
  return match?.[1] ?? null;
}
export function qrPayload(number:string):string {
  if (!/^[1-9][0-9]{11}$/.test(number)) throw new Error("Invalid account number");
  return QR_PREFIX + number;
}
