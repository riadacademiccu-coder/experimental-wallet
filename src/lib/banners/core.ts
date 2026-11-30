export const MAX_IMAGE_BYTES = 120 * 1024;
export const MAX_ENABLED = 20;
export const PLACEMENTS = ["popup", "top", "dashboard"] as const;
export const FREQUENCIES = ["once", "daily", "visit"] as const;
export const AUDIENCES = ["all", "active", "frozen", "public"] as const;
export const THEMES = ["blue", "green", "purple", "orange"] as const;
export const LINKS = ["", "/firebase-dashboard", "/firebase-services", "/firebase-notifications", "/firebase-qr", "/firebase-statement", "/firebase-profile", "/firebase-login"] as const;
export type BannerInput = {title:string; description:string; image:string; placement:typeof PLACEMENTS[number]; frequency:typeof FREQUENCIES[number]; audience:typeof AUDIENCES[number]; theme:typeof THEMES[number]; buttonText:string; buttonLink:string; startsAt:number|null; endsAt:number|null; priority:number; enabled:boolean};
export type Banner = BannerInput & {id:string; revision:number; version:number; createdAt:number; updatedAt:number; deleted:boolean; reached:number; dismissed:number; clicked:number};
export type Marker = {revision?:number; viewed?:boolean; dismissed?:boolean; dismissedDay?:string; clicked?:boolean};
export const ID = /^[a-zA-Z0-9_-]{1,128}$/;
export const DEFAULT_BANNER: BannerInput = {title:"",description:"",image:"",placement:"popup",frequency:"once",audience:"all",theme:"blue",buttonText:"Got it!",buttonLink:"",startsAt:null,endsAt:null,priority:0,enabled:false};
function choice<T extends string>(value:unknown, options:readonly T[]):T { if(typeof value!=="string"||!options.includes(value as T)) throw Error("Invalid banner option."); return value as T; }
function text(value:unknown, max:number, required=false):string {if(typeof value!=="string"||value.length>max||(required&&!value.trim()))throw Error("Check banner text length."); return value.trim();}
function date(value:unknown):number|null {if(value===null)return null;if(typeof value!=="number"||!Number.isSafeInteger(value)||value<0||value>4102444800000)throw Error("Invalid schedule date.");return value;}
export function validateBanner(value:unknown):BannerInput {
 if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Invalid banner."); const b=value as Record<string,unknown>;
 const startsAt=date(b.startsAt),endsAt=date(b.endsAt); if(startsAt!==null&&endsAt!==null&&startsAt>=endsAt)throw Error("End time must be after start time.");
 if(typeof b.priority!=="number"||!Number.isInteger(b.priority)||b.priority<0||b.priority>100||typeof b.enabled!=="boolean")throw Error("Invalid priority or status.");
 const image=text(b.image,Math.ceil(MAX_IMAGE_BYTES/3)*4+40); if(image&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image))throw Error("Upload a PNG, JPEG or WebP image.");
 const buttonLink=choice(b.buttonLink,LINKS), buttonText=text(b.buttonText,40); if(buttonLink&&!buttonText)throw Error("Enter button text.");
 const placement=choice(b.placement,PLACEMENTS),audience=choice(b.audience,AUDIENCES); if(audience==="public"&&placement==="dashboard")throw Error("Public banners must be popup or top bar.");
 return {title:text(b.title,100,true),description:text(b.description,1600,true),image,placement,frequency:choice(b.frequency,FREQUENCIES),audience,theme:choice(b.theme,THEMES),buttonText,buttonLink,startsAt,endsAt,priority:b.priority,enabled:b.enabled};
}
export function isLive(b:BannerInput & {deleted?:boolean},now:number){return b.enabled&&!b.deleted&&(b.startsAt===null||b.startsAt<=now)&&(b.endsAt===null||now<b.endsAt);}
export function matches(b:BannerInput, status:"ACTIVE"|"FROZEN"|"PUBLIC") {return status==="PUBLIC"?b.audience==="public":b.audience==="all"||b.audience==="public"||(b.audience==="active"&&status==="ACTIVE")||(b.audience==="frozen"&&status==="FROZEN");}
export function dhakaDay(now:number){return new Date(now+6*60*60*1000).toISOString().slice(0,10);}
export function dismissed(b:Banner,m:Marker|undefined,now:number){return m?.revision===b.revision&&(b.frequency==="once"?m.dismissed===true:b.frequency==="daily"?m.dismissedDay===dhakaDay(now):false);}
export function sortBanners(a:Banner,b:Banner){return b.priority-a.priority||b.createdAt-a.createdAt||a.id.localeCompare(b.id);}
export function applyEvent(b:Banner,old:Marker|undefined,event:"view"|"dismiss"|"click",now:number){const m:Marker=old?.revision===b.revision?{...old}:{revision:b.revision};const delta={reached:0,dismissed:0,clicked:0};if(!m.viewed){m.viewed=true;delta.reached=1;}if(event==="dismiss"||event==="click"){if(!m.dismissed){m.dismissed=true;delta.dismissed=1;}m.dismissedDay=dhakaDay(now);}if(event==="click"&&!m.clicked){m.clicked=true;delta.clicked=1;}return {marker:m,delta};}
