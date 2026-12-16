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
    for(const row of rows){
      const title=String(row?.title??"").trim(); const link=String(row?.link??"").trim(); const snippet=String(row?.snippet??"").trim();
      if(!title||!link) continue;
      const cleaned=title.replace(/\s*[-|–—]\s*(Amazon|Jumia|Konga|eBay|Walmart|Etsy|TikTok Shop|Shopee).*$/i,"").trim();
      const parts=cleaned.split(/\s+[-|–—]\s+/);
      const brand=parts.length>1?parts[0]:"";
      const name=parts.length>1?parts.slice(1).join(" - "):cleaned;
      const canonicalKey=(brand+"|"+name).toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
      if(seen.has(canonicalKey)) continue; seen.add(canonicalKey);
      out.push({id:"online:"+canonicalKey.replace(/\s+/g,"-").slice(0,90),name,brand,category:"Other",variant:null,canonicalKey,officialUrl:link,image:null,source:"serper",description:snippet});
      if(out.length>=8) break;
    }
    return res.status(200).json({products:out});
  }catch(e){ return res.status(500).json({error:e instanceof Error?e.message:"Search failed"}); }
}