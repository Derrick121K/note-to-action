import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createApp } from '../server.mjs';
import { normalize } from '../analysis.mjs';
const samples=JSON.parse(await readFile(new URL('../public/samples.json',import.meta.url),'utf8'));
const responses=[
 {summary:'Prepare proposal and check mailbox.',actions:[
 {task:'Send proposal draft',evidence:'Aisha will send the draft by 2027-01-05.',owner:'Aisha',due:'2027-01-05',priority:'normal'},
 {task:'Review pricing',evidence:'Thabo must review pricing.',owner:'Thabo',due:null,priority:'normal'},
 {task:'Check support mailbox',evidence:'Urgent: check the support mailbox today.',owner:null,due:'today',priority:'high'}]},
 {summary:'Prepare slides and check accessibility.',actions:[{task:'Prepare slides',evidence:'Daniel to prepare slides on 2027-01-07.',owner:'Daniel',due:'2027-01-07',priority:'normal'},{task:'Check accessibility',evidence:'Need to check accessibility; nobody assigned yet.',owner:null,due:null,priority:'normal'}]},
 {summary:'Submit a sketch, unassigned.',actions:[{task:'Submit a design sketch',evidence:'Submit a new design sketch, deadline not decided.',owner:'Zanele',due:'2027-01-03',priority:'normal'}]}
];
let server,url;
before(async()=>{server=createApp(async notes=>responses[samples.findIndex(s=>s.notes===notes)]);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));url='http://127.0.0.1:'+server.address().port;});
after(()=>new Promise(resolve=>server.close(resolve)));
test('entry point serves app and fictional samples',async()=>{assert.match(await fetch(url).then(r=>r.text()),/Note to Action/);assert.equal((await fetch(url+'/api/status').then(r=>r.json())).mode,'mock');assert.equal((await fetch(url+'/samples.json').then(r=>r.json())).length,3);});
for(let i=0;i<samples.length;i++)test('fixture '+samples[i].title+' (mock, not model result)',async()=>{
 const response=await fetch(url+'/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({notes:samples[i].notes})});
 assert.equal(response.status,200);const d=await response.json();assert.equal(d.actions.length,[3,2,1][i]);if(i===2){assert.equal(d.actions[0].owner,null);assert.equal(d.actions[0].due,null);assert.equal(d.warnings.cleared,2);} if(i===0){assert.equal(d.actions[0].owner,'Aisha');assert.equal(d.actions[0].due,'2027-01-05');}
});
test('grounding omits fabricated quotes',()=>{const d=normalize({summary:'Test',actions:[{task:'Fake',evidence:'Fake quote',owner:null,due:null}]},'Real evidence');assert.equal(d.warnings.omitted,1);assert.equal(d.actions.length,0);});
test('rejects malformed AI schema',()=>assert.throws(()=>normalize({summary:'Test'},'Note')));
test('rejects empty note and nonlocal origin',async()=>{
 const req={method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({notes:''})};
 assert.equal((await fetch(url+'/api/analyze',req)).status,400);
 assert.equal((await fetch(url+'/api/analyze',{...req,headers:{...req.headers,Origin:'https://unrelated.example'}})).status,403);
});

