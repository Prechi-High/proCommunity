import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
const cors=corsHeaders;
const json=(b:unknown,s=200)=>Response.json(b,{status:s,headers:{...cors,"Content-Type":"application/json"}});
const STOP=new Set(["the","and","for","with","of","a","an","to","in","on","buy","shop","online","official","store","original","best","price","review","reviews","near","nigeria","ng","uk","usa","amazon","jumia","konga","walmart","ebay","etsy","tiktok","shopify"]);
const BAD=/amazon|jumia|konga|walmart|ebay|etsy|aliexpress|temu|shopee|lazada|noon|takealot|tiktok\.com|facebook\.com|instagram\.com|pinterest\./i;
const SOCIAL=/instagram|facebook|tiktok|pinterest|youtube|twitter|x\.com/i;
function norm(s:string){return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();}
function toks(s:string){return norm(s).split(" ").filter(x=>x.length>1&&!STOP.has(x));}
function jac(a:string,b:string){const A=new Set(toks(a)),B=new Set(toks(b));if(!A.size||!B.size)return 0;let i=0;for(const x of A)if(B.has(x))i++;return i/new Set([...A,...B]).size;}
function clean(t:string){return t.replace(/\s*[-|–—:]\s*(Amazon|Jumia|Konga|eBay|Walmart|Etsy|TikTok Shop|Shopee|AliExpress|Temu|Noon).*$/i,"").replace(/\s*\|.*$/,"").replace(/\s*[-|–—:]\s*(buy|shop|official store|original).*$/i,"").replace(/\s+/g," ").trim();}
function bad(url:string,title:string){return BAD.test(url)||SOCIAL.test(url)||/review|reviews|ideas|inspiration|tagged|directory/i.test(title);}
function host(u:string){try{return new URL(u).hostname.replace(/^www\./,"")}catch{return ""}}
const BRANDS=["Beauty of Joseon","The Ordinary","The Inkey List","La Roche-Posay","Paula's Choice","Drunk Elephant","Glow Recipe","Good Molecules","Some By Mi","Round Lab","Skin1004","SheaMoisture","Black Girl Sunscreen","Estee Lauder","Fenty Skin","Arami Essentials","Caro White","CeraVe","Cetaphil","Neutrogena","COSRX","Anua","Nivea","Dove","Vaseline","Aveeno","Eucerin","Garnier","L'Oreal","Olay","Bioderma","Avene","Vichy","Innisfree","Laneige","Tatcha","Kiehl's","Clinique","Palmer's","EltaMD","Supergoop","Differin","Isntree","Purito","Torriden","Medicube","Numbuzin","Klairs","Tirtir","Biore","Sebamed","Topicals","Oriki","Simple"];
function brandPattern(b:string){return new RegExp("(^|[^a-z0-9])"+norm(b).split(" ").join("[^a-z0-9]*")+"(?=$|[^a-z0-9])","i");}
function brandGuess(title:string,q:string){
 const t=clean(title);const known=BRANDS.find(b=>brandPattern(b).test(t))||BRANDS.find(b=>brandPattern(b).test(q));if(known)return known;
 const words=t.split(/\s+/);const hit=toks(q).find(x=>words.some(w=>norm(w)===x));return hit?(words.find(w=>norm(w)===hit)||""):"";
}
function canonical(title:string,brand:string){
 let n=clean(title).replace(/^(?:(?:buy|shop|order|get|new|original|authentic)\s+)+/i,"");
 if(brand)n=n.replace(brandPattern(brand)," ");
 n=n.replace(/\(?\b\d+(?:\.\d+)?\s?(?:fl\.?\s?oz|ml|g|kg|oz|lbs?|cl|l)\b\.?\)?/gi," ")
  .replace(/\s+(?:price|prices)\b.*$/i,"").replace(/\s+(?:in|online in)\s+(?:nigeria|lagos)\b.*$/i,"").replace(/\.{3}|…/g," ")
  .replace(/\(\s*\)/g," ").replace(/\([^)]*$/," ").replace(/\s+/g," ").replace(/^[\s\-–—:,./|]+|[\s\-–—:,./|&(]+$/g,"").trim();
 if(n===n.toUpperCase())n=n.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase());
 return /[a-z]{3}/i.test(n)?n:"";
}
async function loads(url:string){
 try{const r=await fetch(url,{headers:{Range:"bytes=0-0"},signal:AbortSignal.timeout(2500)});await r.body?.cancel();return r.ok&&(r.headers.get("content-type")||"").startsWith("image/");}catch{return false;}
}
function category(t:string){t=norm(t);if(/sunscreen|spf|sun protection/.test(t))return"Sunscreen";if(/cleanser|face wash|facial wash/.test(t))return"Cleanser";if(/serum|essence/.test(t))return"Serum";if(/toner|mist/.test(t))return"Toner";if(/moisturizer|moisturiser|cream|lotion|body butter/.test(t))return/body|lotion|butter/.test(t)?"Body Care":"Moisturizer";if(/shampoo|conditioner|hair|scalp/.test(t))return"Hair Care";if(/perfume|fragrance|parfum|cologne/.test(t))return"Fragrance";if(/foundation|concealer|lipstick|lip gloss|mascara|eyeliner|blush/.test(t))return"Makeup";if(/deodorant|talcum|powder|soap|body wash/.test(t))return"Body Care";return"Other";}
function variant(t:string){return t.match(/\b(\d+(?:\.\d+)?\s?(?:ml|g|kg|oz|fl\.?\s?oz|lb|lbs|cl|l))\b/i)?.[1]?.replace(/\s+/g," ").trim()||null;}
function scoreCandidate(input:{query:string,title:string,url:string,brand:string,variant:string|null,context:any,officialDomains:string[]}){
 const {query,title,url,brand,variant,context,officialDomains}=input;const cleanTitle=clean(title);const domain=host(url);
 const gtin=String(context?.gtin||context?.barcode||"");const manufacturer=String(context?.manufacturerId||context?.model||"");
 const gtinAvailable=Boolean(gtin),manufacturerAvailable=Boolean(manufacturer),officialAvailable=officialDomains.length>0,brandAvailable=Boolean(context?.brand||brand),nameSource=String(context?.name||query),variantAvailable=Boolean(context?.variant||variant),sizeAvailable=Boolean(context?.size||variant),packagingAvailable=Boolean(context?.packagingFingerprint);
 const gtinHit=gtinAvailable&&norm(cleanTitle).includes(norm(gtin));const manufacturerHit=manufacturerAvailable&&norm(cleanTitle).includes(norm(manufacturer));
 const official=officialAvailable&&officialDomains.some((d:string)=>domain===d||domain.endsWith("."+d));
 const brandMatch=context?.brand?norm(context.brand)===norm(brand):Boolean(brand)&&jac(query,brand)>=.8;
 const productName=Math.round(Math.min(1,jac(nameSource,cleanTitle))*10);
 const variantMatch=context?.variant&&variant?jac(String(context.variant),variant)>=.7:true;
 const formMatch=context?.form?norm(cleanTitle).includes(norm(String(context.form))):true;
 const variantForm=variantAvailable&&variantMatch&&formMatch?7:0;
 const size=sizeAvailable&&(context?.size?norm(cleanTitle).includes(norm(String(context.size))):Boolean(variant))?3:0;
 const packaging=packagingAvailable&&context?.candidatePackagingFingerprint&&context.packagingFingerprint===context.candidatePackagingFingerprint?5:0;
 const sourceAgreement=bad(url,title)?0:5;const retailer=BAD.test(url)?1:0;
 let contradiction=0;if(context?.brand&&brand&&!brandMatch)contradiction+=20;if(context?.category&&category(cleanTitle)!=="Other"&&norm(context.category)!==norm(category(cleanTitle)))contradiction+=5;
 const raw=(gtinHit?35:0)+(manufacturerHit?20:0)+(official?12:0)+(brandMatch?8:0)+productName+variantForm+packaging+size+sourceAgreement+retailer-contradiction;
 const available=(gtinAvailable?35:0)+(manufacturerAvailable?20:0)+(officialAvailable?12:0)+(brandAvailable?8:0)+10+(variantAvailable?7:0)+(packagingAvailable?5:0)+(sizeAvailable?3:0)+5+1;
 let total=Math.max(0,Math.min(100,Math.round((raw/Math.max(1,available))*100)));
 if(toks(query).length<=1 && brand) total=Math.min(total,74);
 return {score:total,signals:{gtin:gtinHit?35:0,manufacturerId:manufacturerHit?20:0,officialPage:official?12:0,brand:brandMatch?8:0,productName,variantForm,packaging,size,sourceAgreement,retailer,contradiction,availableWeight:available}};
}
function decision(s:number){return s>=90?"AUTO_RESOLVE":s>=75?"CONFIRM":s>=50?"WEAK_CONFIRM":"UNRESOLVED";}
class SearchProviderError extends Error {
  code: string;
  provider: string;
  status: number;
  constructor(code: string, message: string, status = 502) {
    super(message);
    this.name = "SearchProviderError";
    this.code = code;
    this.provider = "serper";
    this.status = status;
  }
}
async function serper(key:string,type:string,q:string,num=12){
  if(!key) throw new SearchProviderError("MISSING_API_KEY","Live product discovery is not configured.",503);
  let r: Response;
  try {
    r=await fetch("https://google.serper.dev/"+type,{
      method:"POST",
      headers:{"X-API-KEY":key,"Content-Type":"application/json"},
      body:JSON.stringify({q,gl:"ng",hl:"en",num}),
    });
  } catch {
    throw new SearchProviderError("NETWORK_ERROR","The live product discovery provider could not be reached.",502);
  }
  const text=await r.text();
  let payload:any={};
  try { payload=text?JSON.parse(text):{}; } catch { payload={}; }
  if(!r.ok){
    const providerMessage=typeof payload?.message==="string"?payload.message:"";
    let code="PROVIDER_ERROR";
    if(r.status===401||r.status===403) code="INVALID_API_KEY";
    else if(r.status===429) code="RATE_LIMITED";
    else if(r.status>=500) code="PROVIDER_UNAVAILABLE";
    throw new SearchProviderError(code,
      code==="INVALID_API_KEY"?"The live product discovery provider rejected its configuration.":
      code==="RATE_LIMITED"?"The live product discovery provider is temporarily rate-limited.":
      code==="PROVIDER_UNAVAILABLE"?"The live product discovery provider is temporarily unavailable.":
      providerMessage||"The live product discovery provider returned an error.",
      r.status>=400&&r.status<500?r.status:502);
  }
  return payload;
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 try{
  const body=await req.json();const query=String(body?.query||"").trim();if(query.length<2)return json({products:[]});
  const context=body?.context||{};const base=Deno.env.get("SUPABASE_URL")||"";const sk=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}");const key=sk.default||Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";if(!base||!key)return json({error:"Catalog service is not configured."},503);
  const db=createClient(base,key);const brandContext=String(context?.brand||"");const br=brandContext?await db.from("brands").select("official_domains").eq("normalized_name",norm(brandContext)).maybeSingle():{data:null};const officialDomains=(br.data?.official_domains||[]) as string[];
  const qn=norm(query);const pattern="%"+qn+"%";
  const local=await db.from("products").select("id,brand_name,canonical_name,canonical_key,description,metadata,product_categories(name),product_variants(id,variant_name,form,size_value,size_unit,product_images(image_url,quality_score,is_canonical))").or("canonical_name.ilike."+pattern+",brand_name.ilike."+pattern+",normalized_name.ilike."+pattern+",canonical_key.ilike."+pattern).limit(40);
  if(!local.error&&(local.data||[]).length){
   const products=(local.data||[]).flatMap((p:any)=>{const c=Array.isArray(p.product_categories)?p.product_categories[0]:p.product_categories;const vs=p.product_variants?.length?p.product_variants:[null];return vs.map((v:any)=>{const title=p.brand_name+" "+p.canonical_name;const s=scoreCandidate({query,title,url:String(p.metadata?.official_url||""),brand:String(p.brand_name||""),variant:v?.variant_name||null,context,officialDomains});return {id:String(p.id),variantId:v?.id?String(v.id):null,name:String(p.canonical_name),brand:String(p.brand_name||""),category:String(c?.name||"Other"),variant:v?.variant_name||null,sizeValue:v?.size_value??null,sizeUnit:v?.size_unit??null,canonicalKey:String(p.canonical_key||""),officialUrl:String(p.metadata?.official_url||""),image:String(v?.product_images?.find((x:any)=>x.is_canonical)?.image_url||v?.product_images?.[0]?.image_url||p.metadata?.image_url||""),source:"catalog",description:String(p.description||""),score:s.score,decision:decision(s.score)};});});
   products.sort((a:any,b:any)=>b.score-a.score);return json({products:products.slice(0,20),source:"catalog"});
  }
  const serper=Deno.env.get("SERPER_API_KEY")||"";if(!serper)return json({products:[],error:"External discovery is not configured."},503);
  let o:any,i:any;
  try {
    [o,i]=await Promise.all([serperFn(serper,"search",query,12),serperFn(serper,"images",query,16)]);
  } catch(e) {
    if(e instanceof SearchProviderError){
      return json({
        products:[],
        source:"discovery",
        searchStatus:"provider_error",
        errorCode:e.code,
        error:e.message,
        requestId:crypto.randomUUID(),
      },200);
    }
    return json({
      products:[],
      source:"discovery",
      searchStatus:"provider_error",
      errorCode:"PROVIDER_ERROR",
      error:"Live product search is temporarily unavailable. Please try again.",
      requestId:crypto.randomUUID(),
    },502);
  }
  const rows=Array.isArray(o?.organic)?o.organic:[],imgs=Array.isArray(i?.images)?i.images:[],out:any[]=[],seen=new Set<string>();
  console.log(JSON.stringify({event:"serper_discovery",query,organicCount:rows.length,imageCount:imgs.length,searchKeys:Object.keys(o||{}),imageKeys:Object.keys(i||{})}));
  for(const r of rows){
   const title=String(r?.title||"").trim(),link=String(r?.link||"").trim(),snippet=String(r?.snippet||"").trim();if(!title||!link||bad(link,title))continue;
   const b=brandGuess(title,query);const name=canonical(title,b);const size=variant(title);const k=norm(b+" "+name);const unique=norm(k+" "+(size||""));if(!name||seen.has(unique))continue;seen.add(unique);
   const im=imgs.filter((x:any)=>jac(String(x?.title||""),title)>=.35&&!bad(String(x?.link||""),String(x?.title||""))).sort((a:any,b:any)=>(Number(a?.position)||99)-(Number(b?.position)||99))[0]||imgs.find((x:any)=>{const t=norm(String(x?.title||""));const want=toks(b+" "+name);return !bad(String(x?.link||""),String(x?.title||""))&&want.filter(w=>t.includes(w)).length>=want.length*.6;});
   const variantName=size;const s=scoreCandidate({query,title,url:link,brand:b,variant:variantName,context,officialDomains});
   if(s.score < 50) continue;
   out.push({id:"candidate:"+unique.replace(/[^a-z0-9]+/g,"-").slice(0,90),name,brand:b,category:category(title+" "+snippet),variant:variantName,canonicalKey:k,officialUrl:link,image:String(im?.imageUrl||""),thumbnail:String(im?.thumbnailUrl||""),source:"discovery",description:snippet,score:s.score,decision:decision(s.score),signals:s.signals});
   if(out.length>=12)break;
  }
  await Promise.all(out.map(async (p:any)=>{if(!p.image||!(await loads(p.image)))p.image=p.thumbnail;delete p.thumbnail;}));
  out.sort((a,b)=>b.score-a.score);const requestId=crypto.randomUUID();
  await Promise.all(out.map((p:any)=>Promise.all([
    db.from("product_evidence").insert({request_id:requestId,candidate_key:p.canonicalKey,evidence_type:"search_result",source:"serper",payload:p,confidence:p.score/100}),
    db.from("product_match_events").insert({request_id:candidateRequestId(requestId),candidate_key:p.canonicalKey,score:p.score,decision:p.decision,signals:p.signals})
  ])));
  return json({
    products:out,
    source:"discovery",
    searchStatus:"success",
    requestId,
  });
 }catch(e){
    if(e instanceof SearchProviderError){
      return json({
        products:[],
        source:"discovery",
        searchStatus:"provider_error",
        errorCode:e.code,
        error:e.message,
        requestId:crypto.randomUUID(),
      },200);
    }
    return json({
      products:[],
      source:"error",
      searchStatus:"error",
      errorCode:"SEARCH_FAILED",
      error:"Product search failed. Please try again.",
      requestId:crypto.randomUUID(),
    },500);
  }
});
function candidateRequestId(v:string){return v;}
async function serperFn(key:string,type:string,q:string,num:number){return serper(key,type,q,num);}
