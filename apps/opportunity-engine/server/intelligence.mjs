/* Evidence-based opportunity ranking. AI supplies observations; code decides the shortlist.
   Ratings are analyst estimates, not probabilities or guaranteed cash. Unknown = -1. */
export const FACTORS=Object.freeze([
  {key:"demand",label:"Buyer demand",weight:25},
  {key:"fit",label:"Technical fit",weight:20},
  {key:"revenue",label:"Revenue potential",weight:20},
  {key:"speed",label:"Speed to payment",weight:15},
  {key:"competition",label:"Competitive position",weight:10},
  {key:"cost",label:"Acquisition & delivery cost",weight:10}
]);
export const ASSESSMENT_MAX=8;
export const ASSESSMENT_TTL=72*60*60*1000;
const txt=(x,n)=>typeof x==="string"?x.replace(/\s+/g," ").trim().slice(0,n):"";
const enums={
  source_access:["direct","indexed","unavailable"],
  availability:["open","unknown","closed"],
  scope:["bounded","unclear","mismatch"],
  acquisition:["free","unknown","paid_required"],
  risk:["none_observed","unknown","concern"]
};
const dateRE=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
export function cleanAssessment(x,normalizeUrl){
  if(!x||typeof x!=="object"||!/^[-a-f0-9]{36}$/.test(x.id||""))throw Error("Assessment needs an existing opportunity ID.");
  const out={id:x.id};
  for(const [k,values] of Object.entries(enums)){if(!values.includes(x[k]))throw Error("Invalid "+k);out[k]=x[k]}
  out.evidence_url=normalizeUrl(x.evidence_url||"");
  if((out.source_access!=="unavailable"||out.availability!=="unknown")&&!out.evidence_url)throw Error("A source URL is required for a source observation.");
  if(out.source_access==="unavailable"&&out.availability!=="unknown")throw Error("Unavailable source cannot prove status.");
  const deadline=x.deadline_at||"";
  if(deadline&&(!dateRE.test(deadline)||!Number.isFinite(Date.parse(deadline))||new Date(Date.parse(deadline)).getUTCFullYear()<2000))throw Error("Deadline must be a complete ISO date-time with an explicit UTC offset, or empty.");
  out.deadline_at=deadline?new Date(Date.parse(deadline)).toISOString():"";
  for(const [k,n] of [["evidence_summary",1200],["risk_reason",400],["next_action",500]]){out[k]=txt(x[k],n);if(out[k].length<10)throw Error("Provide a specific "+k);}
  out.ratings={};
  for(const f of FACTORS){const r=x.ratings?.[f.key];if(!r||!Number.isInteger(r.rating)||r.rating< -1||r.rating>5||txt(r.reason,400).length<8)throw Error("Invalid rating or reason for "+f.key);out.ratings[f.key]={rating:r.rating,reason:txt(r.reason,400)}}
  // No read means no reliable positive evidence of active buyer demand.
  if(out.source_access==="unavailable"&&out.ratings.demand.rating>0)throw Error("Unavailable source cannot support a positive demand rating.");
  return out;
}
export function validateAssessmentBatch(x,normalizeUrl){
  if(!x||typeof x!=="object"||!Array.isArray(x.assessments)||x.assessments.length<1||x.assessments.length>ASSESSMENT_MAX||!/^[A-Za-z0-9_-]{8,100}$/.test(x.run_id||"")||!txt(x.summary,800))throw Error("Provide run_id, summary and 1–8 assessments.");
  const ids=new Set(),assessments=x.assessments.map(a=>{const v=cleanAssessment(a,normalizeUrl);if(ids.has(v.id))throw Error("Duplicate opportunity ID.");ids.add(v.id);return v});
  return {id:x.run_id,summary:txt(x.summary,800),assessments};
}
export function evaluateOpportunity(record,assessment,now=Date.now()){
  const a=assessment&&typeof assessment==="object"?assessment:null;
  const assessedAt=a?.assessed_at||null;
  const age=assessedAt?now-Date.parse(assessedAt):Infinity;
  const stale=!Number.isFinite(age)||age>ASSESSMENT_TTL||age< -60000;
  const factors=FACTORS.map(f=>{
    const r=a?.ratings?.[f.key];
    const rating=Number.isInteger(r?.rating)&&r.rating>=0&&r.rating<=5?r.rating:null;
    return {...f,rating,points:rating===null?0:rating*f.weight/5,reason:r?.reason||"Not yet assessed from source evidence."};
  });
  const score=a?Math.round(factors.reduce((sum,f)=>sum+f.points,0)):null;
  const coverage=factors.reduce((sum,f)=>sum+(f.rating===null?0:f.weight),0);
  const blockers=[],checks=[];
  const pastDeadline=!!a?.deadline_at&&Number.isFinite(Date.parse(a.deadline_at))&&Date.parse(a.deadline_at)<=now;
  if(a?.availability==="closed")blockers.push("Source indicates the opportunity is closed.");
  if(pastDeadline)blockers.push("Published submission deadline has passed.");
  if(a?.risk==="concern")blockers.push("Analyst flagged a concrete material risk: "+a.risk_reason);
  if(a?.scope==="mismatch")blockers.push("Scope is outside the current capability or viable delivery envelope.");
  if(a?.acquisition==="paid_required")blockers.push("Acquisition requires spending that has not been approved.");
  if(a?.ratings?.revenue?.rating===0)blockers.push("Documented economics do not fit the offer.");
  if(a?.ratings?.cost?.rating===0)blockers.push("Documented acquisition or delivery cost exceeds the viable budget.");
  if(!a)checks.push("Awaiting first AI assessment.");
  else {
    if(stale)checks.push("Assessment is over 72 hours old; recheck before pursuing.");
    if(a.source_access!=="direct")checks.push("Primary source has not been directly inspected.");
    if(a.availability!=="open")checks.push("Current availability is not confirmed.");
    if(a.scope!=="bounded")checks.push("Deliverable and scope need confirmation.");
    if(a.acquisition!=="free")checks.push("No-cost application route has not been confirmed.");
    if(a.risk!=="none_observed")checks.push("Material risks have not been resolved.");
    if((a.ratings?.fit?.rating??-1)<3)checks.push("Technical fit has not been established.");
    if((a.ratings?.demand?.rating??-1)<3)checks.push("Evidence of active buyer demand is insufficient.");
    if((a.ratings?.revenue?.rating??-1)<2)checks.push("Commercial viability needs confirmation.");
    if(coverage<70)checks.push("Too many factors are unknown.");
    if(score<60)checks.push("Score is below the 60-point review threshold.");
  }
  const verdict=blockers.length?"excluded":checks.length?"verify":"review";
  return {verdict,score,coverage,factors,blockers,checks,assessed_at:assessedAt,stale:!!a&&stale,
    deadline_at:a?.deadline_at||null,next_action:a?.next_action||record.next_action||"Research the primary source.",
    source_access:a?.source_access||null,availability:a?.availability||"unknown",scope:a?.scope||"unclear",acquisition:a?.acquisition||"unknown",risk:a?.risk||"unknown",risk_reason:a?.risk_reason||"",evidence_url:a?.evidence_url||null,evidence_summary:a?.evidence_summary||null};
}
const newest=(x,y)=>String(y.last_seen||"").localeCompare(String(x.last_seen||""));
export function createIntelligence(records,now=Date.now()){
  const enriched=records.map(r=>{
    let a=null;try{if(r.assessment_json)a=JSON.parse(r.assessment_json)}catch{}
    if(a&&r.assessed_at)a.assessed_at=r.assessed_at;
    const {assessment_json,assessed_at,...clean}=r;
    return {...clean,intelligence:evaluateOpportunity(clean,a,now)};
  });
  const sort=(a,b)=>(b.intelligence.score??-1)-(a.intelligence.score??-1)||newest(a,b)||a.id.localeCompare(b.id);
  const active=enriched.filter(r=>r.status==="new");
  const shortlist=active.filter(r=>r.intelligence.verdict==="review").sort(sort).slice(0,5);
  const urgency=r=>r.intelligence.deadline_at&&Date.parse(r.intelligence.deadline_at)>now&&Date.parse(r.intelligence.deadline_at)-now<=7*86400000?Date.parse(r.intelligence.deadline_at):Infinity;
  const verification=active.filter(r=>r.intelligence.verdict==="verify").sort((a,b)=>urgency(a)-urgency(b)||sort(a,b)).slice(0,5);
  const counts={review:0,verify:0,excluded:0,unassessed:0};
  for(const r of active){counts[r.intelligence.verdict]++;if(r.intelligence.score===null)counts.unassessed++}
  const research=active.filter(r=>{
    const i=r.intelligence;
    if(i.availability==="closed"||i.deadline_at&&Date.parse(i.deadline_at)<=now)return false;
    return !i.assessed_at||now-Date.parse(i.assessed_at)>(i.verdict==="review"?ASSESSMENT_TTL:24*60*60*1000)
  }).sort((a,b)=>{
    const aAt=a.intelligence.assessed_at?Date.parse(a.intelligence.assessed_at):0,bAt=b.intelligence.assessed_at?Date.parse(b.intelligence.assessed_at):0;
    return aAt-bAt||sort(a,b)
  }).slice(0,8);
  return {records:enriched,intelligence:{version:"1.3",computed_at:new Date(now).toISOString(),counts,shortlist:shortlist.map(r=>r.id),verification_queue:verification.map(r=>r.id),assessment_queue:research.map(r=>r.id),weights:FACTORS,threshold:60,source_freshness_hours:72}};
}
const ratingSchema={type:"object",additionalProperties:false,required:["rating","reason"],properties:{rating:{type:"integer",minimum:-1,maximum:5,description:"-1 unknown; 0 documented adverse; 1 weak; 2 limited; 3 adequate; 4 strong; 5 exceptional. High competition and high costs get LOW ratings."},reason:{type:"string",description:"Source-grounded observation or explicitly labeled uncertainty."}}};
const assessmentSchema={type:"object",additionalProperties:false,required:["id","source_access","availability","scope","acquisition","risk","evidence_url","evidence_summary","risk_reason","deadline_at","next_action","ratings"],properties:{
  id:{type:"string",description:"Existing opportunity ID from inbox; do not invent IDs."},
  source_access:{type:"string",enum:enums.source_access},
  availability:{type:"string",enum:enums.availability,description:"Open only if explicitly supported by a current solicitation or an upcoming verified submission deadline. An indexed marketplace listing alone is unknown."},
  scope:{type:"string",enum:enums.scope},
  acquisition:{type:"string",enum:enums.acquisition,description:"Free only if the application route requires no purchase or subscription; unknown if not verified."},
  risk:{type:"string",enum:enums.risk},
  evidence_url:{type:"string",description:"Public HTTPS source used to assess; empty only when source unavailable."},
  evidence_summary:{type:"string",description:"Paraphrase concrete facts and uncertainty; do not invent."},
  risk_reason:{type:"string",description:"Explain risk or state no specific concerning evidence was observed; do not imply verified legitimacy."},
  deadline_at:{type:"string",description:"Explicit published submission deadline as ISO datetime with timezone, or empty string. Do not infer deadline."},
  next_action:{type:"string",description:"A specific human verification action, never an automatic application or message."},
  ratings:{type:"object",additionalProperties:false,required:FACTORS.map(f=>f.key),properties:Object.fromEntries(FACTORS.map(f=>[f.key,ratingSchema]))}
}};
export const batchAssessmentSchema={type:"object",additionalProperties:false,required:["run_id","summary","assessments"],properties:{run_id:{type:"string"},summary:{type:"string"},assessments:{type:"array",minItems:1,maxItems:ASSESSMENT_MAX,items:assessmentSchema}}};
