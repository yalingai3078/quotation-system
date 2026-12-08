import { z } from "zod";
export const companySchema = z.object({
  name: z.string().max(160), taxId: z.string().regex(/^$|^\d{8}$/, "統一編號須為 8 位數字"),
  contact: z.string().max(100), phone: z.string().max(60), email: z.string().max(160),
  address: z.string().max(300), bank: z.string().max(500),
});
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => {
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0,10) === s;
}, "日期無效");
export const quoteSchema = z.object({
  id: z.string().uuid(), number: z.string().trim().min(1).max(60), title: z.string().trim().min(1).max(160),
  date, validUntil: date, status: z.enum(["draft", "sent", "accepted", "declined"]),
  buyerType: z.enum(["business", "person"]), seller: companySchema, customer: companySchema,
  priceMode: z.enum(["inclusive", "exclusive"]), taxType: z.enum(["taxable", "zero", "exempt", "receipt"]),
  taxBasis: z.string().max(1000), discountType: z.enum(["amount", "percent"]), discount: z.number().finite().min(0).max(1000000000000),
  items: z.array(z.object({id:z.string().min(1).max(80), name:z.string().max(300), spec:z.string().max(1000),
    qty:z.number().finite().positive().max(100000).refine(n=>Math.abs(n*10000-Math.round(n*10000))<0.0001,"數量最多 4 位小數"), unit:z.string().max(30), price:z.number().finite().min(0).max(100000000).refine(n=>Math.abs(n*100-Math.round(n*100))<0.0001,"單價最多 2 位小數"),
  })).min(1).max(100), payment: z.string().max(3000), notes: z.string().max(5000),
  revision:z.number().int().min(0).default(0), updatedAt:z.number().int().nonnegative().optional(),
}).superRefine((q,ctx) => {
  if(q.validUntil<q.date)ctx.addIssue({code:"custom",path:["validUntil"],message:"有效期限不可早於報價日期"});
  if(q.discountType === "percent" && q.discount>100)ctx.addIssue({code:"custom",path:["discount"],message:"折扣比例不可超過 100%"});
  if(q.discountType === "amount" && q.discount>subtotal(q.items))ctx.addIssue({code:"custom",path:["discount"],message:"折扣不可超過小計"});
  if(new Set(q.items.map(i=>i.id)).size!==q.items.length)ctx.addIssue({code:"custom",path:["items"],message:"品項識別碼重複，請重新建立品項"});
});
export type Company = z.infer<typeof companySchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type Item = Quote["items"][number];
export const EMPTY_COMPANY: Company={name:"",taxId:"",contact:"",phone:"",email:"",address:"",bank:""};
export const STATUS: Record<Quote["status"],string>={draft:"草稿",sent:"已送出",accepted:"已成交",declined:"未成交"};
export const TAX_LABEL:Record<Quote["taxType"],string>={taxable:"應稅 5%",zero:"零稅率 0%",exempt:"免稅",receipt:"免用統一發票"};
export function today(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
export function plusDays(s:string,n:number){const d=new Date(s+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
export function roundRatio(a:bigint,b:bigint){return Number((a+b/2n)/b);}
// Quantity: four decimals; unit prices: two decimals. Round each line half up to TWD.
export function lineAmount(i:Pick<Item,"qty"|"price">){
  const q=BigInt(Math.round(Math.max(0,Number(i.qty)||0)*10000));
  const p=BigInt(Math.round(Math.max(0,Number(i.price)||0)*100));return roundRatio(q*p,1000000n);
}
export function subtotal(items:Pick<Item,"qty"|"price">[]){return items.reduce((a,i)=>a+lineAmount(i),0);}
export function calculate(q:Pick<Quote,"items"|"taxType"|"priceMode"|"discountType"|"discount">){
  const sub=subtotal(q.items);
  const rawDiscount=q.discountType==="percent" ? roundRatio(BigInt(sub)*BigInt(Math.round((Number(q.discount)||0)*100)),10000n) : Math.round(Number(q.discount)||0);
  const discount=Math.max(0,Math.min(sub,rawDiscount)),net=sub-discount;
  const tax=q.taxType!=="taxable"?0:q.priceMode==="inclusive"?roundRatio(BigInt(net),21n):roundRatio(BigInt(net),20n);
  const total=q.taxType==="taxable"&&q.priceMode==="exclusive"?net+tax:net;return {sub,discount,sales:total-tax,tax,total};
}
export const money=(n:number)=>new Intl.NumberFormat("zh-TW",{maximumFractionDigits:0}).format(n);
export function newQuote(seller:Company=EMPTY_COMPANY,sample=false):Quote{
  const d=today();return {id:crypto.randomUUID(),number:`QT-${d.replaceAll("-","")}-${crypto.randomUUID().slice(0,4).toUpperCase()}`,
    title:sample?"品牌網站設計與開發":"",date:d,validUntil:plusDays(d,30),status:"draft",buyerType:"business",
    seller:sample?{...EMPTY_COMPANY,name:"好點子設計工作室",contact:"專案窗口",email:"hello@example.com",address:"台北市中山區（範例資料）"}:{...seller},
    customer:sample?{...EMPTY_COMPANY,name:"日常選物有限公司",contact:"陳小姐",email:"client@example.com"}:{...EMPTY_COMPANY},
    priceMode:"inclusive",taxType:"taxable",taxBasis:"",discountType:"amount",discount:0,
    items:sample?[
      {id:crypto.randomUUID(),name:"網站視覺與介面設計",spec:"首頁與 4 個內頁・含 2 次設計調整",qty:1,unit:"式",price:18900},
      {id:crypto.randomUUID(),name:"響應式網站開發",spec:"手機、平板、桌面版・基本 SEO 設定",qty:1,unit:"式",price:37800},
      {id:crypto.randomUUID(),name:"網站上線與操作教學",spec:"正式環境部署・1 次線上教學",qty:1,unit:"式",price:6300},
    ]:[{id:crypto.randomUUID(),name:"",spec:"",qty:1,unit:"式",price:0}],
    payment:"確認合作後支付 50% 訂金，驗收完成後支付尾款 50%。",notes:"1. 本報價有效期限為報價日起 30 天。\n2. 服務範圍如有調整，將另行確認報價。",revision:0};
}
export function validateForSave(q:Quote):string|null{
  const result=quoteSchema.safeParse(q);if(!result.success)return result.error.issues[0]?.message||"請檢查報價內容";
  if(!q.seller.name.trim())return "請填寫開立公司／工作室名稱";
  if(!q.customer.name.trim())return "請填寫客戶名稱";
  if(q.items.some(i=>!i.name.trim()))return "請填寫每一項品項名稱";
  if(q.status!=="draft" && ["zero","exempt"].includes(q.taxType) && !q.taxBasis.trim())return "請填寫零稅率／免稅的適用依據後再變更狀態";
  return null;
}
