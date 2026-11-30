// Dependency-free A4 PDF using the built-in Helvetica fonts. All PDF text is escaped.
import type { StatementData } from "./core";
const W=595.28,H=841.89;
function safe(s:string){return s.replace(/[^\x20-\x7e]/g,"?").replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");}
const money=(p:number)=>{const n=BigInt(p);return `${(n/BigInt(100)).toLocaleString("en-US")}.${String(n%BigInt(100)).padStart(2,"0")}`;};
export function displayName(s:string){const a=s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[\r\n\t]/g," ").trim();return /^[\x20-\x7e]+$/.test(a)&&a.length<=50?a:"Name not renderable; see account profile";}
export function buildStatementPdf(d:StatementData): Uint8Array {
 const pages:string[]=[];let ops:string[]=[];let y=0;
 const text=(x:number,top:number,v:string,size=10,bold=false,color="0.16 0.23 0.34")=>ops.push(`BT /${bold?"F2":"F1"} ${size} Tf ${color} rg 1 0 0 1 ${x} ${H-top} Tm (${safe(v)}) Tj ET`);
 const box=(x:number,top:number,w:number,h:number,color:string)=>ops.push(`${color} rg ${x} ${H-top-h} ${w} ${h} re f`);
 const line=(top:number)=>ops.push(`0.85 0.90 0.96 RG 0.6 w 36 ${H-top} m 559 ${H-top} l S`);
 const start=(first:boolean)=>{
  ops=[];box(0,0,W,9,"0.11 0.31 0.85");text(36,43,"KIDS BANK LTD.",21,true,"0.11 0.31 0.85");text(36,60,"Digital wallet / simulated funds",10);text(36,84,"ACCOUNT STATEMENT",15,true);text(36,103,`Statement ID: ${d.id}`,9);text(36,117,`Account: ${d.accountNumber}  |  Status: ${d.status}`,10,true);text(36,131,`Holder: ${displayName(d.name)}`,10);text(36,145,`Period: ${d.range.from} to ${d.range.to} (Asia/Dhaka)`,10);text(36,159,`Generated: ${d.generatedAt}  |  Currency: BDT`,9);
  if(first){box(36,174,523,78,"0.92 0.95 1");text(47,191,"Completed credits (period)",9);text(47,210,money(d.summary.totalCredit),15,true,"0.11 0.31 0.85");text(306,191,"Completed debits (period)",9);text(306,210,money(d.summary.totalDebit),15,true,"0.11 0.31 0.85");text(47,229,`Available now: ${money(d.available)}`,10,true);text(306,229,`Held now: ${money(d.held)}`,10,true);text(47,243,"Current balances are not historical period-end balances.",9);text(36,270,"Opening / closing / running balances: not verifiable from legacy ledger.",9);text(36,284,"Completed withdrawals use review date; pending items use request date.",9);text(36,298,"Statuses reflect generation time; only completed entries affect credit/debit totals.",9);text(36,312,"Pending and rejected amounts are shown separately, not included in totals.",9);y=333;}else y=176;
  box(36,y,523,22,"0.11 0.31 0.85");text(43,y+15,"Date (BD)",9,true,"1 1 1");text(118,y+15,"Activity / status",9,true,"1 1 1");text(326,y+15,"Credit (BDT)",9,true,"1 1 1");text(438,y+15,"Debit (BDT)",9,true,"1 1 1");y+=22;
 };
 const finish=()=>{line(795);text(36,810,"System-generated internal wallet record; not proof of real bank deposits.",8);text(36,822,"Do not share without the account holder's permission.",8);text(506,815,`Page ${pages.length+1}`,9,true);pages.push(ops.join("\n")+"\n");};
 start(true);if(!d.summary.rows.length){text(43,y+22,"No matching transactions in this period.",11);y+=35;}
 for(const r of d.summary.rows){const refs=r.reference.match(/.{1,62}/g)||["-"];const height=36+refs.length*10;if(y+height>783){finish();start(false);}text(43,y+14,r.date,9);text(118,y+14,r.type,10,true);text(118,y+27,r.status+(r.status!=="COMPLETED"?` | BDT ${money(r.amount)}`:""),8);text(326,y+14,r.status==="COMPLETED"&&r.credit?money(r.credit):"-",9);text(438,y+14,r.status==="COMPLETED"&&r.debit?money(r.debit):"-",9);refs.forEach((ref,i)=>text(43,y+39+i*10,`${i===0?"Ref: ":"      "}${ref}`,8));y+=height+5;line(y);}
 finish();
 const objects:string[]=["<< /Type /Catalog /Pages 2 0 R >>","", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"];
 const kids:number[]=[];for(const content of pages){const p=objects.length+1,c=p+1;kids.push(p);objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${c} 0 R >>`,`<< /Length ${Buffer.byteLength(content,"ascii")} >>\nstream\n${content}endstream`);}objects[1]=`<< /Type /Pages /Kids [${kids.map(n=>`${n} 0 R`).join(" ")}] /Count ${kids.length} >>`;
 let pdf="%PDF-1.4\n";const offsets=[0];objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});const xref=pdf.length;pdf+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets.slice(1).map(n=>`${String(n).padStart(10,"0")} 00000 n \n`).join("")}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
 return Uint8Array.from(Buffer.from(pdf,"ascii"));
}
