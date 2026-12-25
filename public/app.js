const $=id=>document.getElementById(id);
const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const state={notes:[],tasks:[]};const key='note-to-action-v1';let result=null,pending=false;
try{const data=JSON.parse(localStorage.getItem(key)||'null');if(data&&Array.isArray(data.tasks)&&Array.isArray(data.notes)){state.tasks=data.tasks;state.notes=data.notes;}}catch{}
function persist(){try{localStorage.setItem(key,JSON.stringify(state));}catch{$('message').textContent='Browser storage unavailable; changes remain in memory until reload.';}render();}
function option(label,value){const el=make('option',label);el.value=value;return el;}
function field(parent,label,value,type='text'){const box=make('label',label),input=make('input');input.type=type;input.value=value||'';box.append(input);parent.append(box);return input;}
function select(parent,label,value,choices){const box=make('label',label),input=make('select');for(const [v,l] of choices)input.append(option(l,v));input.value=value;box.append(input);parent.append(box);return input;}
function button(parent,label,fn,cls){const b=make('button',label,cls);b.type='button';b.addEventListener('click',fn);parent.append(b);return b;}
const priority=[['high','High'],['normal','Normal'],['low','Low']], statuses=[['todo','To do'],['doing','In progress'],['done','Done']];
const iso=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?s:'';
function editor(a,parent,showStatus=false){const grid=make('div',undefined,'task-grid');parent.append(grid);
 let task=field(grid,'Action',a.task),owner=field(grid,'Owner (optional)',a.owner),due=field(grid,'Due phrase from notes',a.due),date=field(grid,'Confirmed calendar deadline',a.date||iso(a.due),'date'),pri=select(grid,'Priority',a.priority,priority),status=showStatus?select(grid,'Status',a.status,statuses):null;
 return ()=>({task:task.value.trim(),owner:owner.value.trim()||null,due:due.value.trim()||null,date:date.value||null,priority:pri.value,status:status?.value||'todo',evidence:a.evidence});}
async function start(){const samples=await fetch('/samples.json').then(r=>r.json());samples.forEach((s,i)=>$('sample').append(option(s.title,i)));$('sample').addEventListener('change',()=>{if($('sample').value!=='')$('notes').value=samples[Number($('sample').value)].notes;});
 try{const status=await fetch('/api/status').then(r=>r.json());$('provider').textContent=status.mode==='mock'?'MOCK DEMO · fixed test responses, not live AI':status.configured?'AI ready · '+status.model:'AI setup needed · add your Groq API key locally';}catch{$('provider').textContent='Server unavailable';}render();}
// A request owns its exact input snapshot; invalidate earlier results before sending.
const draftControls=['analyze','sample','notes','consent','clear'];
$('analyze').addEventListener('click',async()=>{
 if(pending)return;
 const raw=$('notes').value;
 if(!$('consent').checked||!raw.trim()){$('message').textContent='Add a note and confirm consent first.';return;}
 pending=true;result=null;preview();$('preview').append(make('p','Waiting for this note’s analysis…','muted'));
 draftControls.forEach(id=>$(id).disabled=true);
 $('message').textContent='Analysing…';
 try{
  const r=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({notes:raw})}),d=await r.json();
  if(!r.ok)throw Error(d.error);
  result={...d,raw};preview();$('message').textContent='Review the extracted tasks before saving.';
 }catch(e){
  result=null;preview();$('preview').append(make('p','No current analysis. Retry when ready.','muted'));$('message').textContent=e.message;
 }finally{pending=false;draftControls.forEach(id=>$(id).disabled=false);}
});
function preview(){const p=$('preview');p.replaceChildren();if(!result)return;const reviewed=result;const summary=field(p,'Summary',result.summary);if(result.warnings.omitted||result.warnings.cleared)p.append(make('p','AI grounding warning: '+result.warnings.omitted+' ungrounded action(s) omitted, '+result.warnings.cleared+' unsupported field(s) cleared.','warn'));
 const readers=[];result.actions.forEach(a=>{const box=make('article',undefined,'task');p.append(box);const include=make('input');include.type='checkbox';include.checked=true;const label=make('label',' Save this action');label.prepend(include);box.append(label,make('p','Source: '+a.evidence,'quote'));readers.push({include,read:editor(a,box)});});
 if(!readers.length)p.append(make('p','No grounded actions were extracted. You can still save the summary.'));
 button(p,'Save reviewed note',()=>{if(pending||result!==reviewed)return;const chosen=readers.filter(x=>x.include.checked).map(x=>x.read());if(!summary.value.trim()||chosen.some(a=>!a.task)){$('message').textContent='Complete the summary and selected tasks.';return;}const id=crypto.randomUUID();state.notes.unshift({id,summary:summary.value.trim(),created:new Date().toISOString()});for(const a of chosen)state.tasks.unshift({...a,id:crypto.randomUUID(),noteId:id,created:Date.now()});result=null;p.replaceChildren(make('p','Reviewed note saved.','muted'));if($('notes').value===reviewed.raw){$('notes').value='';$('sample').value='';} $('consent').checked=false;persist();});}
function render(){const all=state.tasks;const stats=$('stats');stats.replaceChildren();for(const [label,n] of [['Open',all.filter(t=>t.status!=='done').length],['Done',all.filter(t=>t.status==='done').length],['High priority',all.filter(t=>t.status!=='done'&&t.priority==='high').length]]){const box=make('div',undefined,'stat');box.append(make('b',n),make('span',label));stats.append(box);}
 const q=$('search').value.toLowerCase(),status=$('filter').value,sort=$('sort').value;const rows=all.filter(t=>(status==='all'||t.status===status)&&((t.task||'')+' '+(t.owner||'')).toLowerCase().includes(q));const rank={high:0,normal:1,low:2};rows.sort((a,b)=>sort==='new'?b.created-a.created:sort==='due'?(a.date||'9999').localeCompare(b.date||'9999'):(rank[a.priority]-rank[b.priority])||b.created-a.created);
 const list=$('tasks');list.replaceChildren();if(!rows.length)list.append(make('p','No matching actions.','muted'));
 for(const a of rows){const box=make('article',undefined,'task '+(a.status==='done'?'done':''));box.append(make('h3',a.task),make('p',(a.owner||'Unassigned')+' · '+(a.date||a.due||'No deadline')+' · '+a.priority+' · '+a.status));const details=make('details'),head=make('summary','Edit details / check evidence');details.append(head,make('p',a.evidence,'quote'));const read=editor(a,details,true);button(details,'Save edits',()=>{const v=read();if(v.task){Object.assign(a,v);persist();}});box.append(details);button(box,a.status==='done'?'Reopen':'Mark done',()=>{a.status=a.status==='done'?'todo':'done';persist();});button(box,'Delete',()=>{if(confirm('Delete this action?')){state.tasks=all.filter(t=>t.id!==a.id);persist();}},'secondary');list.append(box);}
 const archive=$('archive');archive.replaceChildren();for(const note of state.notes){const box=make('article',undefined,'task');box.append(make('small',new Date(note.created).toLocaleDateString()),make('p',note.summary));archive.append(box);}if(!state.notes.length)archive.append(make('p','No saved summaries.','muted'));}
for(const id of ['filter','sort','search'])$(id).addEventListener('input',render);
$('clear').addEventListener('click',()=>{if(confirm('Delete all saved notes and tasks in this browser?')){state.notes=[];state.tasks=[];result=null;preview();$('preview').append(make('p','No current analysis.','muted'));persist();}});
start().catch(()=>{$('message').textContent='Could not load workspace.';});

