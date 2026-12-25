const $=id=>document.getElementById(id);
const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const state={notes:[],tasks:[]};const key='note-to-action-v1';let result=null,pending=false;
try{const data=JSON.parse(localStorage.getItem(key)||'null');if(data&&Array.isArray(data.tasks)&&Array.isArray(data.notes)){state.tasks=data.tasks;state.notes=data.notes;}}catch{}
function persist(){try{localStorage.setItem(key,JSON.stringify(state));}catch{$('message').textContent='Browser storage unavailable; changes remain in memory until reload.';}render();}
function option(label,value){const el=make('option',label);el.value=value;return el;}
function field(parent,label,value,type='text'){const box=make('label',label),input=make(type==='textarea'?'textarea':'input');if(type==='textarea'){input.rows=3;input.className='summary-input';}else input.type=type;input.value=value||'';box.append(input);parent.append(box);return input;}
function select(parent,label,value,choices){const box=make('label',label),input=make('select');for(const [v,l] of choices)input.append(option(l,v));input.value=value;box.append(input);parent.append(box);return input;}
function button(parent,label,fn,cls){const b=make('button',label,cls);b.type='button';b.addEventListener('click',fn);parent.append(b);return b;}
const priority=[['high','High'],['normal','Normal'],['low','Low']], statuses=[['todo','To do'],['doing','In progress'],['done','Done']];
const iso=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?s:'';
function editor(a,parent,showStatus=false){const grid=make('div',undefined,'task-grid');parent.append(grid);
 let task=field(grid,'Action',a.task),owner=field(grid,'Owner (optional)',a.owner),due=field(grid,'Due phrase from notes',a.due),date=field(grid,'Confirmed calendar deadline',a.date||iso(a.due),'date'),pri=select(grid,'Priority',a.priority,priority),status=showStatus?select(grid,'Status',a.status,statuses):null;
 return ()=>({task:task.value.trim(),owner:owner.value.trim()||null,due:due.value.trim()||null,date:date.value||null,priority:pri.value,status:status?.value||'todo',evidence:a.evidence});}
function updateCount(){$('note-count').textContent=$('notes').value.length.toLocaleString()+' / 12,000';}
$('notes').addEventListener('input',updateCount);
function providerStatus(text,state){$('provider').textContent=text;$('provider').className='provider '+state;}
async function start(){render();updateCount();
 try{const status=await fetch('/api/status').then(r=>{if(!r.ok)throw Error();return r.json();});if(status.mode==='mock')providerStatus('MOCK DEMO · fixed test responses, not live AI','mock');else if(status.configured)providerStatus('AI configured · '+status.model,'ready');else providerStatus('AI setup needed · add your Groq API key locally','setup');}catch{providerStatus('Server unavailable','error');}
 try{const samples=await fetch('/samples.json').then(r=>{if(!r.ok)throw Error();return r.json();});samples.forEach((s,i)=>$('sample').append(option(s.title,i)));$('sample').addEventListener('change',()=>{if($('sample').value!=='')$('notes').value=samples[Number($('sample').value)].notes;updateCount();});}catch{$('message').textContent='Samples unavailable. You can still paste a note.';}}
// A request owns its exact input snapshot; invalidate earlier results before sending.
const draftControls=['analyze','sample','notes','consent','clear'];
$('analyze').addEventListener('click',async()=>{
 if(pending)return;
 const raw=$('notes').value;
 if(!$('consent').checked||!raw.trim()){$('message').textContent='Add a note and confirm consent first.';return;}
 pending=true;result=null;preview();const loading=make('div',undefined,'loading'),spinner=make('span',undefined,'spinner');spinner.setAttribute('aria-hidden','true');loading.append(spinner,make('span','Waiting for this note’s analysis…'));$('preview').append(loading);$('review').setAttribute('aria-busy','true');$('analyze').textContent='Analysing…';
 draftControls.forEach(id=>$(id).disabled=true);
 $('message').textContent='Analysing…';
 try{
  const r=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({notes:raw})}),d=await r.json();
  if(!r.ok)throw Error(d.error);
  result={...d,raw};preview();$('message').textContent='Review the extracted tasks before saving.';
 }catch(e){
  result=null;preview();$('preview').append(make('p','No current analysis. Retry when ready.','muted'));$('message').textContent=e.message;
 }finally{pending=false;draftControls.forEach(id=>$(id).disabled=false);$('review').removeAttribute('aria-busy');$('analyze').textContent='Analyse note ✦';}
});
function preview(){const p=$('preview');p.replaceChildren();if(!result)return;const reviewed=result;const summary=field(p,'Summary',result.summary,'textarea');if(result.warnings.omitted||result.warnings.cleared)p.append(make('p','AI grounding warning: '+result.warnings.omitted+' ungrounded action(s) omitted, '+result.warnings.cleared+' unsupported field(s) cleared.','warn'));
 p.append(make('strong',result.actions.length+' proposed action'+(result.actions.length===1?'':'s'),'review-caption'));const readers=[];result.actions.forEach(a=>{const box=make('article',undefined,'task');p.append(box);const include=make('input');include.type='checkbox';include.checked=true;const label=make('label',' Save this action');label.prepend(include);box.append(label,make('p','Source: '+a.evidence,'quote'));readers.push({include,read:editor(a,box)});});
 if(!readers.length)p.append(make('p','No grounded actions were extracted. You can still save the summary.'));
 button(p,'Save reviewed note',()=>{if(pending||result!==reviewed)return;const chosen=readers.filter(x=>x.include.checked).map(x=>x.read());if(!summary.value.trim()||chosen.some(a=>!a.task)){$('message').textContent='Complete the summary and selected tasks.';return;}const id=crypto.randomUUID();state.notes.unshift({id,summary:summary.value.trim(),created:new Date().toISOString()});for(const a of chosen)state.tasks.unshift({...a,id:crypto.randomUUID(),noteId:id,created:Date.now()});result=null;p.replaceChildren(make('p','Reviewed note saved.','muted'));if($('notes').value===reviewed.raw){$('notes').value='';$('sample').value='';} $('consent').checked=false;updateCount();$('message').textContent='Reviewed note saved to your action board.';persist();},'primary');}
function render(){const all=state.tasks;const stats=$('stats');stats.replaceChildren();const done=all.filter(t=>t.status==='done').length;for(const [label,n,icon] of [['Open',all.length-done,'↗'],['Done',done,'✓'],['High priority',all.filter(t=>t.status!=='done'&&t.priority==='high').length,'!']]){const box=make('div',undefined,'stat'),mark=make('i',icon);mark.setAttribute('aria-hidden','true');box.append(make('b',n),make('span',label),mark);stats.append(box);}$('progress').max=all.length||1;$('progress').value=done;$('progress-label').textContent=done+' of '+all.length+' completed';
 const q=$('search').value.toLowerCase(),status=$('filter').value,sort=$('sort').value;const rows=all.filter(t=>(status==='all'||t.status===status)&&((t.task||'')+' '+(t.owner||'')).toLowerCase().includes(q));const rank={high:0,normal:1,low:2};rows.sort((a,b)=>sort==='new'?b.created-a.created:sort==='due'?(a.date||'9999').localeCompare(b.date||'9999'):(rank[a.priority]-rank[b.priority])||b.created-a.created);
 const list=$('tasks');list.replaceChildren();$('task-count').textContent=rows.length;if(!rows.length)list.append(make('p',all.length?'No matching actions.':'No actions yet. Analyse a note, then save your reviewed suggestions.','muted'));
 for(const a of rows){const box=make('article',undefined,'task '+(a.status==='done'?'done':''));const meta=make('div',undefined,'task-meta');const safePriority=priority.find(([v])=>v===a.priority),safeStatus=statuses.find(([v])=>v===a.status);meta.append(make('span',a.owner||'Unassigned','task-badge'),make('span',a.date||a.due||'No deadline','task-badge'),make('span',(safePriority?.[1]||'Normal')+' priority','task-badge priority-'+(safePriority?.[0]||'normal')),make('span',safeStatus?.[1]||'To do','task-badge status-'+(safeStatus?.[0]||'todo')));box.append(make('h3',a.task),meta);const details=make('details'),head=make('summary','Edit details / check evidence');details.append(head,make('p',a.evidence,'quote'));const read=editor(a,details,true);button(details,'Save edits',()=>{const v=read();if(v.task){Object.assign(a,v);persist();}});box.append(details);const actions=make('div',undefined,'task-actions');box.append(actions);button(actions,a.status==='done'?'Reopen':'Mark done',()=>{a.status=a.status==='done'?'todo':'done';persist();});if(a.status==='todo')button(actions,'Start task',()=>{a.status='doing';persist();},'secondary');button(actions,'Delete',()=>{if(confirm('Delete this action?')){state.tasks=all.filter(t=>t.id!==a.id);persist();}},'secondary');list.append(box);}
 const archive=$('archive');archive.replaceChildren();$('archive-count').textContent=state.notes.length;for(const note of state.notes){const box=make('article',undefined,'task');box.append(make('small',new Date(note.created).toLocaleDateString()),make('p',note.summary));archive.append(box);}if(!state.notes.length)archive.append(make('p','No saved summaries.','muted'));}
for(const id of ['filter','sort','search'])$(id).addEventListener('input',render);
$('clear').addEventListener('click',()=>{if(confirm('Delete all saved notes and tasks in this browser?')){state.notes=[];state.tasks=[];result=null;preview();$('preview').append(make('p','No current analysis.','muted'));persist();}});
start().catch(()=>{$('message').textContent='Could not load workspace.';});

