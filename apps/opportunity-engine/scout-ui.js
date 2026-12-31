"use strict";
(function(){
 const el=id=>document.getElementById(id),B=WizbangBusiness;
 let data=null,loading=false;
 const html=esc;
 function date(v){if(!v)return "Not run";const d=new Date(v);return Number.isNaN(+d)?"Unknown":d.toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}
 function status(s,err=false){el("scoutStatus").textContent=s;el("scoutStatus").classList.toggle("error",err)}
 async function request(path,body){
   const r=await fetch(path,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});
   if(!r.ok)throw Error("Server returned "+r.status);
   if(!r.headers.get("content-type")?.includes("application/json"))throw Error("Scout server not available in static preview. Use the private hosted application.");
   return r.json();
 }
 function render(){
   if(!data)return;
   const records=data.records||[],runs=data.runs||[],counts=data.counts||{};
   el("scoutNew").textContent=counts.new||0;el("scoutImported").textContent=counts.imported||0;el("scoutLast").textContent=runs.length?date(runs[0].ran_at):"Not run";
   const filter=el("scoutFilter").value;
   const items=records.filter(r=>filter==="all"||r.status===filter);
   el("scoutRows").innerHTML=items.length?items.map(r=>{
     const safe=B.url(r.source_url);
     return '<article class="scout-record"><span class="scout-tag">'+html(r.category)+'</span><span class="scout-source">'+html(r.source)+' · '+html(date(r.last_seen))+' · '+html(r.status)+'</span><h3>'+html(r.title)+'</h3><p>'+html(r.evidence)+'</p><p><strong>Fit:</strong> '+html(r.rationale)+'</p><p><strong>Advertised budget:</strong> <span class="scout-bid">'+html(r.budget||"Not stated")+'</span> · Suggested service: '+html(r.offer)+'</p><p><strong>Next step:</strong> '+html(r.next_action)+'</p><p class="sub">AI-researched signal; verify independently.</p><div class="actions">'+(safe?'<a class="secondary" href="'+html(safe)+'" target="_blank" rel="noopener noreferrer">View source</a>':'')+(r.status!=="dismissed"?'<button class="button" data-import-scout="'+html(r.id)+'">Save as unqualified</button><button class="secondary" data-dismiss-scout="'+html(r.id)+'">Dismiss</button>':'<button class="secondary" data-restore-scout="'+html(r.id)+'">Restore</button>')+'</div></article>';
   }).join(""):'<p class="scout-empty">'+(filter==="new"?"No new opportunities to review. When a research run writes results, they appear here even if the browser was closed.":"No records match this filter.")+'</p>';
   el("scoutRuns").innerHTML=runs.length?runs.map(r=>'<div class="scan-run"><strong>'+html(date(r.ran_at))+'</strong><p>'+html(r.summary)+'</p><p>'+html(r.candidate_count)+' considered · '+html(r.added)+' newly saved</p></div>').join(""):'<p class="scout-empty">No completed research scans yet.</p>';
   document.querySelectorAll("[data-import-scout]").forEach(b=>b.onclick=()=>importLead(b.dataset.importScout));
   document.querySelectorAll("[data-dismiss-scout]").forEach(b=>b.onclick=()=>update(b.dataset.dismissScout,"dismissed"));
   document.querySelectorAll("[data-restore-scout]").forEach(b=>b.onclick=()=>update(b.dataset.restoreScout,"new"));
 }
 async function reload(){
   if(loading)return;loading=true;el("scoutReload").disabled=true;
   status("Refreshing research inbox…");
   try{data=await request("/api/inbox");render();status("Inbox updated. Research records are not qualified until independently reviewed.")}
   catch(e){status("Could not refresh cloud inbox: "+e.message+(data?" Showing previous results.":""),true)}
   finally{loading=false;el("scoutReload").disabled=false}
 }
 async function update(id,kind){
   try{const r=await request("/api/inbox/status",{id,status:kind});if(!r.ok)throw Error("Status not saved.");await reload()}
   catch(e){status("Could not update cloud status: "+e.message,true)}
 }
 async function importLead(id){
   const r=data?.records.find(x=>x.id===id);if(!r)return;
   if(WizbangDiscovery.duplicate({sourceId:"scout:"+id,url:r.source_url},state.leads)){notify("This lead is already in your local pipeline.");return}
   if(!confirm("Save this public-source research signal as a NEW, unqualified lead in this browser's pipeline? You must verify availability and evidence before outreach."))return;
   const l=cleanLead({id:uid(),sourceId:"scout:"+id,name:r.title,url:r.source_url,offer:r.offer,value:offers[r.offer]||0,source:r.source,stage:"New",evidence:"",notes:"AI-researched, unverified: "+r.evidence+"\nSuggested fit: "+r.rationale+"\nAdvertised budget: "+r.budget+"\nNext action: "+r.next_action,bd:{analysis:{summary:r.evidence,findings:[{observation:r.evidence,sourceUrl:r.source_url}],offer:r.offer,rationale:r.rationale,nextAction:r.next_action,confidence:"low",generatedAt:today()}}});
   state.leads.push(l);
   if(!persist()){state.leads=state.leads.filter(x=>x.id!==l.id);notify("Local storage unavailable. Lead not saved.");return}
   change();notify("Saved to your local pipeline as unqualified. No message sent.");await update(id,"imported");
 }
 el("scoutReload").onclick=reload;el("scoutFilter").onchange=render;
 window.addEventListener("wizbang:view",e=>{if(e.detail==="scout")reload()});
 // The server is authoritative. Do not auto-run research from the browser.
})();
