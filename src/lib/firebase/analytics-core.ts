// Date ranges use Bangladesh time (UTC+06:00) and an exclusive end.
const DAY = 86400000, OFFSET = 21600000;
export function dayKey(ms: number) { return new Date(ms + OFFSET).toISOString().slice(0,10); }
export function parseDay(s: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const ms = Date.parse(`${s}T00:00:00+06:00`);
  return Number.isFinite(ms) && dayKey(ms) === s ? ms : null;
}
export function dateRange(period: string, from: string, to: string, now = Date.now()) {
  const today = parseDay(dayKey(now))!;
  let start = today - 6 * DAY, end = today + DAY;
  if (period === "today") start = today;
  else if (period === "yesterday") { start = today-DAY; end=today; }
  else if (period === "30") start = today-29*DAY;
  else if (period === "month") start = parseDay(dayKey(now).slice(0,7)+"-01")!;
  else if (period === "year") start = parseDay(dayKey(now).slice(0,4)+"-01-01")!;
  else if (period === "custom") {
    const a = parseDay(from), b = parseDay(to);
    if (a === null || b === null || a > b || b > today || b-a >= 366*DAY) return null;
    start=a; end=b+DAY;
  }
  return {start,end,from:dayKey(start),to:dayKey(end-DAY)};
}
export function validAmount(value: unknown): value is number { return typeof value === "number" && Number.isSafeInteger(value) && value > 0; }
export type Metric = { count: number; poisha: number };
export type DayRow = {day:string; deposits:Metric; withdrawals:Metric; transfers:Metric; rejected:Metric};
export type Event = {day:string; kind:"deposits"|"withdrawals"|"transfers"|"rejected"; amount:unknown};
export function summarize(start:number,end:number,events:Event[]) {
  const empty = (): Metric => ({count:0,poisha:0});
  const rows:DayRow[]=[]; const lookup=new Map<string,DayRow>();
  for(let t=start;t<end;t+=DAY){const r={day:dayKey(t),deposits:empty(),withdrawals:empty(),transfers:empty(),rejected:empty()};rows.push(r);lookup.set(r.day,r);}
  const totals={deposits:empty(),withdrawals:empty(),transfers:empty(),rejected:empty()}; let invalid=0;
  for(const e of events){const r=lookup.get(e.day);if(!r||!validAmount(e.amount)){invalid++;continue;} if(!Number.isSafeInteger(totals[e.kind].poisha+e.amount)){invalid++;continue;} for(const m of [r[e.kind],totals[e.kind]]){m.count++;m.poisha+=e.amount;}}
  return {rows,totals,invalid};
}

// Bounded compatibility path for Firestore environments without aggregation queries.
export function sumWalletBalances(rows: {available_balance_poisha?:unknown;held_balance_poisha?:unknown}[]) {
  let available=0,held=0;
  for(const row of rows){
    const a=row.available_balance_poisha,h=row.held_balance_poisha;
    if(typeof a!=="number"||typeof h!=="number"||!Number.isSafeInteger(a)||!Number.isSafeInteger(h)||a<0||h<0||!Number.isSafeInteger(available+a)||!Number.isSafeInteger(held+h))throw Error("Invalid wallet balance record");
    available+=a;held+=h;
  }
  return {available,held};
}
