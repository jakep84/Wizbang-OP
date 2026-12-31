const test=require("node:test"),assert=require("node:assert/strict"),D=require("../apps/opportunity-engine/discovery-core.js");
test("Overpass query is bounded and rejects invalid inputs",()=>{
 const q=D.buildOverpass({lat:38.846,lon:-77.306,radius:5000,type:"agencies"});
 assert.match(q,/out center 20;/);assert.match(q,/\["office"="it"\]/);
 assert.throws(()=>D.buildOverpass({lat:91,lon:0,radius:5000,type:"agencies"}));
 assert.throws(()=>D.buildOverpass({lat:0,lon:0,radius:100000,type:"agencies"}));
});
test("map results are explicitly unqualified, deduplicated and sanitized",()=>{
 const records=D.parseOverpass({elements:[{type:"node",id:1,tags:{name:"Agency A",website:"https://example.com"}},{type:"node",id:1,tags:{name:"Agency A"}},{type:"node",id:2,tags:{name:"Agency B",website:"javascript:alert(1)"}},{type:"node",id:3,tags:{}}]},"agencies","Fairfax");
 assert.equal(records.length,2);assert.equal(records[0].evidenceScore,0);assert.equal(records[0].evidence,"");assert.match(records[0].notes,/not evidence/);assert.equal(records[1].website,"");
});
test("GitHub query excludes PRs, limits range and escapes custom terms",()=>{
 const q=D.buildIssueQuery({mode:"bounty",keywords:"React repo:secret/test",days:90,now:new Date("2026-12-31T00:00:00Z")});
 assert.match(q,/is:issue is:open label:bounty/);assert.match(q,/created:>=2026-10-02/);assert.doesNotMatch(q,/repo:/);assert.throws(()=>D.buildIssueQuery({mode:"x",days:90}));
});
test("GitHub issue listings distinguish potential payment from open-source help",()=>{
 const rs=D.parseIssues({items:[{id:2,state:"open",title:"Fix bug",labels:[{name:"bounty"}],html_url:"https://github.com/a/b/issues/1"},{id:3,state:"open",title:"Help needed",labels:["help wanted"],html_url:"https://github.com/a/b/issues/2"},{id:4,state:"open",title:"PR",pull_request:{},html_url:"https://github.com/a/b/pull/3"}]});
 assert.equal(rs.length,2);assert.match(rs[0].signal,/Possible paid/);assert.match(rs[1].signal,/not necessarily paid/);assert.match(rs[0].notes,/No payment is guaranteed/);
});
test("dedupe uses stable source ID or normalized URL, ignores samples",()=>{
 const c={id:"osm:node/1",url:"https://www.openstreetmap.org/node/1"};
 assert(D.duplicate(c,[{sourceId:c.id}]));assert(D.duplicate(c,[{url:c.url+"/#foo"}]));assert(!D.duplicate(c,[{sourceId:c.id,sample:true}]));
});
test("saving a discovery result preserves source identity and low qualification",()=>{
 const [c]=D.parseOverpass({elements:[{type:"node",id:1,tags:{name:"Agency"}}]},"agencies","Fairfax");
 const l=D.leadFromCandidate(c,{"Software Rescue":1000});
 assert.equal(l.sourceId,c.id);assert.equal(l.stage,"New");assert.equal(l.value,1000);assert.equal(l.evidence,"");
});
