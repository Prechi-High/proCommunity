import { supabase } from "@/services/authClient";
import type { Product, Routine, RoutineStep, ShelfItem } from "@/types/unmask";

export type RoutineFrequency =
  | "daily"
  | "interval"
  | "weekly"
  | "twice_daily"
  | "custom"
  | "anytime";

export type RoutineSection = {
  id: string;
  name: string;
  section_type: "morning" | "afternoon" | "night" | "anytime" | "custom";
  sort_order: number;
  start_time?: string | null;
  end_time?: string | null;
};

export type RoutineProductInput = {
  shelfItemId: string;
  categoryId: string;
  sectionId: string;
  frequencyType: RoutineFrequency;
  intervalDays?: number;
  weekdays?: number[];
  timesOfDay?: string[];
  required?: boolean;
};

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

function dayNumber(startAt: string | null, now = new Date()) {
  if (!startAt) return 1;
  const start = new Date(startAt);
  return Math.max(1, Math.floor((now.getTime() - start.getTime()) / 86400000) + 1);
}

function dueByFrequency(
  rp: any,
  routine: any,
  section: any,
  now: Date,
) {
  const start = new Date(routine.start_at ?? routine.created_at);
  const day = Math.floor((now.getTime() - start.getTime()) / 86400000);
  if (day < 0) return false;
  if (rp.frequency_type === "anytime") return true;
  if (rp.frequency_type === "daily") return true;
  if (rp.frequency_type === "interval") return day % Math.max(1, Number(rp.interval_days ?? 1)) === 0;
  if (rp.frequency_type === "weekly") {
    const weekdays = Array.isArray(rp.weekdays) ? rp.weekdays.map(Number) : [];
    return weekdays.length === 0 || weekdays.includes(now.getDay());
  }
  if (rp.frequency_type === "twice_daily") {
    return section?.section_type === "morning" || section?.section_type === "night";
  }
  if (rp.frequency_type === "custom") {
    const schedule = rp.custom_schedule ?? {};
    if (Array.isArray(schedule.weekdays) && schedule.weekdays.length && !schedule.weekdays.includes(now.getDay())) return false;
    return true;
  }
  return true;
}

function inSection(section: any, now: Date) {
  if (!section || section.section_type === "anytime") return true;
  const hhmm = now.toTimeString().slice(0, 5);
  const start = section.start_time ? String(section.start_time).slice(0, 5) : null;
  const end = section.end_time ? String(section.end_time).slice(0, 5) : null;
  if (!start || !end) {
    if (section.section_type === "morning") return hhmm < "12:00";
    if (section.section_type === "afternoon") return hhmm >= "12:00" && hhmm < "18:00";
    if (section.section_type === "night") return hhmm >= "18:00";
    return true;
  }
  return start <= end ? hhmm >= start && hhmm <= end : hhmm >= start || hhmm <= end;
}

export async function loadRoutineModels(userId: string): Promise<Routine[]> {
  const db = client();
  const { data: routines, error } = await db
    .from("routines")
    .select("*,routine_sections(*),routine_categories(*,product_categories(*)),routine_products(*,routine_product_containers(*,product_containers(*)),shelf_items(*,product_variants(*,products(*))))")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;

  const rows = Array.isArray(routines) ? routines : [];
  const now = new Date();
  for (const r of rows) {
    if (r.status !== "active") continue;
    const sections = (r.routine_sections ?? []).sort((a:any,b:any)=>a.sort_order-b.sort_order);
    const old = await db.from("routine_sessions").select("id,status,session_date").eq("routine_id",r.id).eq("status","pending").lt("session_date",now.toISOString().slice(0,10));
    if (old.data?.length) {
      await db.from("routine_sessions").update({status:"missed"}).in("id",old.data.map((s:any)=>s.id));
      await db.from("routine_session_items").update({state:"missed"}).in("session_id",old.data.map((s:any)=>s.id));
      for (const s of old.data) {
        const due = (r.routine_products ?? []).filter((rp:any)=>["planned","active"].includes(rp.status));
        for (const rp of due) await db.from("routine_usage_events").insert({routine_id:r.id,routine_product_id:rp.id,session_id:s.id,event_type:"missed",occurred_at:now.toISOString(),source:"system"});
      }
    }
    for (const section of sections) {
      const scheduled = new Date(now);
      const [hh,mm] = String(section.start_time ?? (section.section_type==="night"?"18:00":section.section_type==="afternoon"?"12:00":"08:00")).slice(0,5).split(":").map(Number);
      scheduled.setHours(hh||0,mm||0,0,0);
      const {data:existing}=await db.from("routine_sessions").select("id").eq("routine_id",r.id).eq("section_id",section.id).eq("session_date",now.toISOString().slice(0,10)).maybeSingle();
      if (!existing) {
        const {data:session}=await db.from("routine_sessions").insert({routine_id:r.id,section_id:section.id,scheduled_for:scheduled.toISOString(),session_date:now.toISOString().slice(0,10),status:"pending"}).select().single();
        if(session?.id){
          const products=(r.routine_products??[]).filter((rp:any)=>["planned","active"].includes(rp.status) && dueByFrequency(rp,r,section,now));
          if(products.length) await db.from("routine_session_items").insert(products.map((rp:any)=>({session_id:session.id,routine_product_id:rp.id,state:"due"})));
        }
      }
    }
  }
  return rows.map((r: any) => {
    const sections = (r.routine_sections ?? []).sort((a: any,b: any)=>a.sort_order-b.sort_order);
    const products = (r.routine_products ?? []).filter((p:any)=>["planned","active"].includes(p.status)).sort((a:any,b:any)=>a.sort_order-b.sort_order);
    const steps: RoutineStep[] = products.map((rp:any, idx:number) => {
      const product = rp.shelf_items?.product_variants?.products;
      const category = (r.routine_categories ?? []).find((c:any)=>c.id===rp.routine_category_id);
      return {
        id: rp.id,
        order: idx + 1,
        productId: String(product?.id ?? rp.variant_id),
        productName: String(product?.canonical_name ?? "Product"),
        brand: String(product?.brand_name ?? ""),
        image: String(product?.metadata?.image_url ?? ""),
        actionTitle: String(category?.display_name ?? "Step"),
        formatLabel: String(category?.display_name ?? "Product"),
        durationCue: "Apply · 30–60 seconds",
        instruction: `${category?.display_name ?? "Use"} · Apply as part of your routine`,
        completedToday: false,
        frequencyType: rp.frequency_type,
        intervalDays: rp.interval_days ?? undefined,
        weekdays: Array.isArray(rp.weekdays) ? rp.weekdays.map(Number) : undefined,
        sectionType: sections.find((s:any)=>s.id===category?.section_id)?.section_type ?? firstSection?.section_type ?? "anytime",
        startAt: r.start_at ?? undefined,
        remainingPercent: Number((rp.routine_product_containers?.[0]?.product_containers?.remaining_percent ?? 100)),
      };
    });
    const firstSection = sections[0];
    const timeOfDay = firstSection?.section_type === "night" ? "Evening" : firstSection?.section_type === "morning" ? "Morning" : "Reset";
    const status = r.status === "active" ? "active" : r.status === "draft" ? "planned" : "past";
    return {
      id: r.id,
      title: r.name,
      subtitle: String(r.metadata?.subtitle ?? `${steps.length}-product routine`),
      timeOfDay,
      dayCount: dayNumber(r.start_at),
      totalDays: r.planned_end_at ? Math.max(1, dayNumber(r.start_at, new Date(r.planned_end_at))) : undefined,
      coverImage: steps[0]?.image,
      status,
      creatorId: r.user_id,
      creatorName: "",
      participantsCount: 1,
      steps,
    } satisfies Routine;
  });
}

export async function loadShelfV2(userId: string): Promise<ShelfItem[]> {
  const db = client();
  const { data, error } = await db
    .from("shelf_items")
    .select("id,variant_id,category_id,status,verification_status,added_via,added_at,notes,product_containers(id,remaining_percent,status,container_number),product_variants(id,variant_name,form,size_value,size_unit,products(id,brand_name,canonical_name,description,metadata,default_category_id))")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("added_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row:any) => {
    const v=row.product_variants; const p=v?.products;
    const category=String(p?.metadata?.category_name ?? "Skincare");
    const domain = /makeup/i.test(category)?"Makeup":/hair/i.test(category)?"Hair":/body/i.test(category)?"Body care":/fragrance/i.test(category)?"Fragrance":"Skincare";
    return {
      id: String(row.id), productId:String(p?.id ?? ""), productName:String(p?.canonical_name ?? "Product"),
      brand:String(p?.brand_name ?? ""), image:String(p?.metadata?.image_url ?? ""), domain,
      ownershipState:"owned", verifiedShelf:row.verification_status !== "unverified",
      note:String(row.notes ?? ""), usageContext:"", addedAt: row.added_at ? new Date(row.added_at).toLocaleDateString() : "Today",
    } satisfies ShelfItem;
  });
}

export async function createRoutine(input: {
  userId: string;
  name: string;
  domain: string;
  goalType?: "personal"|"circle";
  routineType: "time_based"|"ongoing";
  startAt: string;
  plannedEndAt?: string | null;
  visibility: "private"|"followers"|"circle"|"public";
  timezone: string;
  sections: Array<{name:string; sectionType:RoutineSection["section_type"]; startTime?:string; endTime?:string}>;
  products: RoutineProductInput[];
}) {
  const db=client();
  if (!input.products.length) throw new Error("Add at least one Shelf product.");
  const shelfIds=input.products.map(p=>p.shelfItemId);
  const {data:shelf,error:shelfError}=await db.from("shelf_items").select("id,variant_id,category_id").eq("user_id",input.userId).eq("status","active").in("id",shelfIds);
  if (shelfError) throw shelfError;
  if ((shelf??[]).length!==shelfIds.length) throw new Error("One or more selected products are not on your Shelf.");

  const {data:r,error}=await db.from("routines").insert({
    user_id:input.userId,name:input.name.trim(),domain:input.domain,goal_type:input.goalType??"personal",
    routine_type:input.routineType,status:"active",start_at:input.startAt,planned_end_at:input.plannedEndAt??null,
    visibility:input.visibility,timezone:input.timezone,metadata:{}
  }).select().single();
  if(error) throw error;

  const {data:sections,error:se}=await db.from("routine_sections").insert(
    input.sections.map((s,i)=>({routine_id:r.id,name:s.name,section_type:s.sectionType,sort_order:i,start_time:s.startTime??null,end_time:s.endTime??null}))
  ).select();
  if(se) throw se;

  const categoryIds=[...new Set(input.products.map(p=>p.categoryId))];
  const {data:cats,error:ce}=await db.from("product_categories").select("id,name").in("id",categoryIds);
  if(ce) throw ce;
  const sectionByName=new Map((sections??[]).map((s:any)=>[s.name,s]));
  const firstSection=(sections??[])[0];
  const catRows=categoryIds.map((id,i)=>({routine_id:r.id,category_id:id,display_name:(cats??[]).find((c:any)=>c.id===id)?.name??"Other",sort_order:i,section_id:firstSection?.id??null}));
  const {data:rc,error:re}=await db.from("routine_categories").insert(catRows).select();
  if(re) throw re;
  const categoryById=new Map((rc??[]).map((c:any)=>[c.category_id,c]));
  const rows=input.products.map((p,i)=>{
    const shelfRow=(shelf??[]).find((x:any)=>x.id===p.shelfItemId);
    const section=firstSection;
    return {
      routine_id:r.id,routine_category_id:categoryById.get(p.categoryId)?.id,shelf_item_id:p.shelfItemId,variant_id:shelfRow.variant_id,
      status:"active",frequency_type:p.frequencyType,interval_days:p.intervalDays??null,weekdays:p.weekdays??null,
      times_of_day:p.timesOfDay??null,custom_schedule:null,required:p.required??true,sort_order:i
    };
  });
  const {data:rp,error:rpe}=await db.from("routine_products").insert(rows).select();
  if(rpe) throw rpe;

  for(const product of rp??[]){
    const shelfRow=(shelf??[]).find((x:any)=>x.id===product.shelf_item_id);
    const {data:container}=await db.from("product_containers").select("*").eq("shelf_item_id",product.shelf_item_id).eq("status","active").order("container_number",{ascending:false}).limit(1).maybeSingle();
    let containerId=container?.id;
    if(!containerId){
      const {data:c}=await db.from("product_containers").insert({shelf_item_id:product.shelf_item_id,user_id:input.userId,container_number:1,status:"active",remaining_percent:100,source:"initial"}).select().single();
      containerId=c?.id;
    }
    if(containerId) await db.from("routine_product_containers").insert({routine_product_id:product.id,container_id:containerId,start_percent:container?.remaining_percent??100});
    await db.from("routine_product_events").insert({routine_product_id:product.id,event_type:"introduced",occurred_at:new Date().toISOString(),container_id:containerId});
  }

  await db.from("routine_timeline_events").insert({routine_id:r.id,event_type:"started",routine_day:1,title:"Day 1 started",description:"Routine started",event_at:new Date().toISOString()});
  await db.from("routine_milestones").insert([1,3,7,14,21,30,45,60,90,120,180,365].map(n=>({routine_id:r.id,milestone_type:"day",threshold_value:n,title:`Day ${n}`})));
  await db.from("routine_notifications").insert(["routine_reminder","missed_session","low_product","milestone","circle"].map(type=>({user_id:input.userId,routine_id:r.id,notification_type:type,enabled:true}))).then(()=>{});
  return r.id as string;
}

export async function trackRoutineProduct(args:{userId:string;routineId:string;routineProductId:string;action:"used"|"skipped"|"adjust";sessionId?:string;percent?:number}) {
  const db=client();
  const now=new Date().toISOString();
  const {data:rp,error:rpe}=await db.from("routine_products").select("*,routines!inner(user_id)").eq("id",args.routineProductId).eq("routine_id",args.routineId).eq("routines.user_id",args.userId).maybeSingle();
  if(rpe) throw rpe; if(!rp) throw new Error("Routine product not found.");
  let sessionId=args.sessionId;
  if(!sessionId){
    const {data:s}=await db.from("routine_sessions").insert({routine_id:args.routineId,scheduled_for:now,session_date:now.slice(0,10),status:"in_progress"}).select().single();
    sessionId=s?.id;
  }
  const state=args.action==="used"?"completed":args.action==="skipped"?"skipped":"due";
  await db.from("routine_session_items").upsert({session_id:sessionId,routine_product_id:args.routineProductId,state,used_at:args.action==="used"?now:null},{onConflict:"session_id,routine_product_id"});
  if(args.action!=="adjust") await db.from("routine_usage_events").insert({routine_id:args.routineId,routine_product_id:args.routineProductId,session_id:sessionId,event_type:args.action,occurred_at:now,source:"user"});
  if(args.action==="adjust" && typeof args.percent==="number"){
    const {data:container}=await db.from("routine_product_containers").select("container_id,start_percent,end_percent").eq("routine_product_id",args.routineProductId).is("ended_at",null).order("created_at",{ascending:false}).limit(1).maybeSingle();
    const before=container?.end_percent ?? container?.start_percent ?? 100;
    await db.from("routine_quantity_events").insert({routine_product_id:args.routineProductId,container_id:container?.container_id??null,percent_before:before,percent_after:args.percent,reason:"manual_correction",occurred_at:now});
    if(container?.container_id) await db.from("product_containers").update({remaining_percent:args.percent,updated_at:now,status:args.percent===0?"finished":"active",finished_at:args.percent===0?now:null}).eq("id",container.container_id);
  }
  await db.from("routine_timeline_events").insert({routine_id:args.routineId,event_type:args.action,title:args.action==="used"?"Product used":args.action==="skipped"?"Product skipped":"Quantity adjusted",description:"Routine tracking event",event_at:now});
  if(args.action==="used"){
    const {data:routine}=await db.from("routines").select("start_at").eq("id",args.routineId).maybeSingle();
    const start=routine?.start_at?new Date(routine.start_at):new Date(now);
    const day=Math.max(1,Math.floor((new Date(now).getTime()-start.getTime())/86400000)+1);
    const {data:milestones}=await db.from("routine_milestones").select("id,threshold_value").eq("routine_id",args.routineId).eq("milestone_type","day").lte("threshold_value",day).eq("status","pending");
    if(milestones?.length){
      await db.from("routine_milestones").update({status:"achieved",achieved_at:now}).in("id",milestones.map((m:any)=>m.id));
      await db.from("routine_timeline_events").insert(milestones.map((m:any)=>({routine_id:args.routineId,event_type:"milestone",routine_day:m.threshold_value,title:"Milestone reached",description:"Day "+m.threshold_value+" completed",event_at:now})));
    }
  }
  return {sessionId};
}

export async function adjustRoutineQuantity(args:{userId:string;routineId:string;routineProductId:string;percent:number}) {
  const db=client(); const percent=Math.max(0,Math.min(100,args.percent));
  const {data:rp,error}=await db.from("routine_products").select("id,routines!inner(user_id)").eq("id",args.routineProductId).eq("routine_id",args.routineId).eq("routines.user_id",args.userId).maybeSingle();
  if(error) throw error; if(!rp) throw new Error("Routine product not found.");
  const {data:link}=await db.from("routine_product_containers").select("container_id").eq("routine_product_id",args.routineProductId).is("ended_at",null).order("created_at",{ascending:false}).limit(1).maybeSingle();
  let before=100;
  if(link?.container_id){const {data:container}=await db.from("product_containers").select("remaining_percent").eq("id",link.container_id).single(); before=Number(container?.remaining_percent??100);
    await db.from("product_containers").update({remaining_percent:percent,status:percent===0?"finished":"active",finished_at:percent===0?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq("id",link.container_id);
  }
  await db.from("routine_quantity_events").insert({routine_product_id:args.routineProductId,container_id:link?.container_id??null,percent_before:before,percent_after:percent,reason:"manual_correction",occurred_at:new Date().toISOString()});
}

export async function addRoutineProgressPhoto(userId:string,routineId:string,file:File,sessionId?:string,note?:string){
  const db=client(); const path=`${userId}/${routineId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"-")}`;
  const {error:up}=await db.storage.from("routine-progress").upload(path,file,{upsert:false,contentType:file.type||"image/jpeg"});
  if(up) throw up;
  const {data,error}=await db.from("routine_progress_photos").insert({routine_id:routineId,user_id:userId,session_id:sessionId??null,storage_path:path,routine_day:dayNumber(new Date().toISOString()),note:note??null}).select().single();
  if(error) throw error; return data;
}


export async function listRoutineCategories(): Promise<Array<{id:string;name:string;description:string}>> {
  const db=client();
  const {data,error}=await db.from("product_categories").select("id,name,description").eq("active",true).order("sort_order");
  if(error) throw error;
  return (data??[]) as Array<{id:string;name:string;description:string}>;
}
