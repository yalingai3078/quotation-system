import { Quote, calculate, lineAmount, money, TAX_LABEL } from "./quote-model";

export default function QuoteDocument({quote:q,compact=false}:{quote:Quote,compact?:boolean}){
  const t=calculate(q),taxable=q.taxType==="taxable";
  const details=(p:Quote["seller"])=>[p.taxId&&`統編 ${p.taxId}`,p.contact,p.phone,p.email,p.address].filter(Boolean);
  return <article className={`quote-paper ${compact?"paper-compact":""}`}>
    <header className="paper-header"><div><div className="paper-brand">{q.seller.name||"您的公司／工作室"}</div><span className="paper-english">A PROPOSAL FOR GOOD BUSINESS</span></div><div className="paper-title">報價單<span>QUOTATION</span></div></header>
    <div className="paper-metadata"><span>{q.number}</span><span>報價日期 {q.date}<br/>有效期限 {q.validUntil}</span></div>
    <h2 className="paper-project">{q.title||"專案名稱"}</h2>
    <div className="paper-parties"><div><label>報價予</label><h3>{q.customer.name||"客戶名稱"}</h3>{details(q.customer).map((s,i)=><p key={i}>{s}</p>)}</div><div><label>開立單位</label><h3>{q.seller.name||"公司／工作室名稱"}</h3>{details(q.seller).map((s,i)=><p key={i}>{s}</p>)}</div></div>
    <table className="paper-items"><thead><tr><th>品項與規格</th><th>數量</th><th>單價{taxable?(q.priceMode==="inclusive"?"（含稅）":"（未稅）"):""}</th><th>金額</th></tr></thead><tbody>{q.items.map((i,n)=><tr key={i.id+"-"+n}><td><b>{i.name||"未命名品項"}</b>{i.spec&&<small>{i.spec}</small>}</td><td>{i.qty} {i.unit}</td><td>{new Intl.NumberFormat("zh-TW",{maximumFractionDigits:2}).format(i.price)}</td><td>{money(lineAmount(i))}</td></tr>)}</tbody></table>
    <div className="paper-summary"><div className="paper-summary-note"><b>幣別：新台幣 TWD</b><p>{TAX_LABEL[q.taxType]}</p>{q.taxBasis&&<p>適用依據：{q.taxBasis}</p>}{q.taxType==="receipt"&&<p>免用統一發票；本報價不另列營業稅。</p>}</div><div className="paper-totals"><div><span>品項小計</span><span>{money(t.sub)}</span></div>{t.discount>0&&<div><span>折扣{q.discountType==="percent"?`（${q.discount}%）`:""}</span><span>−{money(t.discount)}</span></div>}{taxable&&<><div><span>未稅銷售額</span><span>{money(t.sales)}</span></div><div><span>營業稅 5%</span><span>{money(t.tax)}</span></div></>}<div className="paper-grand"><span>報價總額{taxable?"（含稅）":""}</span><strong>NT$ {money(t.total)}</strong></div></div></div>
    {(q.payment||q.seller.bank)&&<section className="paper-terms"><h4>付款方式</h4>{q.payment&&<p>{q.payment}</p>}{q.seller.bank&&<p>{q.seller.bank}</p>}</section>}
    {q.notes&&<section className="paper-terms"><h4>備註與合作條款</h4><p>{q.notes}</p></section>}
    <div className="paper-signatures"><div>開立單位簽章<span/></div><div>客戶確認簽章<span/></div></div>
    <footer className="paper-footer"><span>感謝您的信任，期待一起完成美好的合作。</span><span>本文件為報價單，非統一發票。</span></footer>
  </article>;
}
