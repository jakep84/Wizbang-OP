"use strict";
(function(){
  const D=WizbangDiscovery,el=id=>document.getElementById(id);
  const CACHE_KEY="wizbang-discovery-cache-v1",CACHE_TTL=15*60*1000,MAX_CACHE=10,DAY_LIMIT=12;
  let cache={items:{},calls:[]}, source="osm", results=[], running=false, hasResults=false;
  try{const saved=JSON.parse(localStorage.getItem(CACHE_KEY)||"null");if(saved&&typeof saved==="object")cache={items:saved.items||{},calls:Array.isArray(saved.calls)?saved.calls:[]}}catch{}
  function persistCache(){try{localStorage.setItem(CACHE_KEY,JSON.stringify(cache))}catch{}}
  function prune(){const now=Date.now();cache.calls=cache.calls.filter(x=>x&&now-Number(x.time)<86400000);for(const [k,v] of Object.entries(cache.items))if(!v||now-v.time>CACHE_TTL)delete cache.items[k];const entries=Object.entries(cache.items).sort((a,b)=>b[1].time-a[1].time);cache.items=Object.fromEntries(entries.slice(0,MAX_CACHE))}
  function status(message,error=false){el("discoveryStatus").textContent=message;el("discoveryStatus").classList.toggle("error",error)}
  function busy(v){running=v;["runOsm","runGithub","sourceOsm","sourceGithub","saveAll"].forEach(id=>el(id).disabled=v);if(!v)renderQueue()}
  function option(select,value,label){const o=document.createElement("option");o.value=value;o.textContent=label;select.append(o)}
  const area=el("area");for(const [k,v] of Object.entries(D.PLACES))option(area,k,v.label);option(area,"custom","Custom coordinates");area.value="fairfax";
  for(const [k,v] of Object.entries(D.TYPES))option(el("businessType"),k,v.label);
  area.onchange=()=>{const custom=area.value==="custom";el("coordinates").hidden=!custom;el("latitude").required=custom;el("longitude").required=custom};
  function switchSource(v){if(running)return;source=v;results=[];hasResults=false;el("osmForm").hidden=v!=="osm";el("githubForm").hidden=v!=="github";el("osmAttribution").hidden=v!=="osm";el("githubAttribution").hidden=v!=="github";el("sourceOsm").setAttribute("aria-pressed",String(v==="osm"));el("sourceGithub").setAttribute("aria-pressed",String(v==="github"));status("Choose your search settings and run a search.");renderQueue()}
  el("sourceOsm").onclick=()=>switchSource("osm");el("sourceGithub").onclick=()=>switchSource("github");
  function findDuplicate(c){return D.duplicate(c,state.leads)}
  function link(text,url){const a=document.createElement("a");a.textContent=text;a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a}
  function renderQueue(){
    el("discoveryResults").hidden=!hasResults;
    const rows=el("queueRows");rows.replaceChildren();
    const fresh=results.filter(c=>!findDuplicate(c)),saved=results.length-fresh.length,filter=el("queueFilter").value;
    el("queueCount").textContent=results.length+" found · "+fresh.length+" new · "+saved+" saved";
    el("saveAll").disabled=running||!fresh.length;
    const show=results.filter(c=>filter==="all"||filter==="new"&&!findDuplicate(c)||filter==="saved"&&findDuplicate(c));
    if(!show.length){const p=document.createElement("p");p.className="empty";p.textContent=results.length?"No results match this filter.":"No matching records returned. Try different search settings.";rows.append(p);return}
    for(const c of show){
      const card=document.createElement("article");card.className="queue-result";
      const body=document.createElement("div"),h=document.createElement("h3");h.textContent=c.name;
      const meta=document.createElement("p");meta.className="queue-meta";meta.textContent=c.summary||c.source;
      const signal=document.createElement("p");signal.className="signal";signal.textContent=c.signal;
      const actions=document.createElement("div");actions.className="result-actions";actions.append(link("View source",c.url));if(c.website)actions.append(link("Visit listed website",c.website));
      body.append(h,meta,signal,actions);const right=document.createElement("div");right.className="right";
      if(findDuplicate(c)){const savedLabel=document.createElement("span");savedLabel.className="queue-saved";savedLabel.textContent="Already saved";right.append(savedLabel)}
      else{const btn=document.createElement("button");btn.className="secondary";btn.type="button";btn.textContent="Review & add";btn.onclick=()=>editLead(null,D.leadFromCandidate(c,offers));right.append(btn)}
      card.append(body,right);rows.append(card)
    }
  }
  el("queueFilter").onchange=renderQueue;
  window.addEventListener("wizbang:changed",renderQueue);
  el("saveAll").onclick=()=>{
    if(running)return;const fresh=results.filter(c=>!findDuplicate(c));if(!fresh.length)return;
    if(!confirm("Save "+fresh.length+" records as NEW, unqualified opportunities? A directory listing or issue is not proof of demand. Review every lead before outreach."))return;
    let added=0;for(const c of fresh){if(findDuplicate(c))continue;state.leads.push(cleanLead({...D.leadFromCandidate(c,offers),id:uid()}));added++}
    change();status(added+" unqualified opportunities saved. Review them in Pipeline before contacting anyone.");notify(added+" new opportunities added.")
  };
  async function search(kind,key,url,parse){
    if(running)return;prune();const cacheId=kind+":"+key;
    if(cache.items[cacheId]?.time&&Array.isArray(cache.items[cacheId].results)){
      results=cache.items[cacheId].results;hasResults=true;status("Loaded "+results.length+" results from the 15-minute cache. No new API request.");el("queueFilter").value="new";renderQueue();return
    }
    const now=Date.now(),last=cache.calls.at(-1);
    if(cache.calls.length>=DAY_LIMIT){status("Manual discovery limit reached for this browser (12 requests per rolling 24 hours). Use the manual search links below.",true);return}
    if(last&&now-last.time<30000){status("Please wait "+Math.ceil((30000-(now-last.time))/1000)+" seconds between remote searches.",true);return}
    busy(true);results=[];hasResults=false;renderQueue();status("Querying "+(kind==="osm"?"OpenStreetMap via Overpass":"GitHub public issues")+"…");
    cache.calls.push({time:now,kind});persistCache();const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),22000);
    try{
      const response=await fetch(url,{signal:controller.signal,credentials:"omit",headers:{Accept:"application/json"},referrerPolicy:"strict-origin-when-cross-origin"});
      if(!response.ok){const retry=response.headers.get("Retry-After");throw Error("Source returned HTTP "+response.status+(response.status===429||response.status===403?". Wait for the source rate limit to reset.":"." )+(retry?" Retry-After: "+retry:""))}
      const payload=await response.json();results=parse(payload);cache.items[cacheId]={time:Date.now(),results};prune();persistCache();hasResults=true;el("queueFilter").value="new";
      status(results.length+" records returned. Results are unqualified and must be reviewed.")
    }catch(err){status(err.name==="AbortError"?"The public source timed out. Try later or use the manual search links below.":("Could not retrieve live results: "+String(err.message||err)+". Use the manual search links below."),true)}
    finally{clearTimeout(timer);busy(false)}
  }
  el("osmForm").onsubmit=e=>{
    e.preventDefault();try{const place=area.value==="custom"?{label:"Custom market",lat:el("latitude").value,lon:el("longitude").value}:D.PLACES[area.value];if(area.value==="custom"&&(!el("latitude").value||!el("longitude").value))throw Error("Enter both coordinates.");const type=el("businessType").value,radius=el("radius").value,q=D.buildOverpass({lat:place.lat,lon:place.lon,radius,type});
      const url="https://overpass-api.de/api/interpreter?data="+encodeURIComponent(q);search("osm",q,url,p=>D.parseOverpass(p,type,place.label))
    }catch(err){status(err.message,true)}
  };
  el("githubForm").onsubmit=e=>{
    e.preventDefault();try{const q=D.buildIssueQuery({mode:el("issueMode").value,keywords:el("issueKeywords").value,days:el("issueDays").value});
      const url=new URL("https://api.github.com/search/issues");url.search=new URLSearchParams({q,sort:"updated",order:"desc",per_page:String(D.LIMIT)});search("github",q,url.href,D.parseIssues)
    }catch(err){status(err.message,true)}
  };
  prune();renderQueue();
})();
