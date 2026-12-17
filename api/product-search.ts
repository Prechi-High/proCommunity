declare const process: { env: Record<string, string | undefined> };
export default async function handler(req:any,res:any){
  if(req.method!=="GET"&&req.method!=="POST") return res.status(405).json({error:"Method not allowed"});
  const query=String(req.method==="GET"?req.query?.q:req.body?.query??"").trim();
  if(query.length<2) return res.status(200).json({products:[]});
  const key=process.env.SERPER_API_KEY;
  if(!key) return res.status(500).json({error:"Live product search is not configured."});
  try{
    const r=await fetch("https://google.serper.dev/search",{method:"POST",headers:{"X-API-KEY":key,"Content-Type":"application/json"},body:JSON.stringify({q:query,gl:"ng",hl:"en",num:12})});
    if(!r.ok) return res.status(502).json({error:"Search provider unavailable."});
    const data=await r.json();
    const rows=Array.isArray(data?.organic)?data.organic:[];
    const out:any[]=[]; const seen=new Set<string>();
    const imageRows = await (async () => {
      try {
        const ir = await fetch("https://google.serper.dev/images", {
          method:"POST",
          headers:{"X-API-KEY":key,"Content-Type":"application/json"},
          body:JSON.stringify({q:query,gl:"ng",hl:"en",num:10})
        });
        if(!ir.ok) return [];
        const ij=await ir.json();
        return Array.isArray(ij?.images) ? ij.images : [];
      } catch { return []; }
    })();
    const shoppingRows = await (async () => {
      try {
        const sr = await fetch("https://google.serper.dev/shopping", {
          method:"POST",
          headers:{"X-API-KEY":key,"Content-Type":"application/json"},
          body:JSON.stringify({q:query,gl:"ng",hl:"en",num:10})
        });
        if(!sr.ok) return [];
        const sj=await sr.json();
        return Array.isArray(sj?.shopping) ? sj.shopping : [];
      } catch { return []; }
    })();
    const imageFor = (title:string) => {
      const t=title.toLowerCase();
      const tokens=t.split(/[^a-z0-9]+/).filter((x:string)=>x.length>2);
      const best=imageRows
        .map((im:any)=>({im,score:tokens.filter((x:string)=>String(im?.title??"").toLowerCase().includes(x)).length}))
        .sort((a:any,b:any)=>b.score-a.score)[0];
      return best?.score ? String(best.im?.imageUrl??"") : "";
    };
    const qNorm=query.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    const categoryFor=(text:string)=>{const t=text.toLowerCase(); if(/sunscreen|spf/.test(t)) return "Sunscreen"; if(/cleanser|face wash|facial wash/.test(t)) return "Cleanser"; if(/serum/.test(t)) return "Serum"; if(/toner/.test(t)) return "Toner"; if(/moisturizer|moisturiser|cream|lotion|body butter/.test(t)) return /body|lotion|butter/.test(t)?"Body Care":"Moisturizer"; if(/hair|shampoo|conditioner/.test(t)) return "Hair Care"; if(/perfume|fragrance|parfum/.test(t)) return "Fragrance"; if(/foundation|concealer|lipstick|mascara/.test(t)) return "Makeup"; return "Other";};
    const exact = rows.find((row:any)=>String(row?.title??"").toLowerCase().includes(qNorm) && !/review|ideas|tagged|shop /.test(String(row?.title??"").toLowerCase()));
    if(exact){
      const exactTitle=String(exact?.title??"");
      const exactImage=shoppingRows.find((s:any)=>{
        const st=String(s?.title??"").toLowerCase();
        return st.includes(qNorm) || qNorm.split(" ").filter((t:string)=>t.length>2).every((t:string)=>st.includes(t));
      })?.imageUrl || imageFor(exactTitle);
      const exactParts=exactTitle.split(/\\s+[-|–—]\\s+/);
      const exactBrand=exactParts.length>1?exactParts[0]:"";
      out.push({
        id:"online:"+qNorm.replace(/\\s+/g,"-"),
        name:query,
        brand:exactBrand,
        category:categoryFor(exactTitle+" "+String(exact?.snippet??"")),
        variant:null,
        canonicalKey:qNorm,
        officialUrl:String(exact?.link??""),
        image:String(exactImage||""),
        source:"serper",
        description:String(exact?.snippet??"")
      });
      seen.add(qNorm);
    }
    for(const row of rows){
      const title=String(row?.title??"").trim(); const link=String(row?.link??"").trim(); const snippet=String(row?.snippet??"").trim();
      if(!title||!link) continue;
      const cleaned=title.replace(/\s*[-|–—]\s*(Amazon|Jumia|Konga|eBay|Walmart|Etsy|TikTok Shop|Shopee).*$/i,"").trim();
      const parts=cleaned.split(/\s+[-|–—]\s+/);
      const brand=parts.length>1?parts[0]:"";
      const name=parts.length>1?parts.slice(1).join(" - "):cleaned;
      const canonicalKey=(brand+"|"+name).toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
      const category=categoryFor(title+" "+snippet);
      if(seen.has(canonicalKey)) continue; seen.add(canonicalKey);
      const shopping = shoppingRows.find((s:any)=>String(s?.title??"").toLowerCase().includes(name.toLowerCase()));
      out.push({id:"online:"+canonicalKey.replace(/\s+/g,"-").slice(0,90),name,brand,category,variant:null,canonicalKey,officialUrl:link,image:String(shopping?.imageUrl??imageFor(title)??""),source:"serper",description:snippet});
      if(out.length>=8) break;
    }
    return res.status(200).json({products:out});
  }catch(e){ return res.status(500).json({error:e instanceof Error?e.message:"Search failed"}); }
}