/* The page itself. Talks, pictures and recordings of the voice are kept in this browser (IndexedDB) and nowhere else. */
import {SPLIT, plain, sentences as sents, seconds, fromStars, keywords, numbers, makeItem, spellOut, look as inspect, build, planFor, live, ACCEPT, RESCUE, EXAMPLE, CONTROL, GROUPS, autoStress, chooseWords} from "./engine.js";
const D={talks:{},rescue:RESCUE},$=s=>document.querySelector(s),main=$("#main");
const TABS=[["plan","Plan"],["say","Pronunciation"],["slide","Slides"],["qa","Questions"],["map","Big picture"],["run","Full run"],["talks","Talks"]];
const mem={get(k,d){try{const v=localStorage.getItem("tp_"+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem("tp_"+k,JSON.stringify(v))}catch(e){}}};
const S={tab:"talks",talk:null,slide:0,level:0,group:0,qa:0,edit:null};
const now=new Date(),iso=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
const T=()=>D.talks[S.talk];
const esc=t=>String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const mmss=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")};
const pic=s=>s.img?'<img class="slideimg" alt="Slide '+s.n+'" src="'+esc(s.img)+'">':'<div class="noimg"><div><div>'+esc(s.title)+'</div>'+(s.body&&s.body.length?'<ul>'+s.body.map(x=>"<li>"+esc(x.length>90?x.slice(0,90)+"…":x)+"</li>").join("")+"</ul>":"")+"</div></div>";

/* ---- storage */
const db=(()=>{let p=null;const open=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open("talk-practice",1);r.onupgradeneeded=()=>["talks","pictures","voice"].forEach(s=>r.result.createObjectStore(s));r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
  const run=async(store,mode,f)=>{const d=await open();return new Promise((res,rej)=>{const tx=d.transaction(store,mode),q=f(tx.objectStore(store));tx.oncomplete=()=>res(q&&q.result);tx.onerror=tx.onabort=()=>rej(tx.error||new Error("This browser could not store the talk. Is private browsing on, or is the storage full?"))})};
  return{get:(s,k)=>run(s,"readonly",o=>o.get(k)),put:(s,k,v)=>run(s,"readwrite",o=>o.put(v,k)),all:s=>run(s,"readonly",o=>o.getAll()),del:(s,k)=>run(s,"readwrite",o=>o.delete(k))}})();
const pack=async b=>({type:b.type,data:await b.arrayBuffer()}),unpack=v=>!v?null:v instanceof Blob?v:new Blob([v.data],{type:v.type});
const urls={};
const phone=matchMedia("(pointer:coarse)").matches&&Math.min(screen.width,screen.height)<820;
async function show(t){t.all=t.slides;for(const s of t.all){const k=t.id+"/"+s.n;if(!(k in urls)){const b=unpack(await db.get("pictures",k));urls[k]=b?URL.createObjectURL(b):""}s.img=urls[k]}t.slides=t.all.filter(s=>!s.skip);D.talks[t.id]=t;return t}
const bare=t=>{const c=JSON.parse(JSON.stringify(Object.assign({},t,{slides:t.all||t.slides})));delete c.all;c.slides.forEach(s=>delete s.img);return c};
async function store(t){const c=bare(t);await db.put("talks",c.id,c);return show(c)}
async function load(){D.talks={};for(const t of await db.all("talks"))await show(t)}
const order=()=>Object.values(D.talks).sort((a,b)=>(a.date||"9999").localeCompare(b.date||"9999"));
const tell=x=>{$("#job").textContent=x};
const line=(x,n)=>String(x).replace(/\s+/g," ").trim().slice(0,n);
const ACT={
  slide(t,d){const s=t.slides.find(x=>x.n===d.n);if("script"in d){s.en=fromStars(d.script,s.en);s.sec=seconds(s.en)}if("msg"in d)s.msg=line(d.msg,400);if("keys"in d)s.keys=line(d.keys,400)||keywords(s.en);if("skip"in d)s.skip=d.skip;t.numbers=numbers(live(t))},
  qa(t,d){t.qa=d.qa.filter(q=>q[0].trim()).map(q=>[line(q[0],400),line(q[1],2000),q[2]||""])},
  control(t,d){t.control=d.control.map(c=>[c[0],c[1],line(c[2],1200)])},
  async word(t,d){const w=line(d.word,60);if(d.remove){t.words.forEach(g=>{g.items=g.items.filter(i=>i.w!==w)});return}
    let g=t.words.find(x=>x.group==="My words");if(!g){g={group:"My words",tip:"Words you added yourself.",items:[]};t.words.push(g)}if(w&&!t.words.some(x=>x.items.some(i=>i.w===w)))g.items.push(await makeItem(w,t.slides.flatMap(s=>sents(s.en)),phonemes))},
  settings(t,d){t.name=line(d.name,60)||t.name;t.limit=d.limit;if(d.date!==t.date){t.date=d.date;t.plan=planFor(d.date,live(t).length)}}};
async function change(path,d){try{const t=bare(T());await ACT[path](t,d);await store(t);S.edit=null;render()}catch(e){alert("That did not work: "+(e&&e.message||"please try again."))}}
let importing=false;

/* ---- the marked script: stressed words, short and long pauses, clicks */
function marked(en){let k=0;
  return en.split("\n").map(p=>'<p class="say">'+p.split(SPLIT).filter(Boolean).map(x=>'<span class="sent" data-sent="'+(k++)+'">'+esc(x
    .replace(/([.?!])(["”]?)(?=\s|$|\})/g,"$1$2\u0002").replace(/([,;:])(?=\s)/g,"$1\u0001"))
    .replace(/\u0002/g,'<span class="p2">//</span>').replace(/\u0001/g,'<span class="p1">/</span>')
    .replace(/\{/g,"<b>").replace(/\}/g,"</b>")
    .replace(/\[click\]/g,'<span class="click">click</span>')+"</span>").join(" ")+"</p>").join("");
}

/* ---- model voice: the browser's own, or a natural one that is downloaded once (voice.js) */
let vo=mem.get("voice","browser"),playNo=0;const player=new Audio(),wait=ms=>new Promise(r=>setTimeout(r,ms));
let worker=null,callNo=0;const calls={};
function call(msg){if(!worker){worker=new Worker(new URL("./voice.js",import.meta.url),{type:"module"});
    worker.onmessage=e=>{const{id,value,error,progress}=e.data;if(progress!==undefined){tell(progress<100?"Downloading the natural voice, once: "+progress+"%":"Preparing the voice…");return}const c=calls[id];delete calls[id];if(c)error?c[1](new Error(error)):c[0](value)};
    worker.onerror=()=>{Object.values(calls).forEach(c=>c[1](new Error("The voice could not start.")));Object.keys(calls).forEach(k=>delete calls[k]);worker=null}}
  return new Promise((res,rej)=>{const id=++callNo;calls[id]=[res,rej];worker.postMessage(Object.assign({id},msg))})}
const phonemes=list=>call({kind:"phonemes",list});
const nkey=x=>x.replace(/\s+/g," ").trim(),VOICE={us:"af_heart",uk:"bf_emma"},SPEED={s:.95,slow:.8,w:.9},making={};
/* one sentence in the natural voice: kept once it is made */
function clip(x,kind){const k=[vo,kind,nkey(x)].join("|");if(!making[k])making[k]=(async()=>{const had=unpack(await db.get("voice",k));if(had)return had;
    const b=await call({kind:"speak",text:spellOut(nkey(x)),voice:VOICE[vo],speed:SPEED[kind]});tell("");pack(b).then(x=>db.put("voice",k,x)).catch(()=>{});return b})().finally(()=>setTimeout(()=>delete making[k],0));return making[k]}
function hush(){playNo++;player.pause();try{speechSynthesis.cancel()}catch(e){}document.querySelectorAll(".sent.now").forEach(x=>x.classList.remove("now"));const n=$("#shadow");if(n)n.textContent=""}
function playBlob(b){return new Promise(r=>{const u=URL.createObjectURL(b),end=ok=>{URL.revokeObjectURL(u);r(ok)};player.onended=()=>end(true);player.onerror=()=>end(false);player.src=u;player.play().catch(()=>end(false))})}
let awake=false;function wake(){if(awake)return;awake=true;const b=new ArrayBuffer(844),v=new DataView(b);[..."RIFF"].forEach((c,i)=>v.setUint8(i,c.charCodeAt(0)));v.setUint32(4,836,true);[..."WAVEfmt "].forEach((c,i)=>v.setUint8(8+i,c.charCodeAt(0)));v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);[..."data"].forEach((c,i)=>v.setUint8(36+i,c.charCodeAt(0)));v.setUint32(40,800,true);player.src=URL.createObjectURL(new Blob([b],{type:"audio/wav"}));player.play().catch(()=>{awake=false})}
let mute=false;
function robot(x,kind){return new Promise(r=>{const all=window.speechSynthesis?speechSynthesis.getVoices().filter(v=>v.localService&&/^en/i.test(v.lang)):[],v=["Ava","Zoe","Evan","Samantha","Daniel","Microsoft"].map(n=>all.find(v=>v.name.startsWith(n)&&/US|GB/.test(v.lang))).find(Boolean)||all[0];
  if(!v){if(!mute){mute=true;alert("This browser has no English voice of its own. Choose a natural voice at the top right.")}return r()}
  const u=new SpeechSynthesisUtterance(x);u.voice=v;u.lang=v.lang;u.rate=kind==="slow"?.7:.9;u.onend=u.onerror=()=>r();speechSynthesis.speak(u)})}
/* with the natural voice on, the sentences of a slide are made ready one by one */
let ready=0;function prepare(list){const me=++ready;if(vo!=="browser"&&mem.get("voiceok",false))(async()=>{for(const x of list){if(me!==ready||vo==="browser")return;try{await clip(x,"s")}catch(e){return}}})()}
async function chooseVoice(v){if(v!=="browser"&&!mem.get("voiceok",false)){let mb=90;try{mb=await call({kind:"size"})}catch(e){}
    if(!confirm("The natural voice is downloaded once, about "+mb+" MB, and then works on this device. Your text is not sent anywhere."+(phone?" On a phone it is slow.":"")+" Download it?")){render();return}mem.set("voiceok",true)}
  vo=v;mem.set("voice",vo);hush();render()}
async function playList(list,kind,opt){opt=opt||{};hush();const me=playNo,natural=vo!=="browser";if(natural)wake();
  for(let i=0;i<list.length;i++){if(me!==playNo)return;const n=(opt.from||0)+i;document.querySelectorAll(".sent.now").forEach(x=>x.classList.remove("now"));
    if(opt.mark){const el=document.querySelector('.sent[data-sent="'+n+'"]');if(el){el.classList.add("now");el.scrollIntoView({block:"nearest",behavior:"smooth"})}}
    const note=$("#shadow");if(opt.shadow&&note)note.textContent="Listen…";const t0=Date.now();
    if(natural){let b=null;try{if(!$("#job").textContent)tell("Preparing the voice…");b=await clip(list[i],kind);tell("")}catch(e){tell("");if(me===playNo){vo="browser";mem.set("voice",vo);$("#voice").value=vo;alert("The natural voice did not load, so the browser's voice is used. "+e.message)}}
      if(me!==playNo)return;if(i+1<list.length&&vo!=="browser")clip(list[i+1],kind).catch(()=>{});if(b){await playBlob(b)}else await robot(list[i],kind)}
    else await robot(list[i],kind);
    if(me!==playNo)return;
    if(opt.shadow){if(note)note.textContent="Your turn";await wait(Math.max(1500,(natural&&player.duration||(Date.now()-t0)/1000)*1300))}else await wait(natural?300:150)}
  if(me===playNo)hush()}
const speak=x=>playList(sents(x),"s");
const formsOf=w=>nkey(w.replace(/\(.*?\)/g,"").replace(/[\/·]/g,", "));
const real=w=>{const f=formsOf(w).split(",")[0].trim();return /^[A-Za-z’'-]+$/.test(f)?'https://youglish.com/pronounce/'+encodeURIComponent(f.toLowerCase())+'/english/'+(vo==="uk"?"uk":"us"):null};

/* ---- speech check: Chrome's on-device recognition only. If Chrome cannot do it on this computer, it stays off. */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;const SROPT={langs:["en-US"],processLocally:true};let srState="unknown";
async function srCheck(){try{if(phone||!SR||!("processLocally" in SR.prototype)||typeof SR.available!=="function"){srState="none";return}
  const a=await SR.available(SROPT);srState=a==="available"?"ready":(a==="downloadable"||a==="downloading")?"download":"none"}catch(e){srState="none"}}
async function srInstall(btn){btn.disabled=true;btn.textContent="Downloading…";try{await SR.install(SROPT)}catch(e){}await srCheck();render()}

/* ---- recorder */
const R={on:false,mr:null,chunks:[],t0:0,sr:null,text:"",tick:null,stream:null};
async function recStart(onTick){
  if(R.on)return true;if(R.busy)return false;R.busy=true;
  let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){alert("The microphone is not available. Please allow it for this page in your browser, and try again.");return false}finally{R.busy=false}
  R.stream=stream;R.chunks=[];R.text="";R.mr=new MediaRecorder(stream);R.mr.ondataavailable=e=>{if(e.data.size)R.chunks.push(e.data)};R.mr.start();
  R.on=true;R.t0=Date.now();R.tick=setInterval(()=>onTick&&onTick((Date.now()-R.t0)/1000),250);
  if(srState==="ready"){try{const r=new SR();r.processLocally=true;r.lang="en-US";r.continuous=true;r.interimResults=false;
    r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)R.text+=" "+e.results[i][0].transcript};
    r.onend=()=>{if(R.on)try{r.start()}catch(e){}};r.onerror=e=>{if(["not-allowed","service-not-allowed","language-not-supported"].includes(e.error)){R.sr=null;r.onend=null}};
    r.start();R.sr=r}catch(e){R.sr=null}}
  return true;
}
function recStop(){return new Promise(res=>{if(!R.on)return res(null);R.on=false;clearInterval(R.tick);const sec=(Date.now()-R.t0)/1000;
  if(R.sr)try{R.sr.stop()}catch(e){}
  R.mr.onstop=()=>{R.stream.getTracks().forEach(t=>t.stop());const b=new Blob(R.chunks,{type:R.mr.mimeType}),ext=/mp4|aac/.test(b.type)?".m4a":/ogg/.test(b.type)?".ogg":".webm";
    setTimeout(()=>res({url:URL.createObjectURL(b),sec,ext,text:R.text.trim()}),R.sr?900:0)};R.mr.stop()})}

/* ---- compare what was heard with the script */
const NUMW=new Set("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred minus point percent log first second third fourth fifth sixth seventh eighth sixteenth dollars".split(" "));
const STOP=new Set("the a an and or of to in on at for is are was were be it its we i you they he she this that these those with from by as so do does did have has had our your their not but if can will would how what who when where which there here then than into over out up us me my no one".split(" "));
const toks=t=>t.toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9\s]/g," ").split(/\s+/).filter(w=>w&&!/\d/.test(w)&&!NUMW.has(w));
function compare(script,heard){const a=toks(script),b=toks(heard),n=a.length,m=b.length;const d=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)d[i][j]=a[i]===b[j]?d[i+1][j+1]+1:Math.max(d[i+1][j],d[i][j+1]);
  const miss=[];let i=0,j=0;while(i<n){if(j<m&&a[i]===b[j]){i++;j++}else if(j>=m||d[i+1][j]>=d[i][j+1]){miss.push(a[i]);i++}else j++}
  const key=[...new Set(miss.filter(w=>w.length>3&&!STOP.has(w)))];
  const fill=(heard.toLowerCase().match(/\b(um+|uh+|er+|actually|basically|you know|kind of|like)\b/g)||[]).length;
  return {cover:n?Math.round(d[0][0]/n*100):0,miss:key,fill}}
function feedback(script,rec,heard){const w=plain(script).split(/\s+/).length;let h="";
  if(rec){const wpm=Math.round(w/rec.sec*60);const t=wpm>140?'<span class="bad">too fast, slow down</span>':wpm<85?'<span class="bad">a bit slow, or long pauses</span>':'<span class="ok">good pace</span>';
    h+='<p class="num">Time <b>'+mmss(rec.sec)+'</b> · about '+wpm+' words a minute for the whole script · '+t+' (aim for 100–130)</p>'}
  if(heard){const c=compare(plain(script),heard);
    h+='<p>Matches the script: <b>'+c.cover+'%</b>'+(c.fill?' · filler words: '+c.fill:'')+'</p>';
    h+=c.miss.length?'<p>Words missed or misheard. Click one to hear its sentence:</p><div class="row">'+c.miss.slice(0,24).map(x=>'<button data-tts="'+esc(sents(script).find(q=>toks(q).includes(x))||x)+'">'+x+'</button>').join("")+'</div><p class="soft">If you used your own words, they will show up here too, and that is fine. This only shows what the computer heard; still listen to your recording.</p>':'<p class="ok">All key words heard.</p>'}
  return h}

/* ---- a recording box used on several pages */
function recBox(id,script){const s=srState==="ready"?"Chrome recognises your speech on this computer while you record. Nothing is sent out.":srState==="download"?'To let the computer check your pronunciation: <button data-srinstall>Download English speech pack (runs on this computer)</button>':"To check it, tap the box below and say it again with the dictation of your keyboard or computer, set to English. (Chrome on a computer can do this while you record.)";
  return '<div class="recbox" id="'+id+'"><div class="row"><button class="go" data-rec="'+id+'">● Record</button><span class="num soft" data-time></span></div><div data-out></div>'+
   (script?'<details style="margin-top:10px"><summary class="soft" style="cursor:pointer">Check my pronunciation</summary><p class="soft">'+s+'</p><textarea placeholder="What the computer heard appears here. You can also use dictation." data-heard></textarea><div class="row" style="margin-top:8px"><button data-check="'+id+'">Compare with the script</button></div><div data-fb></div></details>':"")+"</div>"}
const recScripts={};
async function toggleRec(id,btn){const box=document.getElementById(id);const time=box.querySelector("[data-time]"),out=box.querySelector("[data-out]");
  if(R.busy)return;if(!R.on){hush();time.textContent="Waiting for the microphone…";const ok=await recStart(s=>{time.textContent=mmss(s)});if(!ok)time.textContent="";if(ok){btn.classList.add("rec");btn.textContent="■ Stop"}return}
  const r=await recStop();btn.classList.remove("rec");btn.textContent="● Record again";if(!r)return;
  if(!document.body.contains(box))return;
  out.innerHTML='<p><audio controls src="'+r.url+'"></audio> <a href="'+r.url+'" download="'+id+"_"+iso+r.ext+'">Save recording</a></p>'+(recScripts[id]?feedback(recScripts[id],r,r.text):"");
  const ta=box.querySelector("[data-heard]");if(ta&&r.text){ta.value=r.text}}

/* ---- pages */
function plan(){const done=mem.get("done",{});const days=order().filter(t=>!t.date||t.date>=iso).flatMap(t=>t.plan.map(d=>Object.assign({talk:t},d))).sort((a,b)=>a.date.localeCompare(b.date));
  main.innerHTML='<h1>Your plan</h1><p class="soft">At most two sessions a day, 40 minutes each. Three rounds for every slide: script, keywords, picture only. Learn only the first sentence by heart; say the rest in your own words.</p>'+
  (days.map(d=>'<div class="card day'+(d.date===iso?" today":d.date<iso?" past":"")+'"><h3>'+esc(d.title)+'<span class="when">'+esc(d.talk.name)+' · '+d.min+(d.date===iso?" · today":"")+'</span></h3>'+
   d.tasks.map(([x,tab],i)=>{const k=(d.key||d.talk.id+d.date)+i;return '<label class="task'+(done[k]?" done":"")+'"><input type="checkbox" data-done="'+k+'"'+(done[k]?" checked":"")+'><span>'+esc(x)+'</span><button data-go="'+tab+'" data-talk="'+d.talk.id+'">Practise</button></label>'}).join("")+'</div>').join("")||'<div class="card">No talk is planned. Add one, with its date, under Talks.</div>')}

function say(){const groups=T().words.filter(g=>g.items.length),i=Math.min(S.group,groups.length-1),g=groups[i];
  const add='<div class="card"><div class="row"><input id="newword" placeholder="A word that is hard for you" aria-label="New word"><button data-addword>Add word</button></div></div>';
  if(!g){main.innerHTML='<h1>Pronunciation</h1><p class="soft">No words yet. They come from the script; you can also add your own.</p>'+add;return}
  main.innerHTML='<h1>Pronunciation</h1><p class="soft">Listen once, repeat slowly three times, then say it in the sentence. Stress the part in orange capitals.</p>'+
  '<div class="row" style="margin:14px 0">'+groups.map((x,j)=>'<button data-group="'+j+'" class="'+(j===i?"on":"")+'">'+esc(x.group)+'</button>').join("")+'</div>'+
  '<div class="note">'+esc(g.tip)+'</div><div class="card">'+g.items.map(w=>'<div class="word"><div><div class="w">'+esc(w.w)+'</div><div class="i">/'+esc(w.ipa)+'/</div></div><div><div class="s">'+esc(w.say)+'</div><div>'+esc(w.ex)+'</div><div class="soft">'+esc(w.tip)+'</div></div><div class="row"><button data-ttsw="'+esc(w.w)+'">Listen</button>'+(w.ex?'<button data-ttsslow="'+esc(w.ex)+'">Slow sentence</button>':"")+(g.group!=="Names"&&real(w.w)?'<a class="link" target="_blank" rel="noopener noreferrer" href="'+real(w.w)+'">Real people ↗</a>':"")+'<button class="small" data-delword="'+esc(w.w)+'" aria-label="Remove '+esc(w.w)+'" title="Remove">×</button></div></div>').join("")+'</div>'+add+
  '<h2>Record yourself</h2><div class="card">'+recBox("word_"+i)+'<p class="soft">Read the group from top to bottom, then compare with the model voice.</p></div>'}

const stars=en=>en.replace(/[{}]/g,"*");
function slide(){const sl=T().slides;if(!sl.length){main.innerHTML='<div class="card">This talk has no slides. Choose its slides under Talks.</div>';return}
  S.slide=Math.min(S.slide,sl.length-1);const s=sl[S.slide],lv=S.level,next=sl[S.slide+1],id="slide_"+S.talk+"_"+s.n,has=plain(s.en);recScripts[id]=has?s.en:null;
  const body=lv===0?(has?marked(s.en)+'<p class="soft" style="margin:0">'+(phone?"Tap":"Click")+' a sentence to hear it.</p>':'<p class="soft">No script yet. Click Edit to write it.</p>'):lv===1?'<p class="keys">'+esc(s.keys||"No keywords yet. Click Edit to write them.")+'</p>':'<p class="soft">Picture only. Use your own words. If you get stuck, say the one sentence of this slide.</p>';
  const edit='<label class="f">This slide in one sentence<input class="wide" id="e_msg" value="'+esc(s.msg)+'"></label><label class="f">Script. Put *stars* around a word to stress it, and [click] where you press the key.<textarea id="e_script" style="min-height:260px">'+esc(stars(s.en))+'</textarea></label><label class="f">Keywords<input class="wide" id="e_keys" value="'+esc(s.keys)+'"></label><div class="row"><button class="go" data-saveslide>Save</button><button data-canceledit>Cancel</button><button data-skip="'+s.n+'">Move to backup slides</button></div>';
  const first=next?(plain(next.en).split(SPLIT)[0]||next.title):"";
  main.innerHTML='<div class="row" style="margin-bottom:12px"><button data-slide="-1"'+(S.slide?"":" disabled")+'>← Back</button><button data-slide="1"'+(next?"":" disabled")+'>Next →</button><span class="soft">Slide '+s.n+' · '+esc(s.title)+' · target '+mmss(s.sec)+(s.clicks?' · '+s.clicks+(s.clicks>1?' clicks':' click'):"")+'</span></div>'+
  '<div class="two"><div>'+pic(s)+'<div class="card"><div class="soft">This slide in one sentence</div><p class="msg">'+esc(s.msg)+'</p></div></div>'+
  '<div><div class="row">'+["1 Script","2 Keywords","3 Picture only"].map((x,i)=>'<button data-level="'+i+'" class="'+(i===lv&&S.edit!=="slide"?"on":"")+'">'+x+'</button>').join("")+(has?'<button data-ttsslide="1">Listen</button><button data-ttsslide="2">Shadow</button><button data-hush>Stop</button>':"")+'<button data-edit="slide" class="'+(S.edit==="slide"?"on":"")+'">Edit</button><span class="soft" id="shadow"></span></div>'+
  '<div class="card">'+(S.edit==="slide"?edit:body+(next?'<p class="soft" style="border-top:1px solid var(--line);padding-top:10px;margin:14px 0 0">First line of the next slide: <b style="color:var(--ink)">'+esc(first)+'</b></p>':""))+'</div><div class="card">'+recBox(id,!!has)+'</div></div></div>';if(has)prepare(sents(s.en))}

function qa(){const list=T().qa;S.qa=Math.max(0,Math.min(S.qa,list.length-1));const cur=list[S.qa],[q,a,sl]=cur||["","",""];const id="qa_"+S.talk+"_"+S.qa,ed=S.edit==="qa"||S.edit==="qanew";
  const form='<label class="f">Question<input class="wide" id="e_q" value="'+(S.edit==="qanew"?"":esc(q))+'"></label><label class="f">Your best answer<textarea id="e_a">'+(S.edit==="qanew"?"":esc(a))+'</textarea></label><div class="row"><button class="go" data-saveqa>Save</button><button data-canceledit>Cancel</button>'+(S.edit==="qa"?'<button data-delqa>Delete question</button>':"")+'</div>';
  main.innerHTML='<h1>Questions</h1><p class="soft">Think for 5 seconds, speak for 30: one sentence to answer, one reason, stop.</p><div class="row" style="margin:12px 0">'+(list.length>1?'<button class="go" data-qrand>Next question</button>':"")+'<span class="soft num">'+(list.length?(S.qa+1)+' of '+list.length:"No questions yet")+'</span><button data-edit="qanew" style="margin-left:auto">Add a question</button></div>'+
  (ed?'<div class="card">'+form+'</div>':cur?'<div class="card"><p class="msg">'+esc(q)+'</p><div class="row" style="margin-top:12px"><button data-tts="'+esc(q)+'">Hear the question</button><button data-qa-show>Show the answer</button><button data-edit="qa">Edit</button></div><div id="ans" hidden>'+(a?'<p class="say" style="margin-top:14px">'+esc(a)+'</p><button data-tts="'+esc(a)+'">Listen</button>':'<p class="soft">No answer yet. Say it first, then write your best version with Edit.</p>')+(sl?'<p class="soft">You can go to slide '+esc(sl)+'</p>':"")+'</div></div><div class="card">'+recBox(id)+'</div>':"")+
  '<h2>Rescue lines</h2><div class="card"><table>'+D.rescue.map(([w,e])=>'<tr><td style="white-space:nowrap">'+esc(w)+'</td><td><b>'+esc(e)+'</b></td><td>'+(/¿/.test(e)?"":'<button data-tts="'+esc(e.replace(/…/g,""))+'">Listen</button>')+'</td></tr>').join("")+'</table></div>'}

function map(){const t=T();
  main.innerHTML='<h1>Big picture</h1><p class="soft">No slides. Answer in order. Together the answers are a 60 to 90 second introduction. Once you can do this, you can recover from any interruption.</p>'+
  t.control.map(([l,q,a],i)=>'<details class="card"'+(S.edit==="map"+i?" open":"")+'><summary style="cursor:pointer"><span class="soft">'+esc(l)+'</span> · <b>'+esc(q)+'</b></summary>'+(S.edit==="map"+i?'<textarea id="e_map" style="margin:12px 0">'+esc(a)+'</textarea><div class="row"><button class="go" data-savemap="'+i+'">Save</button><button data-canceledit>Cancel</button></div>':(a?'<p class="say" style="margin:12px 0 4px">'+esc(a)+'</p>':'<p class="soft">No answer yet. Say it first, then write one or two short sentences.</p>')+'<div class="row">'+(a?'<button data-tts="'+esc(a)+'">Listen</button>':"")+'<button data-edit="map'+i+'">Edit</button></div>')+'</details>').join("")+
  '<h2>Record it: the whole project in 60 to 90 seconds</h2><div class="card">'+recBox("map_"+S.talk)+'</div>'+(t.numbers.length?'<h2>Numbers to know by heart</h2><p class="soft">See the number, say what it means, then check.</p><div class="card"><table>'+
  t.numbers.map(([n,m])=>'<tr><td class="num" style="font-size:22px;font-weight:650;white-space:nowrap">'+esc(n)+'</td><td><button data-flip="'+esc(m)+'">Check</button></td></tr>').join("")+'</table></div>':"")}

/* ---- talks: drop files, see what was recognised, build */
const N={files:[],stage:null,busy:false,edit:null,form:{}};
const day=x=>{if(!x)return"no date";const d=new Date(x+"T12:00");return isNaN(d)?x:d.toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short",year:d.getFullYear()===now.getFullYear()?undefined:"numeric"})};
const pl=(n,w)=>n+" "+w+(n===1?"":"s");
function fields(name,date,limit,pre){return '<div class="fields"><label class="f">Name<input '+pre+'="name" size="38" value="'+esc(name)+'"></label><label class="f">Date<input '+pre+'="date" type="date" value="'+esc(date)+'"></label><label class="f">Time limit, minutes<input '+pre+'="limit" type="number" min="0" max="240" style="width:110px" value="'+(limit||"")+'"></label></div>'}
function review(){const s=N.stage,f=N.form,v=(k,x)=>k in f?f[k]:x,old=s.old;
  return '<div class="card"><h3 style="margin:0 0 12px">'+(s.ok?"Found":"Almost there")+'</h3><div class="row">'+s.files.map(x=>'<span class="chip">'+(x.kind==="slides"?"Slides":"Script")+': <b>'+esc(x.name)+'</b><button class="small" data-unfile="'+esc(x.name)+'" aria-label="Remove '+esc(x.name)+'">×</button></span>').join("")+'<button class="small" data-pick>Add a file</button></div>'+
  (s.ok?'<p>'+pl(s.slides,"slide")+(s.backup?' and '+pl(s.backup,"backup slide"):"")+' · '+(s.scripted?'script for '+s.scripted+', from '+esc(s.source)+' · about '+(s.minutes<1?"1 minute":pl(Math.round(s.minutes),"minute")):esc(s.source||"no script yet"))+'</p>':"")+
  s.warn.map(x=>'<div class="note">'+esc(x)+'</div>').join("")+
  (s.ok&&!s.pictures&&!old?'<div class="note">To see your slides here, add a PDF of them too: in PowerPoint, choose File, then Export or Save as, and PDF. Without it, you see the text of each slide.</div>':"")+
  (s.ok?fields(v("name",old?old.name:s.name),v("date",s.date||(old?old.date:"")),v("limit",old?old.limit||s.limit:s.limit),"data-n")+
   '<div class="row">'+(old?'<button class="go" data-build="'+old.id+'">Update '+esc(old.name)+'</button><button data-build="new">Add as a new talk</button>':'<button class="go" data-build="new">Build the practice</button>')+'<button data-unstage>Cancel</button></div>'+(old?'<p class="soft" style="margin:10px 0 0">Updating keeps your answers and your plan. If these files contain a script, it replaces the old one wherever the words differ.</p>':"")+
   (s.scripted?'<details style="margin-top:12px"><summary class="soft" style="cursor:pointer">See which text goes with which slide</summary><table>'+s.marks.map(([x,skip])=>'<tr><td class="num">'+x.i+'</td><td>'+esc(x.title)+(skip?' <span class="soft">(backup)</span>':"")+'</td><td class="soft">'+(x.en?esc(x.en.replace(/\n/g," ").slice(0,110))+"…":"no script")+'</td></tr>').join("")+'</table></details>':""):'<button data-unstage>Cancel</button>')+'</div>'}
function talks(){const any=order().length;
  main.innerHTML=(any?'<h1>Talks</h1>':'<h1 class="hero">Practise your talk in English</h1><p class="lede">Add your slides and script. You get a script with stress and pauses marked, the words that are hard to say, a voice to repeat after, likely questions, and timed, recorded full runs.</p>')+
  (importing?'<div class="drop"><h3>Building your practice…</h3><p class="soft" style="margin:0" id="step">This takes a moment.</p></div>':N.busy?'<div class="drop"><h3>Looking through your files…</h3></div>':N.stage?review():
   '<div class="drop"><h3>'+(phone?"Add your slides and script":"Drop your slides and script here")+'</h3><p class="soft">PowerPoint or PDF, with a Word or text file if the script is not in the speaker notes.</p><button class="go" data-pick>Choose files</button> '+(any?"":'<button data-example>Try an example</button>')+'<p class="soft" style="margin:16px 0 0">Your files stay in this browser. Nothing is uploaded.</p></div>')+
  (any?'<h2>Your talks</h2><div class="card">'+order().map(t=>N.edit===t.id?'<div class="item" data-card="'+t.id+'"><div>'+fields(t.name,t.date,t.limit,"data-f")+'<div class="row"><button class="go" data-savetalk="'+t.id+'">Save</button><button data-edittalk="">Cancel</button><button data-remove="'+t.id+'">Delete</button></div>'+
   (t.all.length>t.slides.length?'<details style="margin-top:12px"><summary class="soft" style="cursor:pointer">Backup slides</summary>'+t.all.filter(s=>s.skip).map(s=>'<div class="task"><span>'+s.n+' · '+esc(s.title)+'</span><button data-unskip="'+s.n+'" data-talk="'+t.id+'">Use in the talk</button></div>').join("")+'</details>':"")+'</div></div>':
   '<div class="item"><div><b>'+esc(t.name)+'</b><div class="soft">'+day(t.date)+' · '+pl(t.slides.length,"slide")+(t.limit?' · '+t.limit+' min':"")+'</div></div><button class="go" data-go="slide" data-talk="'+t.id+'">Practise</button><button data-edittalk="'+t.id+'">Edit</button></div>').join("")+'</div>':"")+'<input id="pick" type="file" multiple accept="'+ACCEPT.join(",")+'" hidden>'}
/* one deck, one PDF of the slides and one script at a time: a new file takes the place of the old one of its kind */
async function review2(files){N.busy=true;S.tab="talks";render();try{N.stage=files.length?await inspect(files,order().map(bare)):null;N.files=N.stage?N.stage.used:[]}catch(e){alert(e.message);if(!N.stage)N.files=[]}N.busy=false;if(!N.stage)N.form={};if(S.tab==="talks")render()}
function takeFiles(list){const files=[...list];if(!files.length||N.busy||importing)return;review2([...N.files.filter(f=>!files.some(x=>x.name===f.name)),...files])}
async function startBuild(update){const g=k=>document.querySelector('[data-n="'+k+'"]').value,opt={name:g("name").trim()||N.stage.name,date:g("date"),limit:+g("limit")||0,update:update?bare(D.talks[update]):null,taken:Object.keys(D.talks)},found=N.stage;
  importing=true;N.form={};N.stage=null;N.files=[];render();const say=x=>{const e=$("#step");if(e)e.textContent=x};
  try{const r=await build(found,opt,list=>Promise.race([phonemes(list),wait(45000).then(()=>{throw new Error("slow")})]),say);
    for(const[n,b]of Object.entries(r.pictures)){const k=r.talk.id+"/"+n;await db.put("pictures",k,await pack(b));if(urls[k])URL.revokeObjectURL(urls[k]);delete urls[k]}
    await store(r.talk);importing=false;S.talk=r.talk.id;S.slide=0;S.level=0;S.group=0;S.tab="slide";render();scrollTo(0,0);if(r.warn)alert(r.warn)}
  catch(e){importing=false;render();alert("That did not work: "+(e&&e.message||"please try again."))}}
async function example(){importing=true;render();const slides=EXAMPLE.slides.map(([title,x],i)=>{const en=autoStress(x);return{n:i+1,title,msg:title,keys:keywords(en),en,clicks:(x.match(/\[click\]/g)||[]).length,sec:seconds(en),skip:false,body:[]}});
  let words=GROUPS.map(([group,tip])=>({group,tip,items:[]}));try{words=await chooseWords(slides,list=>Promise.race([phonemes(list),wait(30000).then(()=>{throw new Error("slow")})]))}catch(e){}
  await store({id:"example",name:EXAMPLE.name,date:"",limit:3,created:iso,sources:[],slides,words,numbers:[],qa:EXAMPLE.qa.map(q=>[q[0],q[1],""]),control:CONTROL.map(([l,q],i)=>[l,q,EXAMPLE.control[i]||""]),plan:[]});
  importing=false;S.talk="example";S.slide=0;S.tab="slide";render();scrollTo(0,0)}
async function removeTalk(id){if(!confirm("Delete this talk from this browser? This cannot be undone."))return;for(const s of D.talks[id].all){await db.del("pictures",id+"/"+s.n);delete urls[id+"/"+s.n]}await db.del("talks",id);N.edit=null;await load();if(!T())S.talk=(order()[0]||{}).id;render()}

function run(){const t=T(),target=t.slides.reduce((a,s)=>a+s.sec,0);const hist=mem.get("hist_"+S.talk,[]);const h=hist[hist.length-1];
  main.innerHTML='<h1>Full run</h1><p class="soft">'+(phone?"Timed and recorded. Swipe, or use the arrows. Help shows the keywords, then the script. If you make a mistake, keep going.":"Full screen, timed and recorded. Space or → next, ← back, H for help (once: keywords, twice: script), Esc to finish. If you make a mistake, keep going.")+'</p>'+
  '<div class="card row"><div><div class="big num">'+mmss(target)+'</div><div class="soft">target time, '+t.slides.length+' slides'+(t.limit?" · limit "+t.limit+" min":"")+'</div></div><button class="go" style="margin-left:auto" data-stage>Start</button></div><div id="lastrun"></div>'+
  (h?'<h2>Last run</h2><div class="card"><table><tr><th>Slide</th><th>Target</th><th>Yours</th><th></th></tr>'+h.per.map((x,i)=>{const s=t.slides[i];if(!s)return"";const d=x-s.sec;return '<tr class="num"><td>'+s.n+' · '+esc(s.title)+'</td><td>'+mmss(s.sec)+'</td><td>'+mmss(x)+'</td><td>'+(x<1?'<span class="soft">skipped</span>':d>15?'<span class="bad">'+Math.round(d)+' s over</span>':d<-15?'<span class="bad">'+Math.round(-d)+' s under</span>':'<span class="ok">on time</span>')+'</td></tr>'}).join("")+'</table></div>':"")+
  (hist.length?'<h2>All runs</h2><div class="card"><table>'+hist.slice(-8).reverse().map(x=>'<tr class="num"><td>'+x.when+'</td><td>'+mmss(x.total)+'</td><td class="soft">help used: '+x.cues+'</td></tr>').join("")+'</table></div>':"")}

let ST=null;
async function stage(){hush();const t=T();if(!t.slides.length)return;const ok=await recStart(null);
  ST={i:0,per:t.slides.map(()=>0),t:Date.now(),t0:Date.now(),cue:0,cues:0,rec:ok,talk:S.talk};
  const el=document.createElement("div");el.className="stage";el.innerHTML='<img alt="Slide"><div class="noimg" hidden></div><div class="cue" hidden></div><div class="bar"><span class="num" data-t></span><span class="num" data-p></span><span class="soft" style="color:#9fb0c2" data-c></span><span style="margin-left:auto" class="row"><button data-sg="-1">←</button><button data-sg="1">→</button><button data-sg="h">Help'+(phone?"":" H")+'</button><button data-sg="x">Finish'+(phone?"":" Esc")+'</button></span></div>';
  document.body.appendChild(el);ST.el=el;stayOn();let x0=null,y0=0;el.addEventListener("touchstart",e=>{x0=e.touches.length===1&&!e.target.closest("button,.cue")?e.touches[0].clientX:null;y0=e.touches[0].clientY},{passive:true});el.addEventListener("touchend",e=>{if(x0===null||!ST)return;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;x0=null;if(Math.abs(dx)>50&&Math.abs(dx)>2*Math.abs(dy))step(dx<0?1:-1)},{passive:true});document.documentElement.requestFullscreen?.().catch(()=>{});draw();ST.tick=setInterval(clock,250)}
function clock(){const t=D.talks[ST.talk],s=t.slides[ST.i],p=ST.per[ST.i]+(Date.now()-ST.t)/1000,e=ST.el;e.querySelector("[data-t]").textContent="Total "+mmss((Date.now()-ST.t0)/1000)+(t.limit?" / "+t.limit+":00":"");
  const x=e.querySelector("[data-p]");x.textContent="Slide "+mmss(p)+" / "+mmss(s.sec);x.style.color=p>s.sec+15?"#ff9d8f":"#fff"}
function draw(){const t=D.talks[ST.talk],s=t.slides[ST.i],e=ST.el;const im=e.querySelector("img"),no=e.querySelector(".noimg");im.hidden=!s.img;no.hidden=!!s.img;im.style.display=s.img?"":"none";no.style.display=s.img?"none":"";if(s.img)im.src=s.img;else no.textContent=s.title;e.querySelector("[data-c]").textContent=(ST.rec?"● Recording · ":"Not recording · ")+"slide "+s.n+(s.clicks?" · "+s.clicks+(s.clicks>1?" clicks":" click")+" on the real slide":"");
  const c=e.querySelector(".cue");c.hidden=!ST.cue;c.innerHTML=ST.cue===2&&plain(s.en)?marked(s.en):"<b>"+esc(s.msg)+"</b><br>"+esc(s.keys);clock()}
function step(d){const t=D.talks[ST.talk];const j=ST.i+d;if(j<0)return;ST.per[ST.i]+=(Date.now()-ST.t)/1000;ST.t=Date.now();if(j>=t.slides.length){finish();return}ST.i=j;if(ST.cue===1)ST.cue=0;draw()}
function cue(){ST.cue=(ST.cue+1)%3;if(ST.cue)ST.cues++;draw()}
let lock=null;async function stayOn(){try{lock=await navigator.wakeLock.request("screen")}catch(e){lock=null}}
document.addEventListener("visibilitychange",()=>{if(ST&&document.visibilityState==="visible")stayOn()});
let finishing=false;
async function finish(){if(finishing||!ST)return;finishing=true;const st=ST;st.per[st.i]+=(Date.now()-st.t)/1000;clearInterval(st.tick);if(lock){lock.release().catch(()=>{});lock=null}const total=(Date.now()-st.t0)/1000;st.el.remove();ST=null;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  const r=await recStop();const k="hist_"+st.talk,h=mem.get(k,[]);const d=new Date();h.push({when:(d.getMonth()+1)+"/"+d.getDate()+" "+d.getHours()+":"+String(d.getMinutes()).padStart(2,"0"),total,per:st.per,cues:st.cues});mem.set(k,h.slice(-30));
  finishing=false;S.tab="run";S.talk=st.talk;render();
  if(r){$("#lastrun").innerHTML='<div class="card"><p style="margin-top:0"><b>Your recording.</b> It is gone when you close the page, so save it if you want to keep it.</p><audio controls src="'+r.url+'" style="width:100%"></audio><p><a href="'+r.url+'" download="'+st.talk+"_"+iso+"_"+mmss(total).replace(":","m")+"s"+r.ext+'">Save recording</a></p><p class="soft">Listen for three things only: long pauses, unclear words, and lines that sound read aloud.</p></div>'}}

function render(){if(R.on&&!ST)recStop();if(!T())S.tab="talks";
  $("#tabs").innerHTML=!T()?'<b class="brand"><img src="assets/logo.svg" alt="" width="34" height="34">Talk Practice</b>':TABS.map(([k,l])=>'<button data-tab="'+k+'" class="'+(k===S.tab?"on":"")+'">'+l+'</button>').join("");
  $("#talk").innerHTML=order().map(t=>'<option value="'+t.id+'"'+(t.id===S.talk?" selected":"")+'>'+esc(t.name)+'</option>').join("");$("#voice").value=vo;
  $(".talks").style.display=T()?"":"none";$(".talks").style.visibility=S.tab==="plan"||S.tab==="talks"||!T()?"hidden":"visible";
  const on=$("#tabs .on");if(on){const r=$("#tabs");r.scrollLeft=on.offsetLeft-r.offsetLeft-(r.clientWidth-on.offsetWidth)/2}
  ({plan,say,slide,qa,map,run,talks})[S.tab]();if(T()){mem.set("last",S.talk);history.replaceState(null,"","#"+S.tab+"-"+S.talk)}else history.replaceState(null,"",location.pathname)}

document.addEventListener("click",async e=>{const q=e.target.closest("main .sent");if(q&&S.tab==="slide"){const n=+q.dataset.sent;playList([sents(T().slides[S.slide].en)[n]],"s",{mark:true,from:n});return}
  const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.tab){S.tab=d.tab;S.edit=null;hush();render();scrollTo(0,0)}
    else if(d.go){e.preventDefault();S.tab=d.go;S.talk=d.talk;S.slide=0;S.qa=0;S.group=0;S.edit=null;hush();render();scrollTo(0,0)}
  else if(d.group){S.group=+d.group;render()}
  else if(d.tts)speak(d.tts)
  else if(d.ttsw)playList([formsOf(d.ttsw)],"w")
  else if(d.ttsslow)playList(sents(d.ttsslow),"slow")
  else if(d.ttsslide)playList(sents(T().slides[S.slide].en),"s",{mark:true,shadow:d.ttsslide==="2"})
  else if("hush" in d)hush()
  else if(d.slide){S.slide+=+d.slide;S.level=0;S.edit=null;hush();render();scrollTo(0,0)}
  else if(d.level){S.level=+d.level;S.edit=null;hush();render()}
  else if(d.rec)toggleRec(d.rec,b)
  else if(d.check){const box=document.getElementById(d.check);const v=box.querySelector("[data-heard]").value;box.querySelector("[data-fb]").innerHTML=v.trim()?feedback(recScripts[d.check],null,v):'<p class="soft">The box is empty.</p>'}
  else if("srinstall" in d)srInstall(b)
  else if("qrand" in d){const n=T().qa.length;const seen=mem.get("qs_"+S.talk,[]);let pool=[...Array(n).keys()].filter(i=>!seen.includes(i)&&i!==S.qa);let s2=seen;if(!pool.length){pool=[...Array(n).keys()].filter(i=>i!==S.qa);s2=[]}S.qa=pool[Math.floor(Math.random()*pool.length)];mem.set("qs_"+S.talk,[...s2,S.qa]);render()}
  else if("qaShow" in d){$("#ans").hidden=!$("#ans").hidden}
  else if(d.flip){b.outerHTML='<span>'+d.flip+'</span>'}
  else if(d.edit){S.edit=S.edit===d.edit?null:d.edit;hush();render()}
  else if("canceledit" in d){S.edit=null;render()}
  else if("saveslide" in d)change("slide",{n:T().slides[S.slide].n,msg:$("#e_msg").value,keys:$("#e_keys").value,script:$("#e_script").value})
  else if(d.skip)change("slide",{n:+d.skip,skip:true})
  else if(d.unskip){S.talk=d.talk;change("slide",{n:+d.unskip,skip:false})}
  else if("saveqa" in d){const l=T().qa.map(x=>x.slice()),v=$("#e_q").value,w=$("#e_a").value;if(!v.trim())return;if(S.edit==="qanew"){l.push([v,w,""]);S.qa=l.length-1}else l[S.qa]=[v,w,l[S.qa][2]];change("qa",{qa:l})}
  else if("delqa" in d){if(confirm("Delete this question?"))change("qa",{qa:T().qa.filter((x,i)=>i!==S.qa)})}
  else if(d.savemap){const l=T().control.map(x=>x.slice());l[+d.savemap][2]=$("#e_map").value;change("control",{control:l})}
  else if("addword" in d){const v=$("#newword").value.trim();if(v){S.group=99;change("word",{word:v})}}
  else if(d.delword)change("word",{word:d.delword,remove:true})
  else if("pick" in d)$("#pick").click()
  else if(d.unfile)review2(N.files.filter(f=>f.name!==d.unfile))
  else if("unstage" in d){N.stage=null;N.files=[];N.form={};render()}
  else if(d.build)startBuild(d.build==="new"?"":d.build)
  else if("edittalk" in d){N.edit=d.edittalk||null;render()}
  else if(d.savetalk){const c=b.closest("[data-card]"),f=k=>c.querySelector('[data-f="'+k+'"]').value;S.talk=d.savetalk;N.edit=null;change("settings",{name:f("name"),date:f("date"),limit:+f("limit")||0})}
  else if(d.remove)removeTalk(d.remove)
  else if("example" in d)example()
  else if("stage" in d)stage()
  else if(d.sg){b.blur();d.sg==="x"?finish():d.sg==="h"?cue():step(+d.sg)}
});
document.addEventListener("input",e=>{const k=e.target.dataset?.n;if(k)N.form[k]=e.target.value});
const hasFiles=e=>e.dataTransfer&&[...e.dataTransfer.types].includes("Files");
addEventListener("dragover",e=>{if(hasFiles(e)){e.preventDefault();document.body.classList.add("drag");if(S.tab!=="talks"&&!ST&&!R.on){S.tab="talks";render()}}});
addEventListener("dragleave",e=>{if(!e.relatedTarget)document.body.classList.remove("drag")});
addEventListener("drop",e=>{if(hasFiles(e)){e.preventDefault();document.body.classList.remove("drag");if(!ST&&!R.on)takeFiles(e.dataTransfer.files)}});
document.addEventListener("change",e=>{if(e.target.id==="pick"){takeFiles(e.target.files);return}
  if(e.target.id==="voice"){chooseVoice(e.target.value);return}
  if(e.target.id==="talk"){S.talk=e.target.value;S.slide=0;S.qa=0;S.group=0;S.edit=null;hush();render();return}
  const k=e.target.dataset.done;if(!k)return;const x=mem.get("done",{});x[k]=e.target.checked;mem.set("done",x);e.target.closest(".task").classList.toggle("done",e.target.checked)});
document.addEventListener("keydown",e=>{if(e.target.id==="newword"&&e.key==="Enter"){document.querySelector("[data-addword]").click();return}if(!ST)return;if(e.key==="ArrowRight"||e.key===" "||e.key==="PageDown"){e.preventDefault();step(1)}else if(e.key==="ArrowLeft"||e.key==="PageUp"){e.preventDefault();step(-1)}else if(e.key==="h"||e.key==="H")cue();else if(e.key==="Escape")finish()});
document.addEventListener("fullscreenchange",()=>{if(ST&&!document.fullscreenElement&&ST.fs)finish();if(ST)ST.fs=!!document.fullscreenElement});
function fromHash(){const h=location.hash.slice(1).split("-");if(TABS.some(t=>t[0]===h[0]))S.tab=h[0];if(D.talks[h[1]])S.talk=h[1]}
window.addEventListener("hashchange",()=>{fromHash();render()});
(async()=>{try{await load()}catch(e){main.innerHTML='<div class="card">This browser does not allow the page to store anything, so it cannot keep your talks. Please leave private browsing, or allow storage for this site.</div>';return}
  const up=order().filter(t=>t.date>=iso),last=mem.get("last",null);S.talk=D.talks[last]?last:(up[0]||order().slice(-1)[0]||{}).id;if(T())S.tab=T().plan.length?"plan":"slide";fromHash();await Promise.race([srCheck(),wait(1500)]);render()})();
