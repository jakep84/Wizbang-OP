/* Public-source discovery: pure query builders, parsers and qualification rules. */
(function(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.WizbangDiscovery = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function() {
  "use strict";
  const LIMIT=20;
  const PLACES={
    alexandria:{label:"Alexandria, VA",lat:38.805,lon:-77.047},
    fairfax:{label:"Fairfax, VA",lat:38.846,lon:-77.306},
    arlington:{label:"Arlington, VA",lat:38.882,lon:-77.091},
    reston:{label:"Reston, VA",lat:38.959,lon:-77.357},
    dc:{label:"Washington, DC",lat:38.907,lon:-77.037},
    baltimore:{label:"Baltimore, MD",lat:39.290,lon:-76.612}
  };
  const TYPES={
    agencies:{label:"IT / marketing agencies",filters:[["office","it"],["office","advertising_agency"]],offer:"Software Rescue"},
    automotive:{label:"Auto repair shops",filters:[["shop","car_repair"]],offer:"Business Automation"},
    professional:{label:"Professional services",filters:[["office","accountant"],["office","estate_agent"],["office","insurance"]],offer:"Business Automation"},
    home:{label:"Home services",filters:[["craft","plumber"],["craft","electrician"],["craft","hvac"],["craft","carpenter"]],offer:"Technical Diagnostic"},
    restaurants:{label:"Restaurants",filters:[["amenity","restaurant"]],offer:"Technical Diagnostic"},
    hotels:{label:"Hotels",filters:[["tourism","hotel"]],offer:"Business Automation"},
    dental:{label:"Dental practices",filters:[["amenity","dentist"],["healthcare","dentist"]],offer:"Technical Diagnostic"}
  };
  const ISSUE_MODES={bounty:'label:bounty',paid:'"paid" in:title',help:'label:"help wanted"'};
  const shorten=(v,max=150)=>String(v??"").replace(/\s+/g," ").trim().slice(0,max);
  const webURL=s=>{try{const u=new URL(String(s??"").trim());return u.protocol==="https:"||u.protocol==="http:"?u.href:""}catch{return ""}};
  function normalURL(s){const v=webURL(s);if(!v)return "";const u=new URL(v);u.hash="";u.hostname=u.hostname.toLowerCase();if(u.pathname!=="/")u.pathname=u.pathname.replace(/\/$/,"");return u.href}
  function buildOverpass({lat,lon,radius,type}){
    lat=Number(lat);lon=Number(lon);radius=Number(radius);
    if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180)throw Error("Enter valid latitude and longitude.");
    if(![2000,5000,10000].includes(radius))throw Error("Choose a supported search radius.");
    if(!Object.hasOwn(TYPES,type))throw Error("Choose a supported business category.");
    const clauses=TYPES[type].filters.map(([key,value])=>'nwr["'+key+'"="'+value+'"]["name"](around:'+radius+','+lat.toFixed(5)+','+lon.toFixed(5)+');');
    return '[out:json][timeout:18];('+clauses.join("")+');out center '+LIMIT+';';
  }
  function parseOverpass(payload,type,market){
    if(!payload||!Array.isArray(payload.elements))throw Error("Unexpected map data response.");
    if(!Object.hasOwn(TYPES,type))throw Error("Unknown business category.");
    const seen=new Set(), out=[];
    for(const item of payload.elements.slice(0,100)){
      if(!item||!["node","way","relation"].includes(item.type)||!/^[0-9]+$/.test(String(item.id)))continue;
      const tags=item.tags||{}, name=shorten(tags.name);
      if(!name)continue;
      const id="osm:"+item.type+"/"+item.id;
      const website=webURL(tags.website||tags["contact:website"]);
      const location=shorten(tags["addr:city"]||market,100);
      if(seen.has(id))continue;seen.add(id);
      const category=TYPES[type].label;
      out.push({id,name,source:"OpenStreetMap",url:"https://www.openstreetmap.org/"+item.type+"/"+item.id,website,location,
        summary:category+(location?" · "+location:""),
        signal:website?"Public business listing with website link":"Public business listing; website not listed",
        evidence:"",notes:"OpenStreetMap directory listing. This is not evidence of a software problem, intent to buy or a broken website. Verify the business and identify a specific need before outreach.",
        offer:TYPES[type].offer,evidenceScore:0,fit:2,urgency:0,access:website?2:0,ease:0});
      if(out.length>=LIMIT)break;
    }
    return out;
  }
  function buildIssueQuery({mode,keywords,days,now=new Date()}){
    if(!Object.hasOwn(ISSUE_MODES,mode))throw Error("Choose a valid work signal.");
    days=Number(days);if(![30,90,180].includes(days))throw Error("Choose a supported time range.");
    const cutoff=new Date(now.getTime()-days*86400000).toISOString().slice(0,10);
    const terms=String(keywords??"").replace(/[^\p{L}\p{N}\s.+#-]/gu," ").trim().split(/\s+/).filter(Boolean).slice(0,6).map(s=>'"'+s.slice(0,35)+'"').join(" ");
    return ['is:issue','is:open',ISSUE_MODES[mode],terms,'created:>='+cutoff].filter(Boolean).join(" ");
  }
  function parseIssues(payload){
    if(!payload||!Array.isArray(payload.items))throw Error("Unexpected GitHub search response.");
    const seen=new Set(),out=[];
    for(const i of payload.items.slice(0,LIMIT)){
      if(!i||i.pull_request||i.state!=="open"||!/^[0-9]+$/.test(String(i.id)))continue;
      const url=webURL(i.html_url);if(!url||new URL(url).hostname!=="github.com")continue;
      const id="github:"+i.id;if(seen.has(id))continue;seen.add(id);
      const name=shorten(i.title,150);if(!name)continue;
      const repo=shorten(new URL(url).pathname.split("/").filter(Boolean).slice(0,2).join("/"),100);
      const labels=(Array.isArray(i.labels)?i.labels:[]).map(x=>shorten(typeof x==="string"?x:x?.name,45)).filter(Boolean).slice(0,10);
      const explicit=/\b(bounty|paid|reward|funded|budget)\b|\$\s?\d/i.test([name,...labels].join(" "));
      const evidence="Public open issue: "+name+(labels.length?". Labels: "+labels.join(", "):"")+".";
      out.push({id,name,source:"GitHub Issues",url,website:"",location:repo,summary:repo+(labels.length?" · "+labels.join(", "):""),
        signal:explicit?"Possible paid-work signal":"Open-source assistance signal (not necessarily paid)",evidence,
        notes:"Public issue metadata only. Confirm the project is a legitimate paid engagement and that contact is appropriate before pursuing it. No payment is guaranteed.",
        offer:"Software Rescue",evidenceScore:explicit?2:1,fit:2,urgency:0,access:1,ease:0,updated:shorten(i.updated_at,24)});
    }
    return out;
  }
  function duplicate(candidate, leads){
    const url=normalURL(candidate.url), key=candidate.sourceId||candidate.id;
    return (Array.isArray(leads)?leads:[]).some(l=>!l.sample&&((key&&l.sourceId===key)||(url&&normalURL(l.url)===url)));
  }
  function leadFromCandidate(c,offers){
    return {name:c.name,url:c.url,contact:c.website||"",source:c.source,sourceId:c.id,stage:"New",offer:c.offer,value:offers[c.offer]||0,
      evidence:c.evidence||"",notes:c.notes+(c.website?"\nListed website: "+c.website:""),evidenceScore:c.evidenceScore,fit:c.fit,urgency:c.urgency,access:c.access,ease:c.ease};
  }
  return {LIMIT,PLACES,TYPES,ISSUE_MODES,webURL,normalURL,buildOverpass,parseOverpass,buildIssueQuery,parseIssues,duplicate,leadFromCandidate};
});
