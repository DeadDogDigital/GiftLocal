const SUPABASE_URL="https://atewdukqcmsamcdcdrvx.supabase.co";
const SUPABASE_KEY="sb_publishable_1IouD0L-dhVbFlDtSYSXow_Q3OvIJor";
const sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
function msg(t){const el=$("#authMsg");el.textContent=t;el.classList.remove("hidden");}
function status(t){let el=$("#adminMsg");if(!el){el=document.createElement("div");el.id="adminMsg";el.className="notice";$("#app").prepend(el);}el.textContent=t;el.classList.remove("hidden");}
async function loadRedemptionDashboard(){
 const totalEl=$("#totalRedeemed"), offersEl=$("#offersRedeemed");
 if(!totalEl||!offersEl)return;
 totalEl.textContent="Loading…";offersEl.textContent="Loading…";
 const {data,error}=await sb.from("redemptions")
  .select("id,redeemed_at,status,redemption_code,offers(title,businesses(name)),booklets(family_surname)")
  .eq("status","redeemed")
  .order("redeemed_at",{ascending:false})
  .limit(1000);
 if(error){
  totalEl.textContent="Unavailable";offersEl.textContent="Unavailable";
  $("#redemptionOfferSummary").innerHTML='<p class="danger">Could not load redemptions: '+esc(error.message)+'</p>';
  $("#redemptionHistory").innerHTML="";
  return;
 }
 const rows=data||[];
 const byOffer=new Map();
 rows.forEach(r=>{
  const title=r.offers?.title||"Offer unavailable";
  const business=r.offers?.businesses?.name||"Business unavailable";
  const key=title+"||"+business;
  const item=byOffer.get(key)||{title,business,count:0};
  item.count++;byOffer.set(key,item);
 });
 totalEl.textContent=String(rows.length);
 offersEl.textContent=String(byOffer.size);
 $("#redemptionOfferSummary").innerHTML=byOffer.size
  ?Array.from(byOffer.values()).map(o=>'<div class="row"><div><strong>'+esc(o.title)+'</strong><div class="muted">'+esc(o.business)+'</div></div><strong>'+o.count+' redeemed</strong></div>').join("")
  :'<p class="muted">No offers have been redeemed yet.</p>';
 $("#redemptionHistory").innerHTML=rows.length
  ?'<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;text-align:left"><thead><tr><th style="padding:10px 6px">Offer</th><th style="padding:10px 6px">Business</th><th style="padding:10px 6px">Family</th><th style="padding:10px 6px">Redeemed</th></tr></thead><tbody>'+rows.map(r=>'<tr><td style="padding:10px 6px;border-top:1px solid var(--line)">'+esc(r.offers?.title||"Offer unavailable")+'</td><td style="padding:10px 6px;border-top:1px solid var(--line)">'+esc(r.offers?.businesses?.name||"")+'</td><td style="padding:10px 6px;border-top:1px solid var(--line)">'+esc(r.booklets?.family_surname||"Family")+'</td><td style="padding:10px 6px;border-top:1px solid var(--line)">'+esc(r.redeemed_at?new Date(r.redeemed_at).toLocaleString("en-GB"):"Date unavailable")+'</td></tr>').join("")+'</tbody></table></div>'
  :'<p class="muted">No individual redemptions recorded yet.</p>';
}
async function loadOfferClickStats(){
 const countEl=$("#queensHallClickCount");
 if(!countEl)return;
 countEl.textContent="Loading…";
 const {count,error}=await sb.from("offer_clicks").select("id",{count:"exact",head:true}).eq("offer_id","5ab2b60f-eb66-4677-bd56-cea01e6f81b4");
 if(error){countEl.textContent="Unavailable";$("#offerClickUpdated").textContent="Could not load click figures: "+error.message;return;}
 countEl.textContent=String(count??0);
 $("#offerClickUpdated").textContent="Total clicks recorded since tracking was enabled.";
}
async function load(){
 const {data:{user}}=await sb.auth.getUser();
 if(!user){$("#auth").classList.remove("hidden");$("#app").classList.add("hidden");return;}
 $("#auth").classList.add("hidden");$("#app").classList.remove("hidden");$("#userEmail").textContent=user.email||"Signed in";
 await Promise.all([campaigns(),businesses(),offers(),booklets(),loadOfferClickStats(),loadRedemptionDashboard()]);
}

let bookletOffset=0;
const bookletPageSize=5;
let bookletSearchTerm="";
let bookletHasMore=false;
async function booklets(reset=true){
 const el=$("#bookletsList"), count=$("#bookletCount"), more=$("#loadMoreBooklets");
 if(reset)bookletOffset=0;
 el.innerHTML=reset?'<p class="muted">Loading booklets…</p>':el.innerHTML;
 const search=$("#bookletSearch")?.value.trim()||"";
 bookletSearchTerm=search;
 let query=sb.from("booklets").select("id,access_token,status,created_at,expires_at,family_surname,source_booking_ref,campaigns(name)").order("created_at",{ascending:false}).range(bookletOffset,bookletOffset+bookletPageSize-1);
 if(search)query=query.ilike("family_surname","%"+search.replace(/[%_]/g,"\\$&")+"%");
 const {data,error}=await query;
 if(error){if(reset)el.innerHTML="";count.innerHTML='<span class="danger">Could not load booklets: '+esc(error.message)+'</span>';more.classList.add("hidden");return;}
 const rows=data||[];
 bookletHasMore=rows.length===bookletPageSize;
 if(reset)el.innerHTML="";
 const markup=rows.map(b=>{
  const link=location.origin+"/treats/"+encodeURIComponent(b.access_token);
  const label=b.family_surname?esc(b.family_surname)+" family":"Family booklet";
  const date=b.created_at?new Date(b.created_at).toLocaleDateString("en-GB"):"Date unknown";
  const expiry=b.expires_at?"Expires "+new Date(b.expires_at).toLocaleDateString("en-GB"):"No expiry";
  return '<div class="booklet-row"><div class="meta"><strong>'+label+'</strong><div class="muted">Created '+esc(date)+' · '+esc(b.status||"active")+' · '+esc(expiry)+'</div></div><div class="actions"><button type="button" class="secondary" data-manage-booklet="'+esc(b.id)+'">Manage</button><button type="button" class="secondary" data-copy-booklet="'+esc(b.id)+'">Copy link</button><a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">Open ↗</a></div></div>';
 }).join("");
 el.insertAdjacentHTML("beforeend",markup);
 const shown=bookletOffset+rows.length;
 count.textContent=(search?'Search results':'Latest booklets')+' · showing '+shown+(bookletHasMore?' or more':' total on this view');
 more.classList.toggle("hidden",!bookletHasMore);
 more.textContent="Load more booklets";
 el.querySelectorAll("[data-copy-booklet]").forEach(button=>button.onclick=async()=>{
  const id=button.dataset.copyBooklet;
  const {data:b,error:fetchError}=await sb.from("booklets").select("access_token").eq("id",id).single();
  if(fetchError||!b){status("Could not retrieve booklet link.");return;}
  const link=location.origin+"/treats/"+encodeURIComponent(b.access_token);
  try{await navigator.clipboard.writeText(link);}
  catch{const field=document.createElement("textarea");field.value=link;document.body.appendChild(field);field.select();document.execCommand("copy");field.remove();}
  button.textContent="Copied";setTimeout(()=>button.textContent="Copy link",1800);
 });
 el.querySelectorAll("[data-manage-booklet]").forEach(button=>button.onclick=()=>showBookletDetails(button.dataset.manageBooklet));
 bookletOffset+=rows.length;
}
let selectedBookletId=null;
async function showBookletDetails(id){
 const panel=$("#bookletDetails"), content=$("#bookletDetailsContent");
 panel.classList.remove("hidden");
 content.innerHTML='<p class="muted">Loading booklet details…</p>';
 selectedBookletId=id;
 panel.scrollIntoView({behavior:"smooth",block:"start"});
 const {data:b,error}=await sb.from("booklets").select("id,family_surname,source_booking_ref,status,created_at,expires_at,access_token").eq("id",id).single();
 if(error||!b){content.innerHTML='<p class="danger">Could not load this booklet.</p>';return;}
 const isDemo=b.family_surname==="DEMO FAMILY"&&b.source_booking_ref==="DEMO";
 const link=location.origin+"/treats/"+encodeURIComponent(b.access_token);
 content.innerHTML='<div class="row"><div><strong>'+esc(b.family_surname?b.family_surname+" family":"Family booklet")+'</strong><div class="muted">Booking reference: '+esc(b.source_booking_ref||"Not set")+' · Status: '+esc(b.status||"active")+'</div><div class="muted">Created '+esc(b.created_at?new Date(b.created_at).toLocaleString("en-GB"):"Unknown")+' · '+esc(b.expires_at?"Expires "+new Date(b.expires_at).toLocaleDateString("en-GB"):"No expiry")+'</div></div><a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">Open family booklet ↗</a></div>'+(isDemo?'<div class="notice"><strong>Demo controls</strong><p class="muted">This is the designated demo booklet. Resetting it will make its pending and redeemed treats available to demonstrate again. No other booklet will be changed.</p><button type="button" id="resetDemoBooklet">Reset demo booklet</button></div>':'<p class="muted">No demo controls are available for this family booklet.</p>');
 if(isDemo)$("#resetDemoBooklet").onclick=async()=>{
  if(!confirm("Reset the DEMO FAMILY booklet? All pending and redeemed treats in this demo booklet will be returned to unused. No real family booklet will be changed."))return;
  const button=$("#resetDemoBooklet");button.disabled=true;button.textContent="Resetting…";
  const {data,error:resetError}=await sb.rpc("reset_demo_booklet",{p_booklet_id:id});
  if(resetError){button.disabled=false;button.textContent="Reset demo booklet";status("Could not reset demo booklet: "+resetError.message);return;}
  status("Demo booklet reset. "+(data?.reset_records||0)+" test redemption(s) returned to unused.");
  await showBookletDetails(id);
 };
}
async function campaigns(){
 const {data,error}=await sb.from("campaigns").select("*").order("created_at");
 if(error)return status("Could not load campaigns: "+error.message);
 $("#campaigns").innerHTML=(data||[]).map(c=>'<div class="row"><div><strong>'+esc(c.name)+'</strong><div class="muted">'+esc(c.slug)+' · '+esc(c.status)+'</div></div><div>'+new Date(c.starts_at).toLocaleDateString("en-GB")+' – '+new Date(c.ends_at).toLocaleDateString("en-GB")+'</div></div>').join("")||'<p class="muted">No campaigns.</p>';
 $("#oCampaign").innerHTML=(data||[]).map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join("");
}
async function businesses(){
 const {data,error}=await sb.from("businesses").select("*").order("name");
 if(error)return status("Could not load businesses: "+error.message);
 $("#businesses").innerHTML=(data||[]).map(b=>'<div class="row"><div><strong>'+esc(b.name)+'</strong><div class="muted">'+esc(b.category||"")+' · '+esc(b.onboarding_status||"prospect")+' · '+(b.active?"Active":"Paused")+'</div><div class="muted">'+esc(b.contact_email||"")+'</div></div><div><button class="secondary" onclick="editBusiness(\''+b.id+'\')">Edit</button> <button class="secondary" onclick="toggleBusiness(\''+b.id+'\','+(b.active?"false":"true")+')">'+(b.active?"Pause":"Activate")+'</button></div></div>').join("")||'<p class="muted">No businesses.</p>';
 $("#oBusiness").innerHTML=(data||[]).map(b=>'<option value="'+b.id+'">'+esc(b.name)+(b.active?"":" (paused)")+'</option>').join("");
}
async function offers(){
 const {data,error}=await sb.from("offers").select("*,businesses(name),campaigns(name)").order("created_at",{ascending:false});
 if(error)return status("Could not load offers: "+error.message);
 $("#offers").innerHTML=(data||[]).map(o=>'<div class="row"><div><strong>'+esc(o.title)+'</strong><div class="muted">'+esc(o.businesses?.name||"")+' · '+esc(o.campaigns?.name||"")+'</div><div class="muted">'+(o.active?"Active":"Paused")+'</div></div><div class="offer-actions"><button class="secondary" onclick="editOffer(\''+o.id+'\')">Edit details</button><button class="secondary" onclick="designOffer(\''+o.id+'\')">Design</button><button class="secondary" onclick="toggleOffer(\''+o.id+'\','+(o.active?"false":"true")+')">'+(o.active?"Pause":"Activate")+'</button></div></div>').join("")||'<p class="muted">No offers.</p>';
}
window.editBusiness=async id=>{
 const {data:b,error}=await sb.from("businesses").select("*").eq("id",id).single();if(error)return status("Could not open business: "+error.message);
 const name=prompt("Business name:",b.name);if(name===null)return;if(!name.trim())return status("Business name cannot be blank.");
 const category=prompt("Category:",b.category||"");if(category===null)return;
 const contact_name=prompt("Contact name:",b.contact_name||"");if(contact_name===null)return;
 const contact_email=prompt("Contact email:",b.contact_email||"");if(contact_email===null)return;
 const contact_phone=prompt("Contact phone:",b.contact_phone||"");if(contact_phone===null)return;
 const address=prompt("Address:",b.address||"");if(address===null)return;
 const website_url=prompt("Website URL:",b.website_url||"");if(website_url===null)return;
 const onboarding_status=prompt("Status (prospect, contacted, offer_pending, ready, live, paused):",b.onboarding_status||"prospect");if(onboarding_status===null)return;
 if(!["prospect","contacted","offer_pending","ready","live","paused"].includes(onboarding_status.trim()))return status("Invalid status. No changes saved.");
 const slug=name.trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const {error:saveError}=await sb.from("businesses").update({name:name.trim(),slug,category,contact_name,contact_email,contact_phone,address,website_url,onboarding_status:onboarding_status.trim()}).eq("id",id);
 if(saveError)return status("Business update failed: "+saveError.message);status("Business updated.");await businesses();
};
window.toggleBusiness=async(id,active)=>{
 if(!confirm("Are you sure you want to "+(active?"activate":"pause")+" this business?"))return;
 const {error}=await sb.from("businesses").update({active}).eq("id",id);if(error)return status("Business status change failed: "+error.message);
 status("Business "+(active?"activated":"paused")+".");await businesses();
};
window.editOffer=async id=>{
 const {data:o,error}=await sb.from("offers").select("*").eq("id",id).single();if(error)return status("Could not open offer: "+error.message);
 const title=prompt("Offer title:",o.title);if(title===null)return;if(!title.trim())return status("Offer title cannot be blank.");
 const description=prompt("Offer description:",o.description||"");if(description===null)return;
 const terms=prompt("Offer terms:",o.terms||"");if(terms===null)return;
 const valid_from=prompt("Valid from (YYYY-MM-DD; leave blank to keep unchanged):",o.valid_from||"");if(valid_from===null)return;
 const valid_until=prompt("Valid until (YYYY-MM-DD; leave blank to keep unchanged):",o.valid_until||"");if(valid_until===null)return;
 const updates={title:title.trim(),description,terms};
 if(valid_from.trim())updates.valid_from=valid_from.trim();if(valid_until.trim())updates.valid_until=valid_until.trim();
 const {error:saveError}=await sb.from("offers").update(updates).eq("id",id);if(saveError)return status("Offer update failed: "+saveError.message);
 status("Offer updated.");await offers();
};

let selectedDesignOffer=null;
let selectedDesignImage=null;
let pendingDesignUpload=null;
const OFFER_IMAGE_PRESETS=[{"id":"classic","label":"Christmas classic","url":"https://images.unsplash.com/photo-1512389142860-9c449e58a543?auto=format&fit=crop&w=900&q=82"},{"id":"coffee","label":"Coffee shop","url":"https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=82"},{"id":"bakery","label":"Bakery and treats","url":"https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=82"},{"id":"gifts","label":"Gifts and retail","url":"https://images.unsplash.com/photo-1513883049090-d0b7439799bf?auto=format&fit=crop&w=900&q=82"},{"id":"beauty","label":"Beauty and wellbeing","url":"https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=900&q=82"},{"id":"theatre","label":"Theatre and pantomime","url":"https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=900&q=82"}];
function updateOfferDesignPreview(){
 if(!selectedDesignOffer)return;
 const theme=$("#editDesignTheme").value;
 const label=$("#editDesignLabel").value.trim();
 const headline=$("#editDesignHeadline").value.trim()||"A special treat awaits";
 const image=selectedDesignImage;
 const business=selectedDesignOffer.businesses?.name||"Local business";
 const title=selectedDesignOffer.title||"Your offer";
 $("#offerDesignPreview").innerHTML='<article class="offer theme-'+theme+'">'+(image?'<img class="offer-photo" src="'+esc(image)+'" alt="">':'')+'<div class="offer-content"><div class="offer-kicker"><span class="offer-label">'+esc(label||"A little Christmas extra")+'</span><span class="offer-number">OFFER 01</span></div><div class="business">'+esc(business)+'</div><h3>'+esc(headline)+'</h3><p>'+esc(selectedDesignOffer.description||title)+'</p><div class="meta">'+esc(selectedDesignOffer.terms||"Offer terms")+'</div><button type="button" disabled>Use this treat</button></div></article>';
}
window.designOffer=async id=>{
 const {data:o,error}=await sb.from("offers").select("*,businesses(name)").eq("id",id).single();
 if(error)return status("Could not open offer design: "+error.message);
 selectedDesignOffer=o;pendingDesignUpload=null;
 selectedDesignImage=o.design_image_url||OFFER_IMAGE_PRESETS[0].url;
 $("#editDesignTheme").value=["classic","evergreen","cranberry","midnight"].includes(o.design_theme)?o.design_theme:"classic";
 $("#editDesignLabel").value=o.design_label||"A little Christmas extra";
 $("#editDesignHeadline").value=o.design_headline||"A special treat awaits";
 $("#customOfferImage").value="";
 document.querySelectorAll("[data-image-preset]").forEach(b=>b.classList.toggle("selected",OFFER_IMAGE_PRESETS.find(p=>p.id===b.dataset.imagePreset)?.url===selectedDesignImage));
 updateOfferDesignPreview();
 $("#offerDesignEditor").classList.remove("hidden");
 $("#offerDesignEditor").scrollIntoView({behavior:"smooth",block:"center"});
};
document.querySelectorAll("[data-image-preset]").forEach(button=>button.addEventListener("click",()=>{
 const preset=OFFER_IMAGE_PRESETS.find(p=>p.id===button.dataset.imagePreset);if(!preset)return;
 selectedDesignImage=preset.url;pendingDesignUpload=null;$("#customOfferImage").value="";
 document.querySelectorAll("[data-image-preset]").forEach(b=>b.classList.toggle("selected",b===button));
 updateOfferDesignPreview();
}));
$("#customOfferImage").addEventListener("change",()=>{
 const file=$("#customOfferImage").files?.[0];if(!file)return;
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){status("Choose a JPG, PNG or WebP image smaller than 5 MB.");$("#customOfferImage").value="";return;}
 pendingDesignUpload=file;selectedDesignImage=URL.createObjectURL(file);
 document.querySelectorAll("[data-image-preset]").forEach(b=>b.classList.remove("selected"));
 updateOfferDesignPreview();
});
$("#removeOfferImage").onclick=()=>{selectedDesignImage=null;pendingDesignUpload=null;$("#customOfferImage").value="";document.querySelectorAll("[data-image-preset]").forEach(b=>b.classList.remove("selected"));updateOfferDesignPreview();};
["editDesignTheme","editDesignLabel","editDesignHeadline"].forEach(id=>$("#"+id).addEventListener("input",updateOfferDesignPreview));
$("#closeDesignEditor").onclick=()=>{$("#offerDesignEditor").classList.add("hidden");selectedDesignOffer=null;pendingDesignUpload=null;};
$("#cancelOfferDesign").onclick=$("#closeDesignEditor").onclick;
$("#saveOfferDesign").onclick=async()=>{
 if(!selectedDesignOffer)return;
 const button=$("#saveOfferDesign");button.disabled=true;button.textContent="Saving…";
 let design_image_url=selectedDesignImage;
 if(pendingDesignUpload){
  const safeName=pendingDesignUpload.name.toLowerCase().replace(/[^a-z0-9.]+/g,"-");
  const objectPath=selectedDesignOffer.id+"/"+Date.now()+"-"+safeName;
  const {error:uploadError}=await sb.storage.from("offer-designs").upload(objectPath,pendingDesignUpload,{cacheControl:"31536000",contentType:pendingDesignUpload.type,upsert:false});
  if(uploadError){button.disabled=false;button.textContent="Save design";return status("Image upload failed: "+uploadError.message);}
  design_image_url=sb.storage.from("offer-designs").getPublicUrl(objectPath).data.publicUrl;
 }
 const updates={design_theme:$("#editDesignTheme").value,design_image_url,design_label:$("#editDesignLabel").value.trim()||null,design_headline:$("#editDesignHeadline").value.trim()||null};
 const {error}=await sb.from("offers").update(updates).eq("id",selectedDesignOffer.id);
 button.disabled=false;button.textContent="Save design";
 if(error)return status("Could not save offer design: "+error.message);
 $("#offerDesignEditor").classList.add("hidden");selectedDesignOffer=null;pendingDesignUpload=null;
 status("Offer design saved.");await offers();
};
window.toggleOffer=async(id,active)=>{
 if(!confirm("Are you sure you want to "+(active?"activate":"pause")+" this offer?"))return;
 const {error}=await sb.from("offers").update({active}).eq("id",id);if(error)return status("Offer status change failed: "+error.message);
 status("Offer "+(active?"activated":"paused")+".");await offers();
};
$("#signup").onclick=async()=>{const email=$("#email").value.trim();const password=$("#password").value;if(!email||password.length<8)return msg("Enter an email and a password of at least 8 characters.");const {error}=await sb.auth.signUp({email,password});if(error)msg(error.message);else msg("Account created. If email confirmation is enabled, confirm your email, then sign in.");};
$("#login").onclick=async()=>{const {error}=await sb.auth.signInWithPassword({email:$("#email").value.trim(),password:$("#password").value});if(error)msg(error.message);else load();};
$("#logout").onclick=async()=>{await sb.auth.signOut();load();};
$("#refreshRedemptions").onclick=loadRedemptionDashboard;
$("#refreshOfferClicks").onclick=loadOfferClickStats;
$("#createCampaign").onclick=async()=>{
 const {error}=await sb.from("campaigns").insert({name:$("#cName").value,slug:$("#cSlug").value,town:"Hexham",starts_at:new Date($("#cStart").value).toISOString(),ends_at:new Date($("#cEnd").value).toISOString(),status:"draft"});
 if(error)return status("Campaign creation failed: "+error.message);status("Campaign created.");await campaigns();
};
$("#createBusiness").onclick=async()=>{
 const name=$("#bName").value.trim();if(!name)return status("Enter a business name first.");
 const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const {error}=await sb.from("businesses").insert({name,slug,town:"Hexham",category:$("#bCategory").value,contact_name:$("#bContact").value,contact_email:$("#bEmail").value,contact_phone:$("#bPhone").value,address:$("#bAddress").value,website_url:$("#bWebsite").value,onboarding_status:"prospect",active:false});
 if(error)return status("Business creation failed: "+error.message);
 ["bName","bCategory","bContact","bEmail","bPhone","bAddress","bWebsite"].forEach(id=>$("#"+id).value="");status("Business added.");await businesses();
};
$("#createOffer").onclick=async()=>{
 if(!$("#oCampaign").value||!$("#oBusiness").value)return status("Choose a campaign and business first.");
 const {error}=await sb.from("offers").insert({campaign_id:$("#oCampaign").value,business_id:$("#oBusiness").value,title:$("#oTitle").value,description:$("#oDescription").value,terms:$("#oTerms").value,design_theme:$("#oDesignTheme").value,design_icon:$("#oDesignIcon").value.trim()||null,design_label:$("#oDesignLabel").value.trim()||null,design_image_url:OFFER_IMAGE_PRESETS[0].url,design_headline:"A special treat awaits",active:true});
 if(error)return status("Offer creation failed: "+error.message);
 ["oTitle","oDescription","oTerms","oDesignIcon","oDesignLabel"].forEach(id=>$("#"+id).value="");$("#oDesignTheme").value="classic";status("Offer created.");await offers();
};

$("#createManualBooklet").onclick=async()=>{
 const surname=$("#manualSurname").value.trim();
 const button=$("#createManualBooklet");
 const result=$("#manualBookletResult");
 button.disabled=true;button.textContent="Creating…";
 result.classList.add("hidden");
 try{
  const {data,error}=await sb.rpc("create_manual_treats_booklet",{p_family_surname:surname||null});
  if(error)throw error;
  if(!data?.ok||!data?.access_token)throw new Error("The booklet could not be created.");
  const link=location.origin+"/treats/"+encodeURIComponent(data.access_token);
  result.innerHTML="<strong>Extra booklet created.</strong><p>Share this personal link with the family:</p><p><a href=\""+esc(link)+"\" target=\"_blank\" rel=\"noopener noreferrer\">"+esc(link)+"</a></p><button type=\"button\" id=\"copyManualBooklet\" class=\"secondary\">Copy booklet link</button>";
  result.classList.remove("hidden");
  $("#copyManualBooklet").onclick=async()=>{
   try{await navigator.clipboard.writeText(link);$("#copyManualBooklet").textContent="Link copied";}
   catch{const field=document.createElement("input");field.value=link;result.appendChild(field);field.select();document.execCommand("copy");field.remove();$("#copyManualBooklet").textContent="Link copied";}
  };
  $("#manualSurname").value="";
  status("Extra Treats booklet created and saved to the Treats booklets list.");await booklets();
 }catch(e){status("Could not create extra booklet: "+(e.message||"Please try again."));}
 finally{button.disabled=false;button.textContent="Create extra booklet";}
};

$("#searchBooklets").onclick=()=>booklets(true);
$("#clearBookletSearch").onclick=()=>{$("#bookletSearch").value="";booklets(true);};
$("#bookletSearch").addEventListener("keydown",e=>{if(e.key==="Enter")booklets(true);});
$("#loadMoreBooklets").onclick=()=>booklets(false);
load();
