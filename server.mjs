import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { analyze, normalize } from './analysis.mjs';

const root = new URL('./public/', import.meta.url);
const assets = { '/': ['index.html','text/html; charset=utf-8'], '/app.js': ['app.js','text/javascript; charset=utf-8'], '/style.css': ['style.css','text/css; charset=utf-8'], '/samples.json': ['samples.json','application/json'] };
const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
function json(res,status,body){res.writeHead(status, {...headers, 'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body));}
export function createApp(provider=analyze){
 let busy=false;
 return http.createServer(async (req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');
   if(!/^(127\.0\.0\.1|localhost)(:[0-9]{1,5})?$/.test(req.headers.host||'')){json(res,403,{error:'Local host required'});return;}
   if(req.method==='GET'&&assets[url.pathname]){
    const [name,type]=assets[url.pathname];res.writeHead(200,{...headers,'Content-Type':type});res.end(await readFile(new URL(name,root)));return;
   }
   if(req.method==='GET'&&url.pathname==='/api/status'){json(res,200,{mode:provider===analyze?'live':'mock',configured:provider!==analyze||!!process.env.GROQ_API_KEY,model:process.env.GROQ_MODEL||'openai/gpt-oss-20b'});return;}
   if(req.method!=='POST'||url.pathname!=='/api/analyze'){json(res,404,{error:'Not found'});return;}
   // Local-only service. An unrelated website cannot submit cross-origin requests.
   if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host){json(res,403,{error:'Origin not allowed'});return;}
   if(!req.headers['content-type']?.startsWith('application/json')){json(res,415,{error:'JSON required'});return;}
   if(busy){json(res,429,{error:'Another note is being analyzed. Try again shortly.'});return;}
   busy=true;
   try{
    let size=0,parts=[];for await(const chunk of req){size+=chunk.length;if(size>40000){json(res,413,{error:'Note is too large'});return;}parts.push(chunk);}
    let b;try{b=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{json(res,400,{error:'Invalid JSON'});return;}
    const notes=b?.notes;if(typeof notes!=='string'||!notes.trim()||notes.length>12000){json(res,400,{error:'Paste between 1 and 12,000 characters.'});return;}
    const result=await provider(notes);json(res,200,normalize(result,notes));
   }catch(e){json(res,e.status||502,{error:e.publicMessage||'AI response unavailable or invalid. Your draft is still in the editor. Please retry.'});}
   finally{busy=false;}
  }catch{if(!res.headersSent)json(res,500,{error:'Unexpected server error'});}
 });
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const port=Number(process.env.PORT||3000);createApp().listen(port,'127.0.0.1',()=>console.log('Note to Action: http://127.0.0.1:'+port));
}

