import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { quoteSchema, validateForSave } from "../../quote-model";
export const dynamic="force-dynamic";
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
async function context(request:Request,write=false){
  const user=await getChatGPTUser();if(!user)return {error:json({error:"請先登入後再儲存報價。"},401)};
  if(write&&request.headers.get("origin")!==new URL(request.url).origin)return {error:json({error:"請從網站內操作。"},403)};
  if(!env.DB)return {error:json({error:"雲端儲存暫時無法使用，請稍後重試。"},503)};
  return {user,db:env.DB};
}
export async function GET(request:Request){
  const c=await context(request);if(c.error)return c.error;
  try{const r=await c.db!.prepare("SELECT data, revision, updated_at FROM quotes WHERE owner = ? ORDER BY updated_at DESC LIMIT 1000").bind(c.user!.userId).all<{data:string,revision:number,updated_at:number}>();
    return json({quotes:r.results.map(r=>({...JSON.parse(r.data),revision:r.revision,updatedAt:r.updated_at}))});
  }catch{return json({error:"讀取報價紀錄失敗，請重新整理。"},500);}
}
export async function PUT(request:Request){
  const c=await context(request,true);if(c.error)return c.error;
  try{const body=await request.text();if(body.length>180000)return json({error:"報價內容過大。"},413);
    const parsed=quoteSchema.safeParse(JSON.parse(body));if(!parsed.success)return json({error:parsed.error.issues[0]?.message||"報價內容無效。"},400);
    const q=parsed.data;const validation=validateForSave(q);if(validation)return json({error:validation},400);
    const now=Date.now(),next=q.revision+1,stored={...q,revision:next,updatedAt:now};
    if(q.revision===0){
      const count=await c.db!.prepare("SELECT count(*) AS n FROM quotes WHERE owner = ?").bind(c.user!.userId).first<{n:number}>();
      if((count?.n||0)>=1000)return json({error:"已達 1,000 份報價上限，請先備份並刪除不需要的紀錄。"},400);
      await c.db!.prepare("INSERT INTO quotes (id, owner, number, data, revision, updated_at) VALUES (?, ?, ?, ?, ?, ?)").bind(q.id,c.user!.userId,q.number,JSON.stringify(stored),next,now).run();
    } else {
      const r=await c.db!.prepare("UPDATE quotes SET number = ?, data = ?, revision = ?, updated_at = ? WHERE id = ? AND owner = ? AND revision = ?").bind(q.number,JSON.stringify(stored),next,now,q.id,c.user!.userId,q.revision).run();
      if(!r.meta.changes)return json({error:"這份報價已在其他分頁或裝置更新。請先匯出目前草稿，再從報價紀錄重新開啟。"},409);
    }return json({quote:stored});
  }catch(e){if(String(e).includes("UNIQUE"))return json({error:"這個報價編號已存在，請修改編號或重新開啟原報價。"},409);
    if(e instanceof SyntaxError)return json({error:"報價格式無效。"},400);
    return json({error:"儲存失敗，內容仍保留在畫面上，請稍後重試。"},500);}
}
export async function DELETE(request:Request){
  const c=await context(request,true);if(c.error)return c.error;
  try{const {id,revision}=await request.json() as {id:string,revision:number};
    if(typeof id!=="string"||!Number.isInteger(revision))return json({error:"報價資料無效。"},400);
    const r=await c.db!.prepare("DELETE FROM quotes WHERE id = ? AND owner = ? AND revision = ?").bind(id,c.user!.userId,revision).run();
    return r.meta.changes?json({ok:true}):json({error:"報價已更新或已刪除，請重新整理紀錄。"},409);
  }catch{return json({error:"刪除失敗，請稍後重試。"},500);}
}
