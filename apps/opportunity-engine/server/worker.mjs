/* Site owner-private boundary is provided by Sites. No external API keys, no outgoing messages. */
const OFFER=["Technical Diagnostic","Software Rescue","Business Automation","Other"];
const CAT=["Project brief","Agency partnership","Bounty","Business need","Contract signal"];
const MAX=8;
const tidy=(v,n)=>typeof v==="string"?v.replace(/\s+/g," ").trim().slice(0,n):"";
function normalizeUrl(x){
  try{const u=new URL(x);if(u.protocol!=="https:"||u.username||u.password||!u.hostname.includes(".")||/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(u.hostname))return "";
    u.hash="";for(const k of [...u.searchParams.keys()])if(/^utm_|^ref$|^fbclid$|^gclid$/i.test(k))u.searchParams.delete(k);
    u.searchParams.sort();if(u.pathname.length>1)u.pathname=u.pathname.replace(/\/$/,"");return u.href;
  }catch{return ""}
}
export function cleanCandidate(x){
  if(!x||typeof x!=="object")throw Error("Invalid candidate.");
  const source_url=normalizeUrl(x.source_url);
  const title=tidy(x.title,180),source=tidy(x.source,100),evidence=tidy(x.evidence,1000),rationale=tidy(x.rationale,700),next_action=tidy(x.next_action,500);
  if(!source_url||!title||!source||evidence.length<15||!rationale||!next_action||!CAT.includes(x.category)||!OFFER.includes(x.offer))throw Error("Each record needs a public HTTPS source, concrete evidence, rationale, category, offer and next action.");
  return {identity:source_url,title,source_url,source,category:x.category,evidence,rationale,offer:x.offer,budget:tidy(x.budget,120),next_action};
}
export function validateScan(x){
  if(!x||typeof x!=="object"||!Array.isArray(x.candidates)||x.candidates.length>MAX||!/^[A-Za-z0-9_-]{8,100}$/.test(x.run_id||"")||!tidy(x.summary,800))throw Error("Provide run_id, summary and 0–8 candidates.");
  const unique=new Map();for(const c of x.candidates){const a=cleanCandidate(c);if(!unique.has(a.identity))unique.set(a.identity,a)}return {id:x.run_id,summary:tidy(x.summary,800),candidates:[...unique.values()]};
}
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
async function scan(db,payload){
  const s=validateScan(payload);
  const old=await db.prepare("SELECT * FROM scan_runs WHERE id=?").bind(s.id).first();
  if(old)return {ok:true,duplicateRun:true,...old};
  const now=new Date().toISOString();
  const inserts=s.candidates.map(c=>db.prepare("INSERT INTO opportunity_inbox (id,identity,title,source_url,source,category,evidence,rationale,offer,budget,next_action,first_seen,first_run_id,last_seen) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(identity) DO NOTHING").bind(crypto.randomUUID(),c.identity,c.title,c.source_url,c.source,c.category,c.evidence,c.rationale,c.offer,c.budget,c.next_action,now,s.id,now));
  const updates=s.candidates.map(c=>db.prepare("UPDATE opportunity_inbox SET title=?,source=?,category=?,evidence=?,rationale=?,offer=?,budget=?,next_action=?,last_seen=? WHERE identity=? AND last_seen<=?").bind(c.title,c.source,c.category,c.evidence,c.rationale,c.offer,c.budget,c.next_action,now,c.identity,now));
  // The run count uses first_seen, so a repeated payload cannot inflate new-record totals.
  const record=db.prepare("INSERT INTO scan_runs (id,ran_at,summary,candidate_count,added) SELECT ?,?,?,?,COUNT(*) FROM opportunity_inbox WHERE first_run_id=? ON CONFLICT(id) DO NOTHING").bind(s.id,now,s.summary,s.candidates.length,s.id);
  await db.batch([...inserts,...updates,record]);
  const run=await db.prepare("SELECT * FROM scan_runs WHERE id=?").bind(s.id).first();
  return {ok:true,run};
}
async function inbox(db){
  const [records,runs,counts]=await Promise.all([
    db.prepare("SELECT * FROM opportunity_inbox ORDER BY CASE status WHEN 'new' THEN 0 WHEN 'imported' THEN 1 ELSE 2 END,last_seen DESC LIMIT 160").all(),
    db.prepare("SELECT * FROM scan_runs ORDER BY ran_at DESC LIMIT 15").all(),
    db.prepare("SELECT status,COUNT(*) AS count FROM opportunity_inbox GROUP BY status").all()
  ]);
  return {records:records.results||[],runs:runs.results||[],counts:Object.fromEntries((counts.results||[]).map(x=>[x.status,x.count])),limit:160};
}
const candidateSchema={type:"object",additionalProperties:false,required:["title","source_url","source","category","evidence","rationale","offer","budget","next_action"],properties:{
  title:{type:"string"},source_url:{type:"string",description:"Exact public HTTPS source URL directly supporting this signal."},source:{type:"string"},category:{type:"string",enum:CAT},evidence:{type:"string",description:"Paraphrased factual evidence from the public source. Include uncertainty. Never invent demand."},rationale:{type:"string",description:"Why Wizbang might fit; scope, competition and budget caveats."},offer:{type:"string",enum:OFFER},budget:{type:"string",description:"Actual advertised budget or 'Not stated'. Never confuse with Wizbang offer price."},next_action:{type:"string",description:"Human review step or legitimate submission channel; never auto-send."}}};
const scanSchema={type:"object",additionalProperties:false,required:["run_id","summary","candidates"],properties:{run_id:{type:"string",description:"Unique stable run identifier, 8–100 letters/numbers/_/-"},summary:{type:"string"},candidates:{type:"array",maxItems:MAX,items:candidateSchema}}};
const tools=[{name:"get_opportunity_inbox",description:"Read the private Wizbang prospect inbox, recent scan history and status counts. No writes.",inputSchema:{type:"object",properties:{},additionalProperties:false},annotations:{readOnlyHint:true}},{name:"submit_opportunity_scan",description:"Persist researched public opportunity signals and a scan summary in the private Wizbang inbox. Idempotent run ID and deduplicated public source URLs. No outreach, bids, spending or qualification.",inputSchema:scanSchema,annotations:{readOnlyHint:false,idempotentHint:true,destructiveHint:false,openWorldHint:false}}];
async function readBody(req){const raw=await req.text();if(raw.length>100000)throw Error("Request too large.");return JSON.parse(raw)}
const rpc=(id,result)=>json({jsonrpc:"2.0",id,result});
async function mcp(req,db){
  const r=await readBody(req);
  if(!r||r.jsonrpc!=="2.0")return json({jsonrpc:"2.0",id:r?.id??null,error:{code:-32600,message:"Invalid request"}},400);
  const id=r.id??null;
  if(r.method==="server/discover")return rpc(id,{supportedVersions:["2026-07-28"],capabilities:{tools:{}}});
  if(r.method==="initialize")return rpc(id,{protocolVersion:r.params?.protocolVersion||"2025-03-26",capabilities:{tools:{}},serverInfo:{name:"Wizbang Opportunity Engine",version:"1.2.0"}});
  if(r.method.startsWith("notifications/"))return new Response(null,{status:202});
  if(r.method==="ping")return rpc(id,{});
  if(r.method==="tools/list")return rpc(id,{tools});
  if(r.method==="tools/call"){
    try{
      const name=r.params?.name,args=r.params?.arguments||{};
      const result=name==="get_opportunity_inbox"?await inbox(db):name==="submit_opportunity_scan"?await scan(db,args):null;
      if(!result)throw Error("Unknown tool.");
      return rpc(id,{content:[{type:"text",text:JSON.stringify(result)}],structuredContent:result});
    }catch(e){return rpc(id,{isError:true,content:[{type:"text",text:String(e.message||e).slice(0,500)}]})}
  }
  return json({jsonrpc:"2.0",id,error:{code:-32601,message:"Method not found"}});
}
export function makeWorker(assets){
  return {async fetch(req,env){
    const u=new URL(req.url),p=u.pathname;
    try{
      if(p==="/mcp"){if(req.method!=="POST")return new Response(null,{status:405,headers:{Allow:"POST"}});return await mcp(req,env.DB)}
      if(p==="/api/inbox"&&req.method==="GET")return json(await inbox(env.DB));
      // This server is deployed only behind verified owner-private Sites access.
      if(p==="/api/scan"&&req.method==="POST"){const origin=req.headers.get("origin");if(origin&&origin!==u.origin)return json({error:"Origin not permitted."},403);if(!req.headers.get("content-type")?.includes("application/json"))return json({error:"JSON required."},415);return json(await scan(env.DB,await readBody(req)));}
      if(p==="/api/inbox/status"&&req.method==="POST"){
        if(!req.headers.get("oai-authenticated-user-id"))return json({error:"Sign in to update status."},401);
        if(req.headers.get("origin")!==u.origin)return json({error:"Origin not permitted."},403);
        const a=await readBody(req);if(!a||!/^[-a-f0-9]{36}$/.test(a.id||"")||!["new","imported","dismissed"].includes(a.status))return json({error:"Invalid status request."},400);
        const result=await env.DB.prepare("UPDATE opportunity_inbox SET status=? WHERE id=?").bind(a.status,a.id).run();
        return json({ok:!!result.meta?.changes});
      }
      if(p.startsWith("/api/"))return json({error:"Not found"},404);
      const entry=assets[p==="/"?"/index.html":p];if(entry&&req.method==="GET")return new Response(entry.body,{headers:{"Content-Type":entry.type,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin"}});
      return new Response("Not found",{status:404});
    }catch(e){console.error("Opportunity Engine request failed",String(e.message||e).slice(0,400));return json({error:"Request failed. Check the input or try again."},400)}
  }};
}
