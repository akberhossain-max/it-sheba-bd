// IT Sheba BD Dashboard — mock/local mode (localStorage). Supabase mode: see supabase-schema-v2.sql + SETUP-BN.md
// Order-only system: no API/auto-download, no sensitive data-access services.
const SEED_SERVICES=[
 // category, name, price (0=free, admin can edit every rate)
 ["কার্ড ও পরিচয়","সার্ভার কপি অর্ডার",100],["কার্ড ও পরিচয়","সাইন কপি অর্ডার",100],
 ["কার্ড ও পরিচয়","আইডি কার্ড ডিজাইন",100],["কার্ড ও পরিচয়","বায়োমেট্রিক সার্ভিস অর্ডার",100],
 ["কার্ড ও পরিচয়","রেজিস্ট্রেশন তৈরি সহায়তা",10],["কার্ড ও পরিচয়","এনআইডি কার্ড ডিজাইন সহায়তা",100],
 ["কার্ড ও পরিচয়","স্মার্ট কার্ড ডিজাইন সহায়তা",20],
 ["সার্টিফিকেট","ট্রেড লাইসেন্স আবেদন সহায়তা",70],["সার্টিফিকেট","নাগরিক সনদ আবেদন সহায়তা",30],
 ["সার্টিফিকেট","ওয়ারিশ সনদ আবেদন সহায়তা",30],["সার্টিফিকেট","পারিবারিক সনদ আবেদন সহায়তা",50],
 ["সার্টিফিকেট","প্রত্যয়ন পত্র তৈরি",50],["সার্টিফিকেট","কম্পিউটার সার্টিফিকেট ডিজাইন",50],
 ["সার্টিফিকেট","SSC সার্টিফিকেট আবেদন সহায়তা",60],["সার্টিফিকেট","ভ্যাকসিন সার্টিফিকেট সহায়তা",30],
 ["ডকুমেন্ট","TIN আবেদন সহায়তা",150],["ডকুমেন্ট","CV / Resume তৈরি",40],
 ["ডকুমেন্ট","স্বাক্ষর (Signature) মেকার",50],["ডকুমেন্ট","বয়স যাচাই (Age Check)",0],
 ["ডকুমেন্ট","দরখাস্ত / আবেদনপত্র তৈরি",50],["ডকুমেন্ট","Bijoy ↔ Unicode রূপান্তর",50],
 ["ডকুমেন্ট","পাসপোর্ট সাইজ ছবি তৈরি",50],
].map((s,i)=>({id:"svc"+(i+1),category:s[0],name:s[1],price:s[2],active:true,desc:"তথ্য দিয়ে অর্ডার করুন — ম্যানুয়ালি কাজ করে ডেলিভারি দেওয়া হবে।"}));
const DB={
 get(k,d){try{return JSON.parse(localStorage.getItem("itsheba_"+k))??d}catch(e){return d}},
 set(k,v){localStorage.setItem("itsheba_"+k,JSON.stringify(v))},
 services(){let s=this.get("services",null);if(!s){s=SEED_SERVICES;this.set("services",s)}return s},
 users(){return this.get("users",[])}, orders(){return this.get("orders",[])},
 recharges(){return this.get("recharges",[])}, session(){return this.get("session",null)},
 saveUsers(u){this.set("users",u)},saveOrders(o){this.set("orders",o)},
 saveRecharges(r){this.set("recharges",r)},
 saveServices(s){this.set("services",s);this.set("services_edited",true)},
 me(){const s=this.session();return s?this.users().find(u=>u.mobile===s):null},
 updateMe(fn){let us=this.users(),u=us.find(x=>x.mobile===this.session());if(u){fn(u);this.saveUsers(us)}return u}
};
const fmt=n=>"৳"+Number(n||0).toLocaleString("bn-BD");
const now=()=>new Date().toLocaleString("bn-BD");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

// Load live service rates from Supabase (anon read-only). Falls back to SEED_SERVICES
// offline/on error. Local admin-panel edits (services_edited) are not overwritten.
async function loadServicesFromSupabase(){
  const cfg=window.IT_SHEBA_CONFIG||{};
  if(!cfg.supabaseUrl||!cfg.supabaseAnonKey)return null;
  try{
    const r=await fetch(cfg.supabaseUrl+"/rest/v1/services?select=*&active=eq.true",{
      headers:{apikey:cfg.supabaseAnonKey,Authorization:"Bearer "+cfg.supabaseAnonKey}});
    if(!r.ok)throw new Error("Supabase "+r.status);
    const rows=await r.json();
    if(!Array.isArray(rows)||!rows.length)throw new Error("No services");
    const mapped=rows.map(s=>({id:s.id,category:s.category,name:s.name,price:Number(s.price||0),
      active:s.active!==false,
      desc:s.descr||"তথ্য দিয়ে অর্ডার করুন — ম্যানুয়ালি কাজ করে ডেলিভারি দেওয়া হবে।"}))
      .sort((a,b)=>(parseInt(String(a.id).replace(/\D/g,""))||0)-(parseInt(String(b.id).replace(/\D/g,""))||0));
    window.__IT_SHEBA_SERVICES_SOURCE="supabase";
    window.__IT_SHEBA_SERVICES_COUNT=mapped.length;
    if(!DB.get("services_edited",false))DB.set("services",mapped);
    window.dispatchEvent(new CustomEvent("itsheba-services-loaded",{detail:{count:mapped.length,source:"supabase"}}));
    return mapped;
  }catch(e){
    window.__IT_SHEBA_SERVICES_SOURCE="seed-fallback";
    console.warn("Supabase services load failed, using seed:",e);
    return null;
  }
}
window.loadServicesFromSupabase=loadServicesFromSupabase;
if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",loadServicesFromSupabase);

// Supabase RPC account layer (mobile+password). Returns null when RPC not installed
// yet (SQL not run) so UI can fall back to local mode instead of dead-ending.
async function sbRpc(fn,args){
  const cfg=window.IT_SHEBA_CONFIG||{};
  if(!cfg.supabaseUrl||!cfg.supabaseAnonKey)return null;
  try{
    const r=await fetch(cfg.supabaseUrl+"/rest/v1/rpc/"+fn,{method:"POST",
      headers:{apikey:cfg.supabaseAnonKey,Authorization:"Bearer "+cfg.supabaseAnonKey,"Content-Type":"application/json"},
      body:JSON.stringify(args)});
    if(!r.ok){let t=await r.text().catch(()=>"");console.warn("RPC HTTP",fn,r.status,t);
      return {ok:false,msg:"সার্ভার ত্রুটি ("+r.status+") — কাজটি হয়নি। আবার চেষ্টা করুন।"}}
    return await r.json();
  }catch(e){console.warn("RPC failed",fn,e);return null}
}
window.sbRpc=sbRpc;
function syncAccount(res,pass){
  if(!res||!res.user)return;
  let us=DB.users().filter(u=>u.mobile!==res.user.mobile);
  us.push({name:res.user.name,mobile:res.user.mobile,pass:pass,balance:Number(res.user.balance||0),created:res.user.created||now()});
  DB.saveUsers(us);DB.set("session",res.user.mobile);
  if(Array.isArray(res.orders))DB.saveOrders(res.orders.map(o=>({...o,mobile:res.user.mobile,time:o.time?new Date(o.time).toLocaleString("bn-BD"):now()})));
  if(Array.isArray(res.recharges))DB.saveRecharges(res.recharges.map(r=>({...r,mobile:res.user.mobile,time:r.time?new Date(r.time).toLocaleString("bn-BD"):now()})));
}
window.syncAccount=syncAccount;

// --- Delivery file upload/download (admin -> user) ---
// Preferred: Supabase Storage public bucket "deliveries" (run supabase-storage-deliveries.sql once).
// Fallback until bucket exists: small file (<=4MB) stored as data-URL in orders.delivery
// packed as "file:<filename>|data:..." so it works live immediately.
const DELIVERY_MAX_MB=10, DELIVERY_FALLBACK_MAX_MB=4;
function packDelivery(name,value){return "file:"+encodeURIComponent(name)+"|"+value}
function unpackDelivery(d){d=String(d||"");
  if(d.startsWith("file:")){let i=d.indexOf("|");if(i>5)return{name:decodeURIComponent(d.slice(5,i)),value:d.slice(i+1)}}
  return{name:"delivery-file",value:d}}
window.unpackDelivery=unpackDelivery;
async function uploadDeliveryFile(file,orderId){
  const cfg=window.IT_SHEBA_CONFIG||{};
  if(!file)return{ok:false,msg:"ফাইল বেছে নিন"};
  if(file.size>DELIVERY_MAX_MB*1024*1024)return{ok:false,msg:"ফাইল "+DELIVERY_MAX_MB+"MB-এর বেশি — ছোট করে পাঠান"};
  const safe=file.name.replace(/[^\w.\-]+/g,"_");
  const path=encodeURIComponent(orderId||"order")+"/"+Date.now()+"-"+safe;
  try{
    const r=await fetch(cfg.supabaseUrl+"/storage/v1/object/deliveries/"+path,
      {method:"POST",headers:{apikey:cfg.supabaseAnonKey,Authorization:"Bearer "+cfg.supabaseAnonKey,
       "Content-Type":file.type||({pdf:"application/pdf",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png"}[(file.name.split(".").pop()||"").toLowerCase()]||"application/octet-stream"),"x-upsert":"true"},body:file});
    if(r.ok)return{ok:true,via:"storage",delivery:packDelivery(file.name,
      cfg.supabaseUrl+"/storage/v1/object/public/deliveries/"+path)};
    console.warn("Storage upload failed",r.status,await r.text().catch(()=>""));
  }catch(e){console.warn("Storage upload error",e)}
  // Fallback: base64 in DB (works before bucket SQL is run)
  if(file.size>DELIVERY_FALLBACK_MAX_MB*1024*1024)
    return{ok:false,msg:"Storage bucket এখনো তৈরি হয়নি, আর ফাইল "+DELIVERY_FALLBACK_MAX_MB+"MB-এর বেশি — SQL চালানোর পর বড় ফাইল যাবে। এখন ছোট ফাইল পাঠান।"};
  const dataUrl=await new Promise((res,rej)=>{let fr=new FileReader();
    fr.onload=()=>res(fr.result);fr.onerror=rej;fr.readAsDataURL(file)});
  return{ok:true,via:"db",delivery:packDelivery(file.name,dataUrl)};
}
window.uploadDeliveryFile=uploadDeliveryFile;
// User download: handles packed data-URL and plain/public URL
function downloadDelivery(d){
  const u=unpackDelivery(d);if(!u.value)return;
  if(u.value.startsWith("data:")){
    const a=document.createElement("a");a.href=u.value;a.download=u.name;
    document.body.appendChild(a);a.click();a.remove();
  }else{
    const a=document.createElement("a");a.href=u.value;a.target="_blank";a.rel="noopener";
    if(u.name!=="delivery-file")a.download=u.name;
    document.body.appendChild(a);a.click();a.remove();
  }
}
window.downloadDelivery=downloadDelivery;
