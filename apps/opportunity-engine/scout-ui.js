"use strict";
(function(){
 const el=id=>document.getElementById(id),B=WizbangBusiness;
 let data=null,loading=false;
 const html=esc;
 const verdictLabel={review:"Ready for review",verify:"Needs verification",excluded:"Excluded"};
 function date(v,full=false){if(!v)return "Not run";const d=new Date(v);return Number.isNaN(+d)?"Unknown":d.toLocaleString(undefined,{month:"short",day:"numeric",...(full?{year:"numeric",timeZoneName:"short"}:{}),hour:"numeric",minute:"2-digit"})}
 function status(s,err=false){el("scoutStatus").textContent=s;el("scoutStatus").classList.toggle("error",err)}
 async function request(path,body){
   const r=await fetch(path,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});
   if(!r.ok)throw Error("Server returned "+r.status);
   if(!r.headers.get("content-type")?.includes("application/json"))throw Error("Scout server not available in static preview. Use the private hosted application.");
   return r.json();
 }
 const intelligence=r=>r.intelligence||{verdict:"verify",score:null,coverage:0,checks:["Awaiting AI assessment."],blockers:[],factors:[],next_action:r.next_action};
 const scoreClass=i=>i.verdict==="review"?"good":i.verdict==="excluded"?"bad":i.score!==null?"warn":"";
 const label=i=>verdictLabel[i.verdict]||"Needs verification";
 const scoreBox=i=>'<div class="intel-score '+scoreClass(i)+'" aria-label="'+(i.score===null?"Not scored":html(i.score+" out of 100"))+'">'+html(i.score===null?"–":i.score)+'</div>';
 function renderQueue(records){
   const intel=data.intelligence||{}, counts=intel.counts||{};
   for(const [id,key] of [["intelReview","review"],["intelVerify","verify"],["intelExcluded","excluded"],["intelUnassessed","unassessed"]])el(id).textContent=counts[key]??0;
   const ranked=records.filter(r=>r.status==="new").length,total=data.counts?.new||0;
   el("intelAsOf").textContent=(intel.computed_at?"Ranked "+date(intel.computed_at):"Not ranked")+(ranked<total?" · latest "+ranked+" of "+total+" new records":"");
   const map=new Map(records.map(r=>[r.id,r]));
   const ready=(intel.shortlist||[]).map(id=>map.get(id)).filter(Boolean),checks=(intel.verification_queue||[]).map(id=>map.get(id)).filter(Boolean);
   const queueRows=items=>items.map(r=>{
     const i=intelligence(r);
     return '<div class="intel-queue-row">'+scoreBox(i)+'<div><h3>'+html(r.title)+'</h3><p>'+html(r.budget||"Budget not stated")+' · '+html(i.next_action||r.next_action)+'</p></div><button class="secondary" data-focus-intel="'+html(r.id)+'">Review details</button></div>';
   }).join("");
   let output=ready.length?queueRows(ready):'<div class="intel-queue-empty"><strong>No opportunities clear all checks yet.</strong><p>Rather than pad the shortlist, resolve evidence gaps in the verification queue below.</p></div>';
   if(checks.length)output+='<h3 class="intel-queue-title">Verification queue · next best research actions</h3>'+queueRows(checks);
   else if(!ready.length)output+='<p class="intel-notice">New or refreshed AI research will appear here after the next successful scout run.</p>';
   el("intelQueue").innerHTML=output;
   el("intelQueue").querySelectorAll("[data-focus-intel]").forEach(b=>b.onclick=()=>{
     el("scoutFilter").value="new";render();
     const card=el("scoutRows").querySelector('[data-record="'+CSS.escape(b.dataset.focusIntel)+'"]');
     if(card){card.scrollIntoView({behavior:"smooth",block:"start"});card.focus({preventScroll:true});const d=card.querySelector("details");if(d)d.open=true}
   });
 }
 function analysis(r){
   const i=intelligence(r),safe=B.url(i.evidence_url),reasons=i.blockers?.length?i.blockers:i.checks||[];
   const gap=reasons.length?'<div class="intel-reasons '+(i.verdict==="excluded"?"excluded":"")+'"><strong>'+(i.verdict==="excluded"?"Why excluded":"What to verify")+'</strong><ul>'+reasons.map(v=>'<li>'+html(v)+'</li>').join("")+'</ul></div>':'';
   const breakdown=(i.factors||[]).map(f=>{
     const percent=f.rating===null?0:Math.max(0,Math.min(100,f.rating*20));
     return '<div class="intel-factor"><strong>'+html(f.label)+'</strong><span class="factor-val">'+html(f.rating===null?"Unknown":f.rating+"/5")+' · '+html(f.points)+"/"+html(f.weight)+'</span><div class="intel-progress"><span style="width:'+percent+'%"></span></div><span class="factor-reason">'+html(f.reason)+'</span></div>';
   }).join("");
   return '<div class="intel-record-head">'+scoreBox(i)+'<div><span class="intel-verdict '+html(i.verdict)+'">'+html(label(i))+'</span><div class="intel-facts">'+html(i.score===null?"Not scored":i.coverage+"% of weights assessed")+" · "+html(i.assessed_at?"Assessed "+date(i.assessed_at):"Awaiting analyst")+'</div></div></div>'+gap+(i.deadline_at?'<p><strong>Submission deadline:</strong> '+html(date(i.deadline_at,true))+'</p>':'')+
     '<p><strong>Next step:</strong> '+html(i.next_action||r.next_action)+'</p><details class="intel-breakdown"><summary>Assessment & score breakdown</summary><div class="intel-analysis-body">'+
     (i.evidence_summary?'<p>'+html(i.evidence_summary)+'</p>':'<p>No source-based intelligence has been stored yet. Wait for the scheduled analyst or review the source yourself.</p>')+
     (safe?'<p><a href="'+html(safe)+'" target="_blank" rel="noopener noreferrer">Assessment source</a> · '+html(i.source_access||"source unknown")+'</p>':'')+
     (i.risk_reason?'<p><strong>Risk:</strong> '+html(i.risk_reason)+'</p>':'')+
     breakdown+'<p class="intel-notice">Scores are prioritization estimates, not confirmed revenue, availability, legitimacy or win probability. Unknown factors earn no points.</p></div></details>';
 }
 function render(){
   if(!data)return;
   const records=data.records||[],runs=data.runs||[],counts=data.counts||{};
   el("scoutNew").textContent=counts.new||0;el("scoutImported").textContent=counts.imported||0;el("scoutLast").textContent=runs.length?date(runs[0].ran_at):"Not run";
   renderQueue(records);
   const filter=el("scoutFilter").value;
   const verdictOrder={review:0,verify:1,excluded:2};
   const items=records.filter(r=>filter==="all"||r.status===filter||r.status==="new"&&(intelligence(r).verdict===filter||filter==="unassessed"&&intelligence(r).score===null)).sort((a,b)=>{
     const x=intelligence(a),y=intelligence(b);return (verdictOrder[x.verdict]??9)-(verdictOrder[y.verdict]??9)||(y.score??-1)-(x.score??-1)||String(b.last_seen).localeCompare(String(a.last_seen));
   });
   el("scoutRows").innerHTML=items.length?items.map(r=>{
     const safe=B.url(r.source_url),i=intelligence(r);
     const controls=r.status==="dismissed"?'<button class="secondary" data-restore-scout="'+html(r.id)+'">Restore</button>':
       (r.status==="imported"?'<span class="sub">Saved to pipeline</span>':i.verdict!=="excluded"?'<button class="button" data-import-scout="'+html(r.id)+'">Save as unqualified</button>':'<span class="sub">Excluded from sales queue</span>')+
       '<button class="secondary" data-dismiss-scout="'+html(r.id)+'">Dismiss</button>';
     return '<article tabindex="-1" data-record="'+html(r.id)+'" class="scout-record"><span class="scout-tag">'+html(r.category)+'</span><span class="scout-source">'+html(r.source)+' · '+html(date(r.last_seen))+' · '+html(r.status)+'</span><h3>'+html(r.title)+'</h3><p><strong>Advertised budget:</strong> <span class="scout-bid">'+html(r.budget||"Not stated")+'</span> · Suggested service: '+html(r.offer)+'</p>'+analysis(r)+'<details class="intel-breakdown"><summary>Original scout evidence</summary><div class="intel-analysis-body"><p>'+html(r.evidence)+'</p><p><strong>Fit:</strong> '+html(r.rationale)+'</p></div></details><div class="actions">'+(safe?'<a class="secondary" href="'+html(safe)+'" target="_blank" rel="noopener noreferrer">View source</a>':'')+controls+'</div></article>';
   }).join(""):'<p class="scout-empty">'+(filter==="new"?"No new opportunities to review. When a research run writes results, they appear here even if the browser was closed.":"No records match this filter.")+'</p>';
   el("scoutRuns").innerHTML=runs.length?runs.map(r=>'<div class="scan-run"><strong>'+html(date(r.ran_at))+'</strong><p>'+html(r.summary)+'</p><p>'+html(r.candidate_count)+' considered · '+html(r.added)+' newly saved</p></div>').join(""):'<p class="scout-empty">No completed research scans yet.</p>';
   const ar=data.analysis_runs||[];el("intelRuns").innerHTML=ar.length?ar.map(r=>'<div class="scan-run intel-run"><strong>'+html(date(r.ran_at))+'</strong><p>'+html(r.summary)+'</p><p>'+html(r.assessment_count)+' assessed</p></div>').join(""):'<p class="scout-empty">No completed analyst runs yet.</p>';
   document.querySelectorAll("[data-import-scout]").forEach(b=>b.onclick=()=>importLead(b.dataset.importScout));
   document.querySelectorAll("[data-dismiss-scout]").forEach(b=>b.onclick=()=>update(b.dataset.dismissScout,"dismissed"));
   document.querySelectorAll("[data-restore-scout]").forEach(b=>b.onclick=()=>update(b.dataset.restoreScout,"new"));
 }
 async function reload(){
   if(loading)return;loading=true;el("scoutReload").disabled=true;
   status("Refreshing research inbox…");
   try{data=await request("/api/inbox");render();status("Inbox updated. All opportunities require human review before outreach.")}
   catch(e){status("Could not refresh cloud inbox: "+e.message+(data?" Showing previous results.":""),true)}
   finally{loading=false;el("scoutReload").disabled=false}
 }
 async function update(id,kind){
   try{const r=await request("/api/inbox/status",{id,status:kind});if(!r.ok)throw Error("Status not saved.");await reload()}
   catch(e){status("Could not update cloud status: "+e.message,true)}
 }
 async function importLead(id){
   const r=data?.records.find(x=>x.id===id);if(!r)return;const i=intelligence(r);
   if(i.verdict==="excluded"){notify("This opportunity is excluded. Review the assessment first.");return}
   if(WizbangDiscovery.duplicate({sourceId:"scout:"+id,url:r.source_url},state.leads)){notify("This lead is already in your local pipeline.");return}
   if(!confirm("Save this public-source research signal as a NEW, unqualified lead in this browser's pipeline? You must verify availability and evidence before outreach."))return;
   const l=cleanLead({id:uid(),sourceId:"scout:"+id,name:r.title,url:r.source_url,offer:r.offer,value:offers[r.offer]||0,source:r.source,stage:"New",evidence:"",notes:"AI-researched, unverified: "+r.evidence+"\nSuggested fit: "+r.rationale+"\nAdvertised budget: "+r.budget+"\nIntelligence: "+label(i)+"; score "+(i.score??"Not assessed")+"\nAssessment: "+(i.evidence_summary||"Not assessed")+"\nNext action: "+(i.next_action||r.next_action),bd:{analysis:{summary:i.evidence_summary||r.evidence,findings:[{observation:i.evidence_summary||r.evidence,sourceUrl:i.evidence_url||r.source_url}],offer:r.offer,rationale:r.rationale,nextAction:i.next_action||r.next_action,confidence:"low",generatedAt:today()}}});
   state.leads.push(l);
   if(!persist()){state.leads=state.leads.filter(x=>x.id!==l.id);notify("Local storage unavailable. Lead not saved.");return}
   change();notify("Saved to your local pipeline as unqualified. No message sent.");await update(id,"imported");
 }
 el("scoutReload").onclick=reload;el("scoutFilter").onchange=render;
 window.addEventListener("wizbang:view",e=>{if(e.detail==="scout")reload()});
})();
