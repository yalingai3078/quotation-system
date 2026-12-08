import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { companySchema } from "../../quote-model";
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
export const dynamic="force-dynamic";
export async function GET(){
  const user=await getChatGPTUser();if(!user)return json({error:"請先登入。"},401);
  if(!env.DB)return json({error:"公司資料暫時無法讀取。"},503);
  try{const r=await env.DB.prepare("SELECT data, revision FROM profiles WHERE owner = ?").bind(user.userId).first<{data:string,revision:number}>();return json({profile:r?JSON.parse(r.data):null,revision:r?.revision||0});}
  catch{return json({error:"公司資料讀取失敗。"},500);}
}
export async function PUT(request:Request){
  const user=await getChatGPTUser();if(!user)return json({error:"請先登入。"},401);
  if(request.headers.get("origin")!==new URL(request.url).origin)return json({error:"請從網站內操作。"},403);
  if(!env.DB)return json({error:"公司資料暫時無法儲存。"},503);
  try{const raw=await request.text();if(raw.length>20000)return json({error:"公司資料過大。"},413);
    const body=JSON.parse(raw),p=companySchema.safeParse(body.profile);if(!p.success)return json({error:p.error.issues[0]?.message},400);
    if(!p.data.name.trim())return json({error:"請填寫公司／工作室名稱。"},400);
    const rev=body.revision;if(!Number.isInteger(rev)||rev<0)return json({error:"公司資料版本無效。"},400);
    if(rev===0){await env.DB.prepare("INSERT INTO profiles (owner, data, revision) VALUES (?, ?, 1)").bind(user.userId,JSON.stringify(p.data)).run();}
    else{const r=await env.DB.prepare("UPDATE profiles SET data = ?, revision = ? WHERE owner = ? AND revision = ?").bind(JSON.stringify(p.data),rev+1,user.userId,rev).run();if(!r.meta.changes)return json({error:"公司資料已在其他裝置更新，請重新整理再編輯。"},409);}
    return json({profile:p.data,revision:rev+1});
  }catch(e){return json({error:String(e).includes("UNIQUE")?"公司資料已在其他裝置建立，請重新整理。":"儲存公司資料失敗，請稍後重試。"},String(e).includes("UNIQUE")?409:500);}
}
