// Pure report logic. Money stays in integer poisha. No historical balance is invented.
export const MAX_LEDGER_RECORDS = 5000;
export const MAX_STATEMENT_ROWS = 1000;
export type DateRange = { from: string; to: string; start: number; end: number };
export type LedgerRecord = { id: string; data: Record<string, unknown> };
export type StatementRow = { date: string; type: string; status: string; amount: number; credit: number; debit: number; reference: string; timestamp: number };
export class StatementError extends Error { constructor(message: string, public status = 400) { super(message); } }
export function dhakaDay(ms: number): string { return new Date(ms + 21600000).toISOString().slice(0, 10); }
function dayStart(day: unknown): number {
  if (typeof day !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(day)) throw new StatementError("Enter valid dates (YYYY-MM-DD).");
  const ms = Date.parse(day + "T00:00:00+06:00");
  if (!Number.isFinite(ms) || dhakaDay(ms) !== day) throw new StatementError("Enter valid calendar dates.");
  return ms;
}
export function parseRange(from: unknown, to: unknown, now = Date.now()): DateRange {
  const start=dayStart(from), end=dayStart(to)+86400000;
  if (end<=start || end-start>366*86400000 || (to as string)>dhakaDay(now)) throw new StatementError("Select an inclusive date range of up to 366 days, ending today or earlier.");
  return {from:from as string,to:to as string,start,end};
}
function millis(v: unknown): number | null {
  if (!v || typeof v!=="object" || !("toMillis" in v) || typeof v.toMillis!=="function") return null;
  const n:unknown=v.toMillis(); return typeof n==="number"&&Number.isFinite(n)&&Number.isFinite(new Date(n).getTime())?n:null;
}
export function checkedAmount(v: unknown): number { if(typeof v!=="number"||!Number.isSafeInteger(v)||v<0)throw new StatementError("A wallet amount is invalid. Contact support for reconciliation.",409);return v; }
function plus(a:number,b:number){return checkedAmount(a+b);}
const credits=new Set(["DEPOSIT","ADMIN_CREDIT","BONUS","REFUND","TRANSFER_IN"]);
const debits=new Set(["WITHDRAWAL","ADMIN_DEBIT","TRANSFER_OUT"]);
const statuses=new Set(["COMPLETED","PENDING","REJECTED","FAILED","CANCELLED"]);
export function summarize(records: LedgerRecord[], uid:string, range: DateRange) {
 if(records.length>MAX_LEDGER_RECORDS)throw new StatementError("This wallet exceeds the 5,000-record report safety limit. Contact support for a complete export.",413);
 const rows:StatementRow[]=[];let totalCredit=0,totalDebit=0,pending=0,rejected=0;
 for(const {id,data:d} of records){
  if(d.user_id!==uid)throw new StatementError("Wallet history ownership mismatch.",409);
  const type=typeof d.type==="string"?d.type:"UNKNOWN",status=typeof d.status==="string"?d.status:"UNKNOWN";
  const created=millis(d.created_at);if(created===null)throw new StatementError("A transaction date is missing. Contact support for reconciliation.",409);
  // A completed or rejected withdrawal settles on its review date, not its request date.
  const settled=type==="WITHDRAWAL"&&(status==="COMPLETED"||status==="REJECTED");
  const event=settled?millis(d.reviewed_at):created;
  if(event===null||event<created)throw new StatementError("A withdrawal settlement date is missing or invalid. Contact support for reconciliation.",409);
  if(event<range.start||event>=range.end)continue;
  if(!statuses.has(status)||(!credits.has(type)&&!debits.has(type)))throw new StatementError("An unsupported ledger entry exists in this period. Contact support for reconciliation.",409);
  const amount=checkedAmount(d.amount_poisha),credit=status==="COMPLETED"&&credits.has(type)?amount:0,debit=status==="COMPLETED"&&debits.has(type)?amount:0;
  totalCredit=plus(totalCredit,credit);totalDebit=plus(totalDebit,debit);
  if(status==="PENDING")pending=plus(pending,amount);if(status==="REJECTED")rejected=plus(rejected,amount);
  const reference=typeof d.reference==="string"&&d.reference.trim()?d.reference:id;
  if(reference.length>256||!/^[-\x20-\x7e]+$/.test(reference))throw new StatementError("A transaction reference cannot be represented safely. Contact support.",409);
  rows.push({date:dhakaDay(event),timestamp:event,type:d.channel==="QR"&&type==="TRANSFER_IN"?"QR RECEIVE":d.channel==="QR"&&type==="TRANSFER_OUT"?"QR PAYMENT":type.replaceAll("_"," "),status,amount,credit,debit,reference});
  if(rows.length>MAX_STATEMENT_ROWS)throw new StatementError("More than 1,000 entries in this period. Select a shorter date range.",413);
 }
 rows.sort((a,b)=>a.timestamp-b.timestamp||a.reference.localeCompare(b.reference)||a.type.localeCompare(b.type));
 return {rows,totalCredit,totalDebit,pending,rejected};
}
export type StatementData={id:string;name:string;accountNumber:string;status:string;generatedAt:string;range:DateRange;available:number;held:number;summary:ReturnType<typeof summarize>};
