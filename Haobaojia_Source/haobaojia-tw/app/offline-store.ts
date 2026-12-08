import {quoteSchema,companySchema,validateForSave} from "./quote-model";
import type {Quote} from "./quote-model";
const QUOTES="haobaojia-offline-quotes-v1",PROFILE="haobaojia-offline-profile-v1";
export async function offlineApi(path:string,options?:RequestInit){
  const method=options?.method||"GET";
  let raw;try{raw=localStorage.getItem(QUOTES);}catch{throw new Error("此瀏覽器不允許儲存，請下載後使用一般瀏覽器開啟，並允許網站資料儲存。");}
  const quotes:Quote[]=raw?JSON.parse(raw):[];
  const body=options?.body?JSON.parse(String(options.body)):null;
  const write=(key:string,value:unknown)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{throw new Error("瀏覽器儲存空間不足或禁止儲存。請先匯出備份，再釋放空間後重試。");}};
  if(path==="/api/quotes"){
    if(method==="GET")return {quotes};
    if(method==="PUT"){
      const parsed=quoteSchema.safeParse(body);if(!parsed.success)throw new Error(parsed.error.issues[0]?.message||"報價格式無效。");
      const q=parsed.data,error=validateForSave(q);if(error)throw new Error(error);
      const existing=quotes.find(i=>i.id===q.id);
      if(q.revision>0&&(!existing||existing.revision!==q.revision))throw new Error("報價已在其他分頁更新，請先匯出草稿並重新開啟紀錄。");
      if(quotes.some(i=>i.id!==q.id&&i.number===q.number))throw new Error("此報價編號已存在，請修改後再儲存。");
      if(!existing&&quotes.length>=1000)throw new Error("已達 1,000 份報價上限，請先備份並刪除不需要的紀錄。");
      const stored={...q,revision:(existing?.revision||0)+1,updatedAt:Date.now()};
      write(QUOTES,[stored,...quotes.filter(i=>i.id!==q.id)]);return {quote:stored};
    }
    if(method==="DELETE"){
      const existing=quotes.find(i=>i.id===body.id);if(!existing||existing.revision!==body.revision)throw new Error("報價已更新或已刪除，請重新整理紀錄。");
      write(QUOTES,quotes.filter(i=>i.id!==body.id));return {ok:true};
    }
  }
  if(path==="/api/profile"){
    const raw=localStorage.getItem(PROFILE),saved=raw?JSON.parse(raw):{profile:null,revision:0};
    if(method==="GET")return saved;
    if(method==="PUT"){
      const p=companySchema.safeParse(body.profile);if(!p.success)throw new Error(p.error.issues[0]?.message||"公司資料格式無效。");
      if(!p.data.name.trim())throw new Error("請填寫公司／工作室名稱。");
      if(saved.revision!==body.revision)throw new Error("公司資料已在其他分頁更新，請重新整理後再編輯。");
      const next={profile:p.data,revision:saved.revision+1};write(PROFILE,next);return next;
    }
  }
  throw new Error("不支援此操作。");
}
