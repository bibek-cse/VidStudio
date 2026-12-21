import { toHinglish } from "./translit.js";

const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const byId = id => document.getElementById(id);
const val = id => byId(id).value;
const num = id => parseFloat(val(id));
const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
const fmt = t => Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
const make = (tag, label='',cls='') => {
  const el=document.createElement(tag); el.textContent=label; el.className=cls; return el;
};
const icons = {
  stars:'M10 3Q11 11 19 12Q11 13 10 21Q9 13 1 12Q9 11 10 3ZM19 2V8M16 5H22',
  cloud:'M7 18H6a5 5 0 0 1-1-10A7 7 0 0 1 18 9a4.5 4.5 0 0 1 0 9h-1M9 15l2 2 4-5',
  phone:'M7 2H17Q19 2 19 4V20Q19 22 17 22H7Q5 22 5 20V4Q5 2 7 2ZM11 19H13',
  export:'M4 13v6q0 2 2 2h12q2 0 2-2v-6M12 15V3M7 8l5-5 5 5',
  media:'M3 6Q3 4 5 4H19Q21 4 21 6V18Q21 20 19 20H5Q3 20 3 18ZM3 17l5-5 4 4 3-3 6 6M15 8a1.25 1.25 0 1 0 .01 0',
  cut:'M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 8l13 12M8 16L21 4',
  cc:'M4 4H20Q22 4 22 6V18Q22 20 20 20H4Q2 20 2 18V6Q2 4 4 4ZM10 10Q6 8 6 12T10 14M18 10Q14 8 14 12T18 14',
  sliders:'M3 6H7M11 6H21M3 12H14M18 12H21M3 18H8M12 18H21M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  music:'M9 18V5L20 3V16M9 9L20 7M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  expand:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
  undo:'M9 5L3 11L9 17M4 11h10q7 0 7 8',
  redo:'M15 5l6 6-6 6M20 11H10q-7 0-7 8',
  back:'M5 5V19M19 5L9 12L19 19Z',
  forward:'M19 5V19M5 5l10 7-10 7Z',
  play:'M7 4L20 12L7 20Z', pause:'M6 5H9V19H6ZM15 5H18V19H15Z',
  upload:'M4 15V20H20V15M12 3V15M6 9L12 3L18 9',
  link:'M10 14L14 10M8 11L5 14A4 4 0 0 0 11 20L14 17M10 7L13 4A4 4 0 0 1 19 10L16 13',
  arrow:'M4 12H20M13 5L20 12L13 19',
  wave:'M3 10V14M8 5V19M13 2V22M18 6V18M22 11V13',
  motion:'M3 5L11 12L3 19ZM12 5L20 12L12 19Z',
  focus:'M4 8V4H8M16 4H20V8M20 16V20H16M8 20H4V16M8 10h.1M16 10h.1M9 14q3 4 6 0',
  text:'M4 8V4H20V8M12 4V20M8 20H16',close:'M5 5L19 19M5 19L19 5',up:'M6 15L12 9L18 15'
};
function icon(key){
  return '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85" aria-hidden="true" fill="'+(['play','pause'].includes(key)?'currentColor':'none')+'"><path d="'+icons[key]+'"/></svg>';
}
all('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
function playState(button,on){
  button.innerHTML=icon(on?'pause':'play');
  button.setAttribute('aria-label',on?'Pause':'Play');
}
let toastTimer;
function toast(message){
  const el=$("#toast"); el.textContent=message;el.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3900);
}
const shell=$("#shell"),video=$("#video"),canvas=$("#canvas"),ctx=canvas.getContext("2d");
const W=720,H=1280,Y="#ffda44";
const S={loaded:false,exporting:false,name:"",cues:[],faces:[],reference:null,look:"",generation:0};
const trimStart=()=>clamp(num("trimStart")||0,0,video.duration||0);
const trimEnd=()=>clamp(Number.isFinite(num("trimEnd"))?num("trimEnd"):video.duration||0,0,video.duration||0);
const selectionOK=()=>S.loaded&&trimEnd()-trimStart()>.05;
const current=t=>S.cues.find(c=>t>=c.start&&t<c.end);
const activeMain=()=>$("#editor").hidden?$("#story"):$("#editor");
const mediaPath="icons/preview.mp4";

function openPage(id){
  const page=byId(id),main=page.closest("main");
  if(S.exporting)return;
  if(main.id==="editor")for(const frame of [$("#sourceEmbed"),$("#refEmbed")]){
    if(!frame.hidden&&frame.closest(".page")!==page){frame.hidden=true;frame.removeAttribute("src")}
  }
  main.querySelectorAll(".page").forEach(p=>p.hidden=p!==page);
  main.querySelectorAll(".rail button").forEach(b=>b.setAttribute('aria-pressed',b.dataset.page===id));
  main.querySelector(".panel").scrollTop=0;
  if(id==="output")timeline();
  if(id==="captions")renderCues();
  if(id==="scenePage")showScenes();
}
all("[data-page],[data-goto]").forEach(b=>b.onclick=()=>openPage(b.dataset.page||b.dataset.goto));
all(".page>h2").forEach(h=>{
  const b=make("button","","icon sheet");b.setAttribute('aria-label','Toggle taller controls');b.innerHTML=icon('up');
  b.onclick=()=>shell.classList.toggle('tall'); h.append(b);
});
all(".expand").forEach(b=>b.onclick=()=>{
  const big=shell.classList.toggle("big");
  all(".expand").forEach(x=>{x.innerHTML=icon(big?"close":"expand");x.setAttribute("aria-label",big?"Close large preview":"Expand preview")});
});
$("#compact").onclick=()=>$("#compact").setAttribute("aria-pressed",shell.classList.toggle("compact"));
$("#publish").onclick=()=>openPage($("#editor").hidden?"storyOut":"output");
all('label[role=button]').forEach(el=>el.onkeydown=e=>{
  if(e.key==="Enter"||e.key===" "){e.preventDefault();el.querySelector('input').click()}
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&shell.classList.contains('big'))activeMain().querySelector('.expand').click();
  if(e.target.matches("input,textarea,button,select,summary,[role=button]")||$("#setupDialog").open)return;
  const story=$("#editor").hidden;
  if(e.code==="Space"){e.preventDefault();$(story?"#watch":"#play").click()}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){
    e.preventDefault();$(story?e.shiftKey?"#storyRedo":"#storyUndo":e.shiftKey?"#redo":"#undo").click()
  }
});
const sites=[["Runway","runwayml.com"],["vidIQ","vidiq.com"],["WhisperX","github.com/m-bain/whisperX"],["FFmpeg","ffmpeg.org"],["Remotion","remotion.dev"],["ElevenLabs","elevenlabs.io"],["Pexels","www.pexels.com/videos/"],["YouTube Studio","studio.youtube.com"]];
for(const [name,url] of sites){
 const a=make("a",name);a.href="https://"+url;a.target="_blank";a.rel="noopener noreferrer";$("#external").append(a)
}
function outputs(){
  all(".page label input[type=range]").forEach(el=>{
    let out=el.parentNode.querySelector('output');
    if(!out){out=make('output');el.parentNode.append(out)}
    out.textContent=el.id.endsWith('Vol')?Math.round(el.value*100)+'%':el.value+(["pos","storyPos","pan","zoom"].includes(el.id)?'%':'')
  });
}
function clearLink(id){
  const el=byId(id);if(el.href)URL.revokeObjectURL(el.href);el.removeAttribute("href");el.hidden=true;
}
function save(blob, name){
 const a=make("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function historyFor(read,write,back,next){
  let past=[],future=[],last="",key="",stamp=0;
  function sync(){back.disabled=!past.length;next.disabled=!future.length}
  function reset(){past=[];future=[];key="";last=read();sync()}
  function commit(id=""){
    const now=read();if(now===last)return;
    if(!id||id!==key||Date.now()-stamp>850){past.push(last);if(past.length>30)past.shift()}
    key=id;stamp=Date.now();last=now;future=[];sync()
  }
  function restore(before,after){
   if(!before.length||S.exporting)return;
   after.push(last);last=before.pop();key="";write(JSON.parse(last));sync();
  }
  back.onclick=()=>restore(past,future);next.onclick=()=>restore(future,past);
  reset();return {commit,reset}
}
const settings="layout headline credit mark style typeface wpc size pos accent autoHi plate zoom punch pan grade trimStart trimEnd music musicVol voiceVol focusVoice duck resolution".split(" ");
const readSettings=()=>Object.fromEntries(settings.map(id=>[id,byId(id).type==="checkbox"?byId(id).checked:val(id)]));
const initial=readSettings();
function applySettings(data){
 for(const id of settings){
   if(!Object.hasOwn(data,id))continue;
   const el=byId(id),v=data[id];
   if(el.type==="checkbox")el.checked=v===true;
   else if(el.tagName==="SELECT"){if([...el.options].some(o=>o.value===String(v)))el.value=v}
   else el.value=String(v).slice(0,el.maxLength>0?el.maxLength:100);
 }
}
function snapshot(){
  return JSON.stringify({version:2,file:S.file?.name,settings:readSettings(),cues:S.cues,faces:S.faces,look:S.look,reference:S.reference});
}
const historyVideo=historyFor(snapshot, data=>{
  applySettings(data.settings);S.look=data.look;S.cues=data.cues;S.faces=data.faces;S.reference=data.reference;
  renderCues();changed();syncMusic();
},$("#undo"),$("#redo"));
function changed(key=""){
 clearLink("download");$("#exportProgress").hidden=true;
 outputs();timeline();draw();syncAudio();
 $("#clearTrack").hidden=!S.faces.length;
 $("#applyReference").disabled=!S.reference;
 all("[data-look]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.look===S.look));
 all("[data-color]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.color===val("accent")));
 historyVideo.commit(key)
}
const visual="layout style typeface wpc size pos accent zoom grade pan punch plate".split(" ");
for(const id of settings){
 byId(id).addEventListener("input",()=>{
   if(visual.includes(id))S.look="";
   if(id==="music")syncMusic();
   changed(id);
 });
}
$("#styleLooks").innerHTML=$("#looks").innerHTML;
const presets={
 cinematic:["fill","pop","head",3,62,69,"#ffde55",7,"cinema",50,true,false],
 spiritual:["fill","word","bold",3,54,69,"#ffd400",5,"warm",50,false,false],
 documentary:["card","line","head",5,46,65,"#ffde55",0,"cinema",50,false,true]
};
all("[data-look]").forEach(b=>b.onclick=()=>{
 S.look=b.dataset.look;applySettings(Object.fromEntries(visual.map((id,i)=>[id,presets[S.look][i]])));changed();
});
$("#resetLook").onclick=()=>{applySettings(Object.fromEntries(visual.map(k=>[k,initial[k]])));S.look="";changed()};
for(const color of ["#ffdc49","#66efc3","#65baff","#ff898b","#d5a6ff","#ffffff"]){
 const b=make("button");b.style.setProperty("--paint",color);b.dataset.color=color;b.setAttribute("aria-label","Highlight "+color);
 b.onclick=()=>{$("#accent").value=color;S.look="";changed()};$("#colors").insertBefore(b,$("#accent"))
}
$("#projectSave").onclick=()=>save(new Blob([snapshot()],{type:"application/json"}),"ShortsStudio.json");
$("#projectOpen").onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value="";
 try{
   if(f.size>4e6||!S.loaded)throw Error("Open a video first and choose an edits file under 4 MB.");
   const generation=S.generation,d=JSON.parse(await f.text());
   if(![1,2].includes(d.version)||!d.settings||!Array.isArray(d.cues)||generation!==S.generation)throw Error("Invalid project");
   if(d.file&&d.file!==S.file.name&&!confirm("This project uses a different filename. Apply to this clip?"))return;
   const cues=d.cues.slice(0,3000).filter(c=>Number.isFinite(c.start)&&Number.isFinite(c.end)&&c.start>=0&&c.end>c.start&&typeof c.text==="string"&&c.start<video.duration)
     .map(c=>({text:c.text.slice(0,300),start:c.start,end:Math.min(video.duration,c.end),words:Array.isArray(c.words)&&c.words.every(w=>typeof w?.text==="string"&&Number.isFinite(w.start)&&Number.isFinite(w.end))?c.words:undefined}));
   const faces=Array.isArray(d.faces)?d.faces.filter(p=>Number.isFinite(p?.t)&&Number.isFinite(p.x)&&p.x>=0&&p.x<=1&&Number.isFinite(p.y)&&p.y>=0&&p.y<=1).slice(0,400):[];
   applySettings({...initial,...d.settings});S.cues=cues;S.faces=faces;S.look=d.look||"";S.reference=d.reference||null;
   if(!selectionOK())applySettings({trimStart:0,trimEnd:""});
   video.currentTime=trimStart();renderCues();changed();syncMusic();toast("Edits restored");
 }catch{toast("Choose a valid ShortsStudio project under 4 MB with a video open.")}
};

// Source, filmstrip and playback
let frameTask, sampleRequest=0, stripJob, sampleURL;
const film=$("#strip").getContext("2d");
function seekFrame(el,t){
 return new Promise((resolve,reject)=>{
   let timer;
   function done(e){
    clearTimeout(timer);el.removeEventListener("seeked",done);el.removeEventListener('error',fail);
    if(e?.type==="seeked")resolve();else reject(Error("This frame could not be read."))
   }
   function fail(){done()}
   if(el.readyState>=2&&!el.seeking&&Math.abs(el.currentTime-t)<.001){resolve();return}
   el.addEventListener("seeked",done);el.addEventListener('error',fail);
   timer=setTimeout(fail,7000);el.currentTime=t;
 })
}
function release(el){el.pause();el.removeAttribute('src');el.load()}
async function filmstrip(){
  if(stripJob)release(stripJob);
  if(!S.loaded)return;
  const v=document.createElement("video");v.playsInline=true;v.muted=true;v.preload="auto";v.src=video.src;stripJob=v;
  const w=film.canvas.width,h=film.canvas.height,steps=innerWidth<760?10:16;
  film.clearRect(0,0,w,h);
  try{
   for(let i=0;i<steps;i++){
    if(v!==stripJob)break;
    await seekFrame(v,(i+.5)*video.duration/steps);
    if(v!==stripJob)break;
    const ratio=Math.max((w/steps)/v.videoWidth,h/v.videoHeight),sw=w/steps/ratio,sh=h/ratio;
    film.drawImage(v,(v.videoWidth-sw)/2,(v.videoHeight-sh)/2,sw,sh,i*w/steps,0,w/steps+1,h)
   }
  }catch{/* Seeking may be unavailable on devices with a single decoder. */}
  finally{if(v===stripJob){release(v);stripJob=null}}
}
function loadFile(file,sample=false){
  if(!file||(!file.type.startsWith("video/")&&!/\.(mov|webm|mp4|m4v)$/i.test(file.name)))return toast("Choose a video file.");
  if(S.exporting||busy)return toast("Finish the active task before replacing the clip.");
  if(S.loaded&&!S.sample&&!confirm("Replace this video and clear its captions and trim? Save edits in Project files to keep them."))return;
  video.pause();S.generation++;sampleRequest++;S.loaded=false;
  if(stripJob){release(stripJob);stripJob=null}
  if(sampleURL)URL.revokeObjectURL(sampleURL);
  S.file=file;S.sample=sample;S.name=file.name.replace(/\.[^.]+$/,"").replace(/[^\p{L}\d_ -]/gu,"")||"video";
  S.faces=[];S.cues=[];S.look="";S.reference=null;
  $("#results").replaceChildren();$("#progress").hidden=true;
  $("#refStatus").textContent="Estimate brightness, motion and scene changes on this device.";
  $("#quietStatus").textContent="Trim quiet edges with a small buffer around speech.";
  $("#trackStatus").textContent="Track the largest face in the vertical crop. Downloads a detector on first use.";
  $("#smartStatus").textContent="Add a gentle push at phrase changes and lower music during captions.";
  applySettings({trimStart:0,trimEnd:"",pan:50});
  if(sample){
    applySettings(initial);
    S.cues=["Chase the *sun","Past the *peaks","Above the *trees","Into the *wild"].map((text,i)=>({start:i*2.5,end:(i+1)*2.5,text}));
  }
  $("#clipName").textContent=sample?"Sample":file.name;
  $("#starter").textContent=sample?"Try a style on the sample or choose your own video.":"Changes apply to your preview. Use undo to go back.";
  $("#play").disabled=$("#export").disabled=$("#transcribe").disabled=true;
  clearLink("download");film.clearRect(0,0,960,64);renderCues();
  video.onerror=()=>{S.loaded=false;toast("Unable to play this file. Try H.264 MP4 or WebM.");timeline()};
  video.onloadedmetadata=()=>{
    if(!Number.isFinite(video.duration)||!video.duration){toast("Choose a file with a known duration.");return}
    S.loaded=true;$("#seek").max=video.duration;
    $("#trimEnd").placeholder=video.duration.toFixed(2);
    $("#trimStart").max=$("#trimEnd").max=video.duration;
    $("#play").disabled=false;
    changed();historyVideo.reset();
    if(!sample){$("#sourceEmbed").hidden=true;$("#sourceEmbed").removeAttribute("src")}
  };
  video.onloadeddata=()=>{draw();filmstrip()};
  sampleURL=URL.createObjectURL(file);video.src=sampleURL;video.load();return true;
}
async function demo(){
 const request=++sampleRequest;
 try{
   const r=await fetch(mediaPath);if(!r.ok)throw Error();
   const b=await r.blob();if(request!==sampleRequest)return;
   loadFile(new File([b],"Sunrise.mp4",{type:"video/mp4"}),true)
 }catch{if(request===sampleRequest)$("#clipName").textContent="No media"}
}
$("#demo").onclick=demo;
$("#file").onchange=e=>{if(e.target.files[0])loadFile(e.target.files[0]);e.target.value=""};
const drop=$("#drop");
for(const el of [drop,$("#editor .monitor")]){
 for(const name of ["dragenter","dragover","dragleave","drop"])el.addEventListener(name,e=>{
   e.preventDefault();drop.classList.toggle('dragging',name==="dragover"||name==="dragenter");
   if(name==="drop")loadFile(e.dataTransfer.files[0])
 });
}
function timeline(){
 const d=video.duration||0,t=video.currentTime||0,valid=selectionOK();
 $("#seek").value=t;$("#time").textContent=fmt(t);$("#length").textContent=fmt(d);
 $("#needle").style.left=(d?t/d*100:0)+"%";
 $("#selection").style.setProperty("--left",(valid?trimStart()/d*100:0)+"%");
 $("#selection").style.setProperty("--right",(valid?100-trimEnd()/d*100:0)+"%");
 const str=valid?(trimEnd()-trimStart()).toFixed(2)+" s":S.loaded?"End must follow start":"Choose a video";
 $("#cutLength").textContent=str;
 $("#exportSummary").textContent=valid?(S.sample?"Sample":"Selection")+" · "+str+" · 9:16 · 30 fps":str;
 $("#transcribe").disabled=$("#export").disabled=!valid||!!busy||S.exporting;
 $("#srt").disabled=!valid||!S.cues.length
}
function updateTime(){
 const t=video.currentTime||0;
 $("#seek").value=t;$("#time").textContent=fmt(t);
 $("#needle").style.left=100*t/(video.duration||1)+"%";
}
function previewFrame(){
 cancelAnimationFrame(frameTask);
 if(S.exporting)return;
 draw();updateTime();
 if(video.currentTime>=trimEnd()&&!video.paused)video.pause();
 if(!video.paused)frameTask=requestAnimationFrame(previewFrame);
}
async function startPlayback(fromStart=false){
 if(!selectionOK())return toast("Choose a valid trim range first.");
 try{
  ensureAudio();await AC.resume();
  if(fromStart||video.currentTime>=trimEnd()-.04||video.currentTime<trimStart())video.currentTime=trimStart();
  await video.play();
 }catch{toast("Playback failed. Try another file.")}
}
$("#play").onclick=()=>video.paused?startPlayback():video.pause();
video.onplay=()=>{playState($("#play"),true);syncMusic();previewFrame()};
video.onpause=()=>{playState($("#play"),false);stopMusic();cancelAnimationFrame(frameTask);if(!S.exporting){draw();updateTime()}};
video.onseeked=()=>{draw();updateTime();if(!video.paused)syncMusic()};
function jump(t){
 if(!S.loaded||S.exporting)return;
 video.pause();video.currentTime=clamp(t,0,video.duration);updateTime();
}
$("#seek").oninput=e=>jump(+e.target.value);
$("#back").onclick=()=>jump(video.currentTime-1);
$("#next").onclick=()=>jump(video.currentTime+1);
$("#playCut").onclick=()=>startPlayback(true);
function selectRange(start,end){
 if(!S.loaded||end-start<.06)return toast("Set the start before the end.");
 applySettings({trimStart:+start.toFixed(3),trimEnd:+end.toFixed(3)});
 jump(start);changed();
}
$("#setStart").onclick=()=>selectRange(video.currentTime,trimEnd());
$("#setEnd").onclick=()=>{
 const t=video.currentTime;
 if(t>trimStart()+.06){applySettings({trimEnd:+t.toFixed(3)});changed()}
 else toast("Move the playhead after the start.")
};
$("#resetTrim").onclick=()=>{applySettings({trimStart:0,trimEnd:""});changed();jump(0)};
$("#trimStart").onchange=()=>jump(trimStart());
$("#trimEnd").onchange=()=>jump(trimEnd());
function resizePreview(){
 if(S.exporting)return;
 const width=window.matchMedia("(max-width:800px)").matches?360:540;
 if(canvas.width!==width){canvas.width=width;canvas.height=width*16/9}
 ctx.setTransform(width/W,0,0,width/W,0,0);draw()
}
// Drag a caption or tap the preview to play.
let drag;
canvas.onpointerdown=e=>{
 if(!S.loaded||S.exporting||!e.isPrimary)return;
 canvas.setPointerCapture(e.pointerId);
 const rect=canvas.getBoundingClientRect(),y=(e.clientY-rect.top)/rect.height;
 drag={y:e.clientY,pos:num("pos"),h:rect.height,can:current(video.currentTime)&&Math.abs(y-captionY/H)<.15}
};
canvas.onpointermove=e=>{
 if(!drag||!e.isPrimary)return;
 const dy=e.clientY-drag.y;
 if(Math.abs(dy)>4)drag.moved=true;
 if(drag.moved&&drag.can){
  video.pause();$("#pos").value=drag.pos+dy/drag.h*100*H/captionH;draw();outputs()
 }
};
canvas.onpointerup=e=>{
 if(!drag||!e.isPrimary)return;
 if(!drag.moved)$("#play").click();
 else if(drag.can){S.look="";changed()}
 drag=null;
};
canvas.onpointercancel=()=>{if(drag?.can)changed();drag=null};

// ---------------------------------------------------------------- drawing
function cover(img, iw, ih, x, y, w, h, z=1) {
  const s = z * Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
  const track=faceAt(video.currentTime);
  const centre=track ? track.x+(num('pan')-50)/100 : null;
  const left=centre===null?(iw-sw)*num('pan')/100:clamp(centre*iw-sw/2,0,iw-sw);
  const top=track?clamp(track.y*ih-sh*.4,0,ih-sh):(ih-sh)/2;
  ctx.drawImage(img,left,top,sw,sh,x,y,w,h);
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const FONT_CAP = s => val("typeface")==="head"?FONT_HEAD(s):val("typeface")==="serif"?`italic 700 ${s}px "RV Italic",serif`:`800 ${s}px "RV Bold","Noto Sans Devanagari",system-ui,sans-serif`;
const FONT_HEAD = s => `800 ${s}px "RV Head","Noto Sans Devanagari",system-ui,sans-serif`;

function wrap(words, font, maxW) {
  ctx.font = font; const lines = [[]];
  for (const w of words) {
    const test = [...lines.at(-1), w].map(x => x.replace(/^\*/, "")).join(" ");
    if (lines.at(-1).length && ctx.measureText(test).width > maxW) lines.push([w]); else lines.at(-1).push(w);
  }
  return lines;
}

function drawHeadline(text, yBottom) {
  if (!text.trim()) return;
  let px=50,lines;
  do{lines=wrap(text.trim().split(/\s+/),FONT_HEAD(px),W-90);if(lines.length<=3&&lines.every(l=>ctx.measureText(l.join(" ")).width<W-70))break;px-=2}while(px>=16);
  let hl = false; const lh = px*1.32; let y = yBottom - lh * lines.length;
  ctx.textBaseline = "top";
  for (const ln of lines) {
    const parts = ln.map(w => { if (w.startsWith("*")) hl = true; return { w: w.replace(/^\*/, ""), hl }; });
    const full = parts.map(p => p.w).join(" "); let x = (W - ctx.measureText(full).width) / 2;
    const first = parts.findIndex(p => p.hl);
    if (first >= 0) {
      const pre = parts.slice(0, first).map(p => p.w).join(" ") + (first ? " " : "");
      const hx = x + ctx.measureText(pre).width - 12, hw = ctx.measureText(parts.slice(first).map(p => p.w).join(" ")).width + 24;
      ctx.fillStyle = Y; roundRect(hx, y - 4, hw, lh*.95, 10); ctx.fill();
    }
    for (const p of parts) {
      if (!p.hl) { ctx.lineWidth = 6; ctx.strokeStyle = "#000"; ctx.lineJoin = "round"; ctx.strokeText(p.w, x, y); }
      ctx.fillStyle = p.hl ? "#000" : "#fff"; ctx.fillText(p.w, x, y);
      x += ctx.measureText(p.w + " ").width;
    }
    y += lh;
  }
}

function drawCaption(cue, t, box) {
  let size=num("size"),font,lines;
  const mode=val("style");
  const words = cue.text.split(/\s+/).filter(Boolean);
  const width=(box?.w||W)-76;
  do{
    font=FONT_CAP(size);lines=wrap(words,font,width);
    if(lines.length*size*1.22<(box?.h||H)*.46&&lines.every(l=>ctx.measureText(l.join(" ")).width<width))break;
    size-=2;
  }while(size>=16);
  const lh=size*1.22;
  const dur = cue.end - cue.start, ct = t - cue.start, n = words.length;
  const per = mode !== "line" ? Math.max(0.001, dur / Math.max(1,n)) : 0;
  const onset = i => cue.words?.length === n ? Math.max(0,cue.words[i].start-cue.start) : i*per;
  const active = mode !== "line" ? Math.max(0,words.reduce((a,w,i)=>ct>=onset(i)?i:a,0)) : -1;
  const fadeOut = Math.min(1, (dur - ct) / 0.15);
  // lower-middle: of the full frame, or of the card in Card layout
  captionH=box?.h||H;
  const half=lh*lines.length/2+10;
  const yc=captionY=(box?.y||0)+clamp(captionH*num("pos")/100,half,captionH-half);
  if($("#plate").checked){
    const width=Math.min(W-26,Math.max(...lines.map(l=>ctx.measureText(l.join(" ").replace(/\*/g,"")).width))+45);
    ctx.fillStyle="#080910c7";roundRect((W-width)/2,yc-half,width,2*half,18);ctx.fill()
  }
  let y = yc - (lh * lines.length) / 2, idx = 0;
  ctx.font = font; ctx.textBaseline = "top"; ctx.lineJoin = "round";
  for (const ln of lines) {
    const plain = ln.map(w => w.replace(/^\*/, ""));
    let x = (W - ctx.measureText(plain.join(" ")).width) / 2;
    ln.forEach((w, j) => {
      const i = idx + j, k = mode === "word" ? Math.min(1, (ct - onset(i)) / 0.12) : 1;
      const word = plain[j];
      if (k > 0) {
        ctx.save(); ctx.globalAlpha = k * fadeOut;
        const dy = (1 - k) * 10;
        if(i===active&&mode==="pop"){
          const s=1+.065*Math.sin(Math.PI*clamp((ct-onset(i))/.22,0,1));
          const mx=x+ctx.measureText(word).width/2,my=y+size/2;
          ctx.translate(mx,my);ctx.scale(s,s);ctx.translate(-mx,-my)
        }
        ctx.shadowColor = "rgba(0,0,0,.7)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3;
        ctx.lineWidth = size * 0.17; ctx.strokeStyle = "#000"; ctx.strokeText(word, x, y + dy);
        ctx.shadowColor = "transparent";
        ctx.fillStyle = (w.startsWith("*") || i === active) ? val("accent") : "#fff"; ctx.fillText(word, x, y + dy);
        ctx.restore();
      }
      x += ctx.measureText(word + " ").width;
    });
    idx += ln.length; y += lh;
  }
}

let captionY=0,captionH=H;
function faceAt(time){
 const a=S.faces;if(!a.length||time<a[0].t-.8||time>a.at(-1).t+.8)return null;
 const j=a.findIndex(p=>p.t>time);
 if(j<=0)return j===0?a[0]:a.at(-1);
 const l=a[j-1],r=a[j],t=clamp((time-l.t)/Math.max(.001,r.t-l.t),0,1);
 if(r.t-l.t>2.5)return null;
 return {x:l.x+(r.x-l.x)*t,y:l.y+(r.y-l.y)*t}
}
const grades={warm:"contrast(1.08) saturate(1.12) sepia(.09)",cinema:"contrast(1.12) saturate(.85)",mono:"grayscale(1) contrast(1.08)",vivid:"saturate(1.4) contrast(1.06)"};
function draw() {
  const t = video.currentTime || 0;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  if(!S.loaded||video.readyState<2)return;
  const cue=current(t);
  const motion=$("#punch").checked?(cue?Math.pow(1-clamp((t-cue.start)/.85,0,1),2):0):(.5-.5*Math.cos((t-trimStart())*.85));
  const z=1+num("zoom")/100*motion;
  const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
  let box = null;
  if (val("layout") === "fill") {
    ctx.save();ctx.filter=grades[val("grade")]||"none";cover(video,vw,vh,0,0,W,H,z);ctx.restore();
    const g = ctx.createLinearGradient(0, H * 0.45, 0, H); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.55)");
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.45, W, H * 0.55);
    const tg = ctx.createLinearGradient(0, 0, 0, 380); tg.addColorStop(0, "rgba(0,0,0,.6)"); tg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = tg; ctx.fillRect(0, 0, W, 380);
    drawHeadline(val("headline"), 300);
  } else {
    ctx.save(); ctx.filter = "blur(28px) brightness(.45) saturate(1.2)"; cover(video, vw, vh, -60, -60, W + 120, H + 120); ctx.restore();
    const cw = 648, ch = Math.max(364, Math.min(760, cw * vh / vw)), cx = 36, cy = Math.max(340, 660 - ch / 2);
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
    roundRect(cx, cy, cw, ch, 32); ctx.fillStyle = "#000"; ctx.fill(); ctx.restore();
    ctx.save(); roundRect(cx, cy, cw, ch, 32); ctx.clip();ctx.filter=grades[val("grade")]||"none";cover(video,vw,vh,cx,cy,cw,ch,z);ctx.filter="none";
    const g = ctx.createLinearGradient(0, cy + ch * 0.5, 0, cy + ch); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.5)");
    ctx.fillStyle = g; ctx.fillRect(cx, cy, cw, ch); ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 2; roundRect(cx, cy, cw, ch, 32); ctx.stroke();
    drawHeadline(val("headline"), cy - 40);
    box = { y: cy, h: ch, w: cw };
  }
  const credit = val("credit").trim();
  if (credit) {
    ctx.font = '700 22px "RV Head",system-ui'; ctx.textBaseline = "middle";
    const w = Math.min(W-48,ctx.measureText(credit).width + 28);
    ctx.fillStyle = "rgba(0,0,0,.55)"; roundRect(W - w - 24, 40, w, 40, 20); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText(credit, W - w - 10, 61,w-28);
  }
  const mark = val("mark").trim();
  if (mark) {
    ctx.font = '700 22px "RV Head",system-ui'; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "rgba(255,255,255,.7)";
    ctx.fillText(mark, (W - Math.min(W-50,ctx.measureText(mark).width)) / 2, H - 70,W-50);
  }
  if(!video.paused)duckMusic(!!cue);
  if (cue) drawCaption(cue, t, box);
  markCurrent(cue);
}



// A single audio graph feeds the preview and export.
let AC,dest,raw,compressed,voiceGain,musicGain,musicSrc,musicBuf,musicLoad,duckValue;
function ensureAudio(){
 if(AC)return;
 AC=new AudioContext();
 const input=AC.createMediaElementSource(video),hp=AC.createBiquadFilter(),level=AC.createDynamicsCompressor();
 hp.type="highpass";hp.frequency.value=95;level.threshold.value=-23;level.ratio.value=3;
 dest=AC.createMediaStreamDestination();raw=AC.createGain();compressed=AC.createGain();voiceGain=AC.createGain();musicGain=AC.createGain();
 input.connect(raw).connect(voiceGain);
 input.connect(hp).connect(level).connect(compressed).connect(voiceGain);
 for(const gain of [voiceGain,musicGain]){gain.connect(AC.destination);gain.connect(dest)}
 syncAudio()
}
function syncAudio(){
 if(!AC)return;
 const focus=$("#focusVoice").checked;
 raw.gain.value=focus?0:1;compressed.gain.value=focus?1:0;voiceGain.gain.value=num("voiceVol");
 duckMusic(!!current(video.currentTime));
}
function duckMusic(speaking){
 if(!AC)return;
 const gain=num("musicVol")*($("#duck").checked&&speaking ? .28:1);
 if(gain===duckValue)return;
 duckValue=gain;musicGain.gain.setTargetAtTime(gain,AC.currentTime,speaking ? .04:.16)
}
function stopMusic(){
 if(musicSrc){musicSrc.stop();musicSrc.disconnect();musicSrc=null}
}
async function getMusic(){
 if(!$("#music").checked||musicBuf)return;
 musicLoad ||= fetch("evening.mp3").then(r=>r.arrayBuffer()).then(b=>AC.decodeAudioData(b));
 try{musicBuf ||= await musicLoad}catch{musicLoad=null;throw Error("Music unavailable. Load a track or turn music off.")}
}
async function syncMusic(){
 stopMusic();if(video.paused||!AC||!$("#music").checked)return;
 try{
  await getMusic();
  if(video.paused||musicSrc||!$("#music").checked)return;
  musicSrc=AC.createBufferSource();musicSrc.buffer=musicBuf;musicSrc.loop=true;
  musicSrc.connect(musicGain);musicSrc.start(0,Math.max(0,video.currentTime-trimStart())%musicBuf.duration);
 }catch(e){toast(e.message)}
}
$("#musicFile").onchange=async e=>{
 const f=e.target.files[0];e.target.value="";if(!f)return;
 try{
  ensureAudio();musicBuf=await AC.decodeAudioData(await f.arrayBuffer());$("#music").checked=true;
  $("#musicStatus").textContent=f.name;$("#originalMusic").hidden=false;syncMusic();changed()
 }catch{toast("Choose a readable audio file.")}
};
$("#originalMusic").onclick=()=>{
 musicBuf=null;$("#originalMusic").hidden=true;$("#musicStatus").textContent="Built-in instrumental · Evening";syncMusic();changed()
};
async function audio16k(){
 if(!selectionOK())throw Error("Choose a valid range.");
 const f=S.file,start=trimStart(),end=trimEnd();
 if(f.size>350*1048576||end-start>900)throw Error("For on-device analysis use a smaller file (under 350 MB) and select at most 15 minutes.");
 const reader=new OfflineAudioContext(1,1,16000);
 const decoded=await reader.decodeAudioData(await f.arrayBuffer());
 const a=Math.floor(start*16000),b=Math.min(decoded.length,Math.ceil(end*16000));
 if(b<=a)throw Error("No audio in the selection.");
 const samples=decoded.getChannelData(0).slice(a,b);
 for(let i=1;i<decoded.numberOfChannels;i++){
   const ch=decoded.getChannelData(i);
   for(let j=0;j<samples.length;j++)samples[j]+=ch[j+a]
 }
 if(decoded.numberOfChannels>1)for(let j=0;j<samples.length;j++)samples[j]/=decoded.numberOfChannels;
 return samples
}
function quietRange(samples){
 const values=[];
 for(let i=0;i<samples.length;i+=480){
  let sum=0;for(let j=i;j<Math.min(i+480,samples.length);j++)sum+=samples[j]**2;
  values.push(Math.sqrt(sum/480))
 }
 const sorted=[...values].sort((a,b)=>a-b),peak=sorted[Math.floor(values.length*.96)];
 const threshold=Math.max(.004,Math.min(peak*.19,sorted[Math.floor(values.length*.15)]*3+.005));
 const loud=values.map((v,i)=>v>threshold&&(values[i+1]>threshold||values[i-1]>threshold));
 const lo=loud.indexOf(true),hi=loud.lastIndexOf(true);
 if(lo<0||hi-lo<5)return null;
 return [Math.max(0,lo*.03-.17),Math.min(samples.length/16000,(hi+1)*.03+.24)]
}
$("#quiet").onclick=async()=>{
 const report=$("#quietStatus"),btn=$("#quiet"),id=S.generation,t=trimStart(),end=trimEnd();
 btn.disabled=true;report.textContent="Reading audio…";
 try{
  const r=quietRange(await audio16k());
  if(id!==S.generation||t!==trimStart()||end!==trimEnd())return;
  if(!r||end-t-r[1]+r[0]<.12){report.textContent="No clear quiet edges found. Trim unchanged.";return}
  selectRange(t+r[0],t+r[1]);report.textContent="Removed "+(end-t-r[1]+r[0]).toFixed(1)+" s. Preview or undo to restore."
 }catch{report.textContent="Could not decode the audio. Try a shorter MP4 with sound."}
 finally{btn.disabled=false}
};

// Model setup and cancellable on-device jobs
let busy=null,worker,detector;
const dialog=$("#setupDialog"),bar=$("#progress");
const faceScript="https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/dist/face-api.min.js";
const faceWeights="https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights";
const modelIds=[...$("#model").options].map(o=>o.value).concat("face");
function progress(el,pct,text){
 el.hidden=false;el.querySelector("i").style.width=clamp(pct*100,0,100)+"%";el.querySelector("span").textContent=text
}
function notifyJob(text,pct=0){
 if(!busy)return;
 if(busy.setup)$("#modelStatus").textContent=text;
 else if(busy.kind==="face")$("#trackStatus").textContent=text;
 else progress(bar,pct,text)
}
function lockJob(value){
 $("#cancelAI").hidden=!value||busy?.setup||busy?.kind==="face";
 $("#cancelTrack").hidden=!value||busy?.setup||busy?.kind!=="face";
 $("#stopSetup").hidden=!value||!busy?.setup;
 for(const el of all("#models button,#track,#transcribe,#lang,#script,#model,#setup,#publish,#storyMode,#editMode,#offline,#quiet,#loadSourceUrl,#file"))el.disabled=value;
 if(!value)timeline()
}
function abortJob(){
 if(!busy)return;
 const job=busy;job.abort();job.reject?.(Error("Cancelled."));
 if(job.kind!=="face"){worker?.terminate();worker=null}
}
$("#cancelAI").onclick=$("#cancelTrack").onclick=$("#stopSetup").onclick=abortJob;
dialog.oncancel=e=>{if(busy)e.preventDefault()};
$("#closeSetup").onclick=()=>{if(!busy)dialog.close();else toast("Cancel the download first.")};
function check(job){if(job.signal.aborted)throw Error("Cancelled.")}
function speech(job,model,audio){
 return new Promise((resolve,reject)=>{
  job.reject=reject;
  if(!worker)worker=new Worker("worker.js?v=11.3",{type:"module"});
  worker.onerror=e=>{e.preventDefault();worker?.terminate();worker=null;reject(Error("Speech engine unavailable. Connect once to prepare it."))};
  const files={};
  worker.onmessage=({data})=>{
   if(job.signal.aborted)return;
   if(data.type==="progress"){
    files[data.file]=data.pct;const v=Object.values(files);
    notifyJob("Loading "+data.file.split("/").pop()+" · "+Math.round(data.pct*100)+"%",v.reduce((a,b)=>a+b,0)/v.length)
   }else if(data.type==="status")notifyJob(data.text,.8);
   else if(data.type==="done")resolve(data.out);
   else if(data.type==="error")reject(Error(data.text))
  };
  worker.postMessage({type:audio?"run":"prepare",model,language:val("lang")||null,task:val("script")==="english"?"translate":"transcribe",audio},audio?[audio.buffer]:[])
 })
}
// Confirm each asset in Cache Storage, including the inference runtime.
// Some browsers only cache requests made directly by the controlling page.
const runtimeCache="shortsstudio-runtime-v1";
const speechJS="https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3";
function modelAssets(id){
 if(id==="face")return [faceScript,faceWeights+"/tiny_face_detector_model-weights_manifest.json",faceWeights+"/tiny_face_detector_model-shard1"];
 const prefix=id.endsWith("-small")?"https://huggingface.co/"+id+"/resolve/main/":new URL("models/"+id+"/",location.href).href;
 return [speechJS,speechJS+"/dist/ort-wasm-simd-threaded.jsep.mjs",speechJS+"/dist/ort-wasm-simd-threaded.jsep.wasm",
   ...["config.json","preprocessor_config.json","generation_config.json","tokenizer.json","tokenizer_config.json",
       "onnx/encoder_model_quantized.onnx","onnx/decoder_model_merged_quantized.onnx"].map(f=>prefix+f)]
}
async function storeModel(job,id){
 const cache=await caches.open(runtimeCache),assets=modelAssets(id);
 for(const [i,url] of assets.entries()){
   check(job);
   if(await cache.match(url,{ignoreVary:true}))continue;
   const label=url.split('/').pop();
   notifyJob("Saving "+(i+1)+" of "+assets.length+" · "+label);
   let failure;
   for(let attempt=0;attempt<2;attempt++){
    check(job);
    try{
      const response=await fetch(url,{signal:job.signal,credentials:"omit"});
      if(!response.ok||response.status===206||response.headers.get("content-type")?.includes("text/html"))throw Error("HTTP "+response.status);
      if(!(await cache.match(url,{ignoreVary:true})))await cache.put(url,response);
      failure=null;break
    }catch(e){failure=e}
   }
   if(failure){
     if(failure.name==="QuotaExceededError")throw Error("Browser storage is full. Free space on your device, then retry. Online transcription is still available.");
     throw Error("Could not save "+label+". Check your connection and retry.")
   }
 }
}
async function faceModel(job){
 if(detector)return detector;
 notifyJob("Loading face detector…");
 // Use the compact CPU graph even on devices where WebGL is disabled.
 if(!window.faceapi){
   await new Promise((resolve,reject)=>{
    const el=document.createElement("script");el.src=faceScript;el.crossOrigin="anonymous";
    el.onload=resolve;el.onerror=()=>{el.remove();reject(Error("Connect once to prepare the face detector."))};
    document.head.append(el)
   })
 }
 check(job);
 const api=window.faceapi;
 await api.tf.setBackend("cpu");
 await api.tf.ready?.();
 await api.nets.tinyFaceDetector.loadFromUri(faceWeights);
 const options=new api.TinyFaceDetectorOptions({inputSize:160,scoreThreshold:.5});
 detector=async canvas=>{
   const detections=await api.detectAllFaces(canvas,options);
   return detections.map(d=>d.box).sort((a,b)=>b.width*b.height-a.width*a.height)[0]
 };
 return detector
}
async function follow(job,start,end){
 if(stripJob){release(stripJob);stripJob=null}
 const model=await faceModel(job),v=document.createElement('video'),c=document.createElement("canvas");
 const scale=Math.min(1,512/Math.max(video.videoWidth,video.videoHeight));
 c.width=Math.round(video.videoWidth*scale);c.height=Math.round(video.videoHeight*scale);
 const x=c.getContext("2d"),samples=Math.max(2,Math.min(120,Math.ceil((end-start)*1.5)));
 const faces=[];v.playsInline=v.muted=true;v.src=video.src;
 job.signal.addEventListener("abort",()=>release(v),{once:true});
 try{
  for(let j=0;j<samples;j++){
   check(job);
   const t=start+(end-start)*(j+.5)/samples;
   await seekFrame(v,t);check(job);x.drawImage(v,0,0,c.width,c.height);
   const box=await model(c);check(job);
   if(box){
    let cx=(box.x+box.width/2)/c.width,cy=(box.y+box.height/2)/c.height;
    const last=faces.at(-1);
    if(last&&Math.abs(last.x-cx)<.22){cx=.58*last.x+.42*cx;cy=.58*last.y+.42*cy}
    faces.push({t,x:clamp(cx,0,1),y:clamp(cy,0,1)})
   }
   notifyJob("Scanning frames · "+Math.round((j+1)/samples*100)+"%");
  }
 }finally{release(v)}
 check(job);
 if(!faces.length){notifyJob("No face detected. Framing is unchanged.");return}
 S.faces=faces;applySettings({layout:"fill",pan:50});S.look="";jump(start);changed();
 notifyJob("Tracking applied in "+faces.length+" of "+samples+" frames. Preview the crop before export.")
}
async function runAI(kind,setup=false){
 if(busy||S.exporting)return;
 if(!setup&&S.sample&&kind!=="face"){
  progress(bar,0,"This sample has music only. Open a video with speech or edit the sample captions.");return
 }
 if(!setup&&!selectionOK())return toast("Select a video and a valid trim range.");
 if(setup&&(!shellReady||!window.caches)){
  $("#modelStatus").textContent="Wait until the editor is saved, then retry. If storage is disabled, use the tools online.";return
 }
 const job=busy=new AbortController();job.kind=kind;job.setup=setup;
 video.pause();lockJob(true);const start=trimStart(),end=trimEnd(),generation=S.generation,script=val("script");
 try{
  if(setup){await storeModel(job,kind);check(job)}
  if(kind==="face"){
    if(setup)await faceModel(job);
    else await follow(job,start,end)
  }else{
   notifyJob(setup?"Preparing Whisper…":"Reading the selected audio…");
   const audio=setup?null:await audio16k();check(job);
   const result=await speech(job,kind,audio);check(job);
   if(!setup){
    if(generation!==S.generation||start!==trimStart()||end!==trimEnd())throw Error("Selection changed. Generate captions again.");
    const words=(result.chunks||[]).map(c=>{
      const t=start+(c.timestamp?.[0]??0),stop=c.timestamp?.[1]==null?t+.4:start+c.timestamp[1];
      return {text:c.text.trim(),start:t,end:Math.min(end,Math.max(t+.04,stop))}
    }).filter(w=>w.text&&w.start<end);
    if(!words.length&&result.text?.trim())words.push(...splitWords({text:result.text,start,end}));
    if(!words.length){notifyJob("No speech found. Existing captions are unchanged.");return}
    if(script==="hinglish")words.forEach(w=>w.text=toHinglish(w.text));
    const generated=group(words,num("wpc"));generated.forEach(c=>c.end=Math.min(end,c.end));
    S.cues=S.cues.filter(c=>c.end<=start||c.start>=end).concat(generated).sort((a,b)=>a.start-b.start);
    renderCues();jump(words[0].start+.02);changed();notifyJob(generated.length+" captions ready. Review names and technical terms in Captions.",1);
    $("#results").replaceChildren();
   }
  }
  check(job);
  if(setup){byId('model').value=kind==="face"?val("model"):kind;notifyJob("Loaded. Checking cached files…");const ready=await refreshSetup();notifyJob(ready.has(kind)?"Model files saved. You can close this panel.":"Loaded for this session. Offline storage could not be verified.")}
 }catch(e){
  if(setup)await refreshSetup();
  notifyJob(job.signal.aborted?"Cancelled.":String(e.message||e).slice(0,210))
 }finally{busy=null;lockJob(false)}
}
$("#transcribe").onclick=()=>runAI(val("model"));
$("#track").onclick=()=>runAI("face");
$("#clearTrack").onclick=()=>{S.faces=[];changed();$("#trackStatus").textContent="Tracking removed."};
let shellReady=false,refreshId=0;
function connection(){
 $("#offline").classList.toggle("ready",shellReady);
 $("#offline span").textContent=!navigator.onLine?"Offline":shellReady?"Saved offline":"Offline setup";
}
async function refreshSetup(){
 const version=++refreshId;
 let remaining="";
 try{
   const {quota,usage}=await navigator.storage.estimate();
   if(quota>0)remaining=" About "+Math.max(0,Math.floor((quota-usage)/1048576)).toLocaleString()+" MB available to this site."
 }catch{}
 const cache=window.caches?await caches.open(runtimeCache).catch(()=>null):null;
 $("#appState").textContent=(shellReady?"Editor and sample saved on this device.":"Preparing the offline editor. Keep this page open.")+remaining;
 const models=document.createDocumentFragment(),ready=new Set();
 for(const [i,id] of modelIds.entries()){
  const assets=modelAssets(id);
  const stored=cache?(await Promise.all(assets.map(async url=>(await cache.keys(url,{ignoreVary:true})).length>0))).filter(Boolean).length:0;
  const saved=stored===assets.length;
  if(saved)ready.add(id);
  const div=make("div","","line"),info=make("div",["Whisper Tiny","Whisper Base","Whisper Small","Face detector"][i]);
  info.append(make("small",[ "~40 MB","~80 MB","~250 MB","Tiny Face · CPU"][i]+(saved?" · Model files saved":stored?" · "+stored+"/"+assets.length+" files":"")));
  const btn=make("button",saved?"Load":"Prepare");btn.onclick=()=>runAI(id,true);btn.disabled=!!busy;
  div.append(info,btn);models.append(div)
 }
 if(version===refreshId)$("#models").replaceChildren(models);
 return ready
}
$("#offline").onclick=$("#setup").onclick=()=>{
 if(busy)return;
 video.pause();pauseStory();$("#modelStatus").textContent="";dialog.showModal();refreshSetup()
};
addEventListener("online",connection);addEventListener("offline",connection);connection();
if("serviceWorker" in navigator){
 async function checkShell(){
   const name="shortsstudio-v113";
   if(!(await caches.keys()).includes(name))return;
   const cache=await caches.open(name);
   shellReady=!!(await cache.match(new URL("app.js",location.href)))&&!!(await cache.match(new URL(mediaPath,location.href)));
   connection();if(dialog.open&&!busy)refreshSetup()
 }
 navigator.serviceWorker.addEventListener("controllerchange",()=>checkShell().catch(()=>{}));
 navigator.serviceWorker.register("sw.js?v=11.3",{updateViaCache:"none"}).then(()=>navigator.serviceWorker.ready).then(checkShell).catch(()=>{});
}


// Editable captions, highlights and timed subtitles
function group(words, n) {
  const cues = []; let cur = [];
  const flush = () => { if (cur.length) cues.push({ start: cur[0].start, end: cur.at(-1).end, text: cur.map(w => w.text).join(" "), words: cur.map(w=>({...w})) }); cur = []; };
  words.forEach((w, i) => {
    const gap = cur.length ? w.start - cur.at(-1).end : 0;
    if (cur.length && (cur.length >= n || gap > 0.6 || w.end - cur[0].start > 2.4)) flush();
    cur.push(w);
    if (/[.?!।,]$/.test(w.text)) flush();
  });
  flush();
  cues.forEach((c, i) => {                                         // keep each caption on screen until the next one starts (max +0.6 s)
    const next = cues[i + 1]; c.end = next ? Math.min(next.start, c.end + 0.6) : c.end + 0.6;
    if ($("#autoHi").checked && !c.text.includes("*")) {
      const ws = c.text.split(" "); let best = 0;
      ws.forEach((w, j) => { if (w.replace(/[^\p{L}]/gu, "").length > ws[best].replace(/[^\p{L}]/gu, "").length) best = j; });
      if (ws[best].replace(/[^\p{L}]/gu, "").length > 3) ws[best] = "*" + ws[best];
      c.text = ws.join(" ");
    }
  });
  return cues;
}


function splitWords(cue){
 const words=cue.text.trim().split(/\s+/).filter(Boolean),step=(cue.end-cue.start)/words.length;
 return words.map((text,j)=>({text,start:cue.start+j*step,end:cue.start+(j+1)*step}))
}
function markCurrent(cue){
 if(cue===S.marked)return;
 S.marked=cue;
 $("#cues .now")?.classList.remove("now");
 if(cue)$("#cues").children[S.cues.indexOf(cue)]?.classList.add("now")
}
function renderCues(){
 const box=$("#cues");box.replaceChildren();S.marked=null;
 if(!S.cues.length){box.append(make("p","Generate captions or add text at the playhead."));return}
 S.cues.forEach((c,i)=>{
  const row=make("div","","cue"),head=make("div","","line"),button=make("button",fmt(c.start),"timecode"),del=make("button","","icon"),text=make("input"),times=make("div","","row");
  del.innerHTML=icon("close");del.setAttribute("aria-label","Delete caption "+(i+1));
  del.onclick=()=>{S.cues.splice(i,1);renderCues();changed()};
  text.setAttribute("aria-label","Caption "+(i+1));text.value=c.text;text.maxLength=180;
  text.oninput=()=>{c.text=text.value;delete c.words;changed("caption"+i)};
  text.onfocus=()=>jump(Math.min(c.start+.14,c.end-.01));
  times.hidden=true;button.setAttribute("aria-label","Jump to caption and edit timing");button.setAttribute("aria-expanded","false");
  button.onclick=()=>{times.hidden=!times.hidden;button.setAttribute("aria-expanded",!times.hidden);jump(c.start+.02)};
  for(const key of ["start","end"]){
    const label=make("label",key==="start"?"Start (s)":"End (s)"),input=make("input");
    input.type="number";input.min="0";input.max=video.duration;input.step=".01";input.value=c[key].toFixed(2);
    input.onchange=()=>{
      const n=+input.value;
      if(!input.value||n<0||n>video.duration||(key==="start"?n>=c.end:n<=c.start)){input.value=c[key];return toast("Check the caption times.")}
      c[key]=n;delete c.words;button.textContent=fmt(c.start);jump(c.start+.04);changed();
    };
    label.append(input);times.append(label);
  }
  head.append(button,text,del);row.append(head,times);box.append(row)
 });
 markCurrent(current(video.currentTime))
}
$("#addCue").onclick=()=>{
 if(!S.loaded)return toast("Choose a video first.");
 const t=clamp(video.currentTime,0,Math.max(0,video.duration-.12));
 const old=current(t);
 let cue;
 if(old&&t-old.start<.1)cue=old;
 else{
   const end=old?.end||Math.min(t+2,video.duration,...S.cues.filter(c=>c.start>t).map(c=>c.start));
   if(old){old.end=t;delete old.words}
   cue={start:t,end,text:"New caption"};S.cues.push(cue);S.cues.sort((a,b)=>a.start-b.start);renderCues();changed()
 }
 const el=$("#cues").children[S.cues.indexOf(cue)].querySelector("input");el.focus();el.select()
};
$("#regroup").onclick=()=>{
 const words=S.cues.flatMap(c=>c.words||splitWords(c)).sort((a,b)=>a.start-b.start);
 if(!words.length)return toast("Add captions first.");
 S.cues=group(words,num("wpc"));S.cues.forEach(c=>c.end=Math.min(c.end,video.duration));renderCues();changed();
};
function selectionCues(cues,start,end){
 return cues.filter(c=>c.end>start&&c.start<end&&c.text.trim()).map(c=>({...c,start:Math.max(start,c.start),end:Math.min(end,c.end)})).sort((a,b)=>a.start-b.start)
}
$("#srt").onclick=()=>{
 const start=trimStart(),list=selectionCues(S.cues,start,trimEnd());
 if(!list.length)return toast("No captions in this selection.");
 const ts=t=>new Date(Math.round((t-start)*1000)).toISOString().slice(11,23).replace(".",",");
 const text=list.map((c,i)=>[i+1,ts(c.start)+" --> "+ts(c.end),c.text.replace(/\*/g,""),""].join("\n")).join("\n");
 save(new Blob([text],{type:"application/x-subrip"}),S.name+".srt")
};
function highlights(cues,target){
 const clips=[];
 for(let i=0;i<cues.length;i++){
   const start=cues[i].start;
   let count=0,spoken=0,text="",best=null;
   for(let j=i;j<cues.length;j++){
    const c=cues[j],duration=c.end-start;if(duration>target+.01)break;
    spoken+=c.end-c.start;count+=c.text.trim().split(/\s+/).length;
    text=(text+" "+c.text.replace(/\*/g,"")).trim();
    const closed=/[.?!।]$/.test(c.text);
    const fresh=!i||/[.?!।]$/.test(cues[i-1].text)||start-cues[i-1].end>.45;
    const hook=/[?]|\b(why|what|how|never|secret)\b|क्यों|कैसे|কেন|কীভাবে/i.test(text.slice(0,70));
    const score=(duration/target)*4+Math.min(1,spoken/duration)+Math.min(count/duration,3)/3+(fresh ? .8 :0)+(closed ? .65 :0)+(hook ? .7 :0);
    if(!best||score>best.score)best={start,end:c.end,score,text};
   }
   if(best)clips.push(best)
 }
 const picks=[];
 for(const c of clips.sort((a,b)=>b.score-a.score)){
   if(picks.every(p=>Math.min(p.end,c.end)-Math.max(p.start,c.start)<.25*Math.min(p.end-p.start,c.end-c.start)))picks.push(c);
   if(picks.length===3)break;
 }
 return picks
}
$("#suggest").onclick=()=>{
 const results=$("#results"),clips=highlights(selectionCues(S.cues,0,video.duration),num("target"));
 results.replaceChildren();
 if(!clips.length){results.textContent="Generate captions first, or choose a longer target.";return}
 clips.forEach(c=>{
   const b=make("button");b.append(make("b",fmt(c.start)+" – "+fmt(c.end)+" · "+(c.end-c.start).toFixed(1)+" s"),make("span",c.text.slice(0,90)+(c.text.length>90?"…":"")));
   b.onclick=()=>{selectRange(c.start,c.end);openPage("trim");toast("Highlight selected. Play to review.")};results.append(b)
 })
};
$("#smart").onclick=()=>{
 if(!selectionCues(S.cues,trimStart(),trimEnd()).length)return toast("Generate captions for the selection first.");
 applySettings({punch:true,zoom:8,duck:true,style:"pop"});S.look="";changed();
 $("#smartStatus").textContent="Caption-synced zoom and music ducking enabled. Choose a backing track in Audio.";
 toast("Speech sync on. Press play to review.")
};

// Export at full size only while recording. Use one frame loop for video.
let cancelRecording;
function recordSettings(width,hasAudio){
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error("Recording is unavailable in this browser.");
 const mimeType=[hasAudio?"video/webm;codecs=vp8,opus":"video/webm;codecs=vp8","video/webm","video/mp4"].find(t=>MediaRecorder.isTypeSupported(t));
 if(!mimeType)throw Error("No compatible recorder. Try another browser.");
 return {mimeType,videoBitsPerSecond:width>720?8000000:4000000,audioBitsPerSecond:128000}
}
function lockExport(on,cancel){
 S.exporting=on;
 all("header,.rail,.stage,.page").forEach(el=>el.inert=on);
 if(on){
  const page=cancel.closest(".page");page.inert=false;
  for(const c of page.children)c.inert=c!==cancel;
 }else all(".page>*").forEach(c=>c.inert=false);
 cancel.hidden=!on;
}
async function capture(surface,audioTrack,begin,tick,stop,signal){
 let stream,rec,raf,wake;
 const parts=[],opts=recordSettings(surface.width,!!audioTrack);
 try{
  stream=surface.captureStream(30);
  if(audioTrack)stream.addTrack(audioTrack);
  rec=new MediaRecorder(stream,opts);
  return await new Promise((ok,fail)=>{
    let complete=false,last=-1,mark=performance.now();
    const checkVisible=()=>{if(document.hidden)fail(Error("Export paused by the browser. Keep the app visible and retry."))};
    signal.addEventListener("abort",()=>fail(Error("Export cancelled.")),{once:true});
    document.addEventListener("visibilitychange",checkVisible,{signal});
    rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
    rec.onerror=e=>fail(Error(e.error?.message||"Recording failed. Try 720p."));
    rec.onstop=()=>{
      if(!complete||!parts.length)return fail(Error("Recording stopped early. Try 720p."));
      ok(new Blob(parts,{type:rec.mimeType.split(";")[0]}))
    };
    function loop(){
      try{
        if(signal.aborted)return;
        const p=tick();
        if(p>=1){complete=true;rec.stop();return}
        if(p!==last){last=p;mark=performance.now()}
        if(performance.now()-mark>9000)throw Error("Playback stalled. Try a shorter selection.");
        raf=requestAnimationFrame(loop)
      }catch(e){fail(e)}
    }
    if(signal.aborted)return fail(Error("Export cancelled."));
    rec.start(500);Promise.resolve(begin()).then(loop,fail);
    navigator.wakeLock?.request("screen").then(w=>{if(signal.aborted||rec.state==="inactive")w.release();else wake=w}).catch(()=>{});
  })
 }finally{
   cancelAnimationFrame(raf);
   if(rec?.state==="recording")rec.stop();
   stop();stream?.getVideoTracks().forEach(t=>t.stop());wake?.release().catch(()=>{})
 }
}
function offer(id,blob,name){
 const link=byId(id),ext=blob.type.includes("mp4")?"mp4":"webm";
 link.href=URL.createObjectURL(blob);link.download=name+"."+ext;
 link.textContent="Download "+ext.toUpperCase()+" · "+(blob.size/1048576).toFixed(1)+" MB";link.hidden=false;
}
$("#cancelExport").onclick=()=>cancelRecording?.abort();
$("#export").onclick=async()=>{
 if(!selectionOK()||S.exporting||busy)return;
 const ctrl=cancelRecording=new AbortController(),start=trimStart(),end=trimEnd(),bar=$("#exportProgress");
 lockExport(true,$("#cancelExport"));video.pause();clearLink("download");
 try{
  progress(bar,0,"Preparing video…");
  ensureAudio();await AC.resume();await getMusic();await seekFrame(video,start);
  canvas.width=num('resolution');canvas.height=canvas.width*16/9;
  ctx.setTransform(canvas.width/W,0,0,canvas.width/W,0,0);draw();
  const blob=await capture(canvas,dest.stream.getAudioTracks()[0],()=>video.play(),()=>{
     draw();updateTime();const t=video.currentTime-start,p=t/(end-start);
     progress(bar,p,"Rendering · "+fmt(t)+" / "+fmt(end-start));
     return video.ended?1:p
  },()=>video.pause(),ctrl.signal);
  offer("download",blob,S.name+"-short");progress(bar,1,"Ready to download")
 }catch(e){progress(bar,0,e.message)}
 finally{ctrl.abort();lockExport(false,$("#cancelExport"));resizePreview();timeline()}
};

$("#yt").onchange = async () => {
  const url = val("yt").trim(); if (!url) return;
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(url));
    const d = await r.json();
    if (!val("credit")) $("#credit").value = "Credit: " + d.author_name;
  } catch {
    const id = (url.match(/(?:shorts\/|v=|youtu\.be\/)([\w-]{11})/) || [])[1];
    if (id && !val("credit")) $("#credit").value = "Source: youtu.be/" + id;
  }
  changed();
};


async function analyseReference(file){
 if(!file)return;
 const status=$("#refStatus"),v=document.createElement("video"),url=URL.createObjectURL(file),generation=S.generation;
 $("#applyReference").disabled=$("#loadRefUrl").disabled=$("#reference").disabled=true;
 v.muted=v.playsInline=true;v.preload="auto";v.src=url;
 try{
   await seekFrame(v,.001);
   if(!Number.isFinite(v.duration)||v.duration<=0)throw Error("Unknown video duration.");
   const c=document.createElement("canvas");c.width=64;c.height=96;
   const ctx=c.getContext("2d",{willReadFrequently:true}),step=Math.max(.5,v.duration/90);
   let previous,cuts=0,brightness=0,motion=0,count=0;
   for(let t=0;t<v.duration&&generation===S.generation;t+=step){
    await seekFrame(v,t);
    ctx.drawImage(v,0,0,64,96);const d=ctx.getImageData(0,0,64,96).data;
    let sum=0,delta=0;
    for(let i=0;i<d.length;i+=4){
      for(let j=i;j<i+3;j++){sum+=d[j];if(previous)delta+=Math.abs(d[j]-previous[j])}
    }
    if(previous){const change=delta/(d.length*.75);motion+=change;if(change>45)cuts++}
    brightness+=sum/(d.length*.75);previous=d;count++;
    status.textContent="Analysing locally · "+Math.round(t/v.duration*100)+"%";
   }
   if(generation!==S.generation)return;
   S.reference={duration:v.duration,width:v.videoWidth,height:v.videoHeight,brightness:Math.round(brightness/count),meanFrameChange:motion/Math.max(1,count-1),estimatedCuts:cuts};
   status.textContent=v.videoWidth+" × "+v.videoHeight+" · "+v.duration.toFixed(1)+" s · ~"+cuts+" cuts · Brightness "+Math.round(brightness/count/2.55)+"%";
 }catch(e){S.reference=null;status.textContent="Analysis failed. "+e.message}
 finally{release(v);URL.revokeObjectURL(url);$("#applyReference").disabled=!S.reference;$("#loadRefUrl").disabled=$("#reference").disabled=false}
}
$("#reference").onchange=e=>analyseReference(e.target.files[0]);
$("#applyReference").onclick=()=>{
 const ref=S.reference;if(!ref)return;
 applySettings({layout:ref.height>ref.width?"fill":"card",zoom:ref.meanFrameChange>20?3:7,grade:ref.brightness<90?"none":"cinema"});
 S.look="";changed();toast("Framing, zoom and colour applied.")
};
async function importVideoLink(inputId,statusId,isReference){
 const status=$("#"+statusId),button=$("#"+(isReference?"loadRefUrl":"loadSourceUrl"));
 button.disabled=true;
 try{
 const u=new URL(val(inputId).trim());if(!["https:","http:"].includes(u.protocol))throw new Error("Use an HTTP or HTTPS video URL.");
 const host=u.hostname.toLowerCase();
 $("#"+(isReference?"refEmbed":"sourceEmbed")).hidden=true;
 if(host==="facebook.com" || host.endsWith(".facebook.com") || host==="fb.watch"){
   const link=document.createElement("a");
   link.href=u.href;link.rel="noopener noreferrer";link.target="_blank";link.textContent="Open on Facebook";
   status.replaceChildren(link," · Upload an authorized file for frame analysis or editing. For animated news, select AI explainer above.");
   return;
 }
 if(host==="youtu.be"||host==="youtube.com"||host.endsWith(".youtube.com")){
 if(!isReference){$("#yt").value=u.href;await $("#yt").onchange();}
 const id=host==="youtu.be"?u.pathname.split("/")[1]:u.searchParams.get("v")||u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1];
 const frame=$("#"+(isReference?"refEmbed":"sourceEmbed"));
 if(id&&/^[\w-]{11}$/.test(id)){frame.src="https://www.youtube-nocookie.com/embed/"+id;frame.hidden=false;}
 status.textContent="YouTube link saved for preview"+(isReference?"":" and credit")+". To edit or analyse frames, upload an authorized video file (or direct media URL).";return;
 }
 status.textContent="Loading video from link…";
 const response=await fetch(u.href,{mode:"cors",credentials:"omit"});if(!response.ok)throw new Error("HTTP "+response.status);
 const blob=await response.blob();if(!blob.type.startsWith("video/"))throw new Error("Link must return a video file, not a webpage.");
 const file=new File([blob],u.pathname.split("/").pop()||"linked-video.mp4",{type:blob.type});
 if(isReference)await analyseReference(file);else if(!loadFile(file))return;
 status.textContent="Video imported: "+file.name;
 }catch(err){status.textContent="Unable to import: "+err.message+". Try a direct video URL with CORS enabled or upload the file.";}finally{button.disabled=false;}
}
$("#loadSourceUrl").onclick=()=>importVideoLink("sourceUrl","sourceUrlStatus",false);
$("#loadRefUrl").onclick=()=>importVideoLink("refUrl","refUrlStatus",true);



// Original vector scenes. The same clock drives preview, scrubbing and recording.
const surface=$("#toon"), g=surface.getContext("2d"), seek=$("#scrub"), play=$("#watch");
 const ink="#10152c",  mint="#69f4d7", coral="#ff7469", white="#fff9ec";

 g.lineJoin=g.lineCap="round";
 const box=(x,y,w,h,r,c,b=2)=>{
   g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill();
   if(b){g.lineWidth=b;g.strokeStyle=ink;g.stroke()}
 };
 function type(s,x,y,size,color,max=308,stroke=0){
   g.font='900 '+size+'px "RV Head",sans-serif';g.textAlign="center";g.textBaseline="middle";
   if(stroke){g.lineWidth=stroke;g.strokeStyle=ink;g.strokeText(s,x,y,max)}
   g.fillStyle=color;g.fillText(s,x,y,max);
 }
 let scenes=[],duration=0,voice=null,ac,source,raf,art=[],sceneIndex=-1;
 function sizeStory(width){
  surface.width=width;surface.height=width*16/9;g.setTransform(width/360,0,0,width/360,0,0);g.lineJoin=g.lineCap="round";
 }
 function paint(p){
   const time=p*duration,gold=val("storyAccent");
   if(!scenes.length)$("#sceneNumber").textContent="Empty";
   $("#clock").textContent=fmt(time)+" / "+fmt(duration);
   seek.value=p;
   if(!scenes.length){g.clearRect(0,0,360,640);return}
   const scene=scenes.find(a=>a.end>time)||scenes.at(-1);
   const {index:i,title,words}=scene, f=(time-scene.start)/(scene.end-scene.start);
   if(i!==sceneIndex){
     sceneIndex=i;$("#sceneNumber").textContent="Scene "+(i+1);
     all(".sceneItem").forEach((el,j)=>el.classList.toggle('now',j===i))
   }
   const mode=art[i]??(i===scenes.length-1&&i>0?5:i%5),last=mode===5;
   const bg=g.createLinearGradient(0,0,0,640);
   const theme=val("theme");
   bg.addColorStop(0,theme==="ocean"?"#0b2b42":theme==="plum"?"#361445":"#131935");
   bg.addColorStop(.66,theme==="ocean"?"#23aea6":theme==="plum"?"#bc67a2":["#8471ce","#428090","#ba626d","#4860bb","#348782","#8471ce"][mode]);bg.addColorStop(1,ink);
   g.fillStyle=bg;g.fillRect(0,0,360,640);
   for(let k=0;k<52;k++)box(k*97%360,(730+k*53-time*6)%640,2,2,1,"#ffffff63",0);
   // Night skyline and perspective floor
   for(let k=0;k<12;k++){
     const y=252+37*Math.sin(k*4+i);
     box(32*k-7,y,31,160,2,"#151e43aa",0);
     for(let j=0;j<5;j++)box(32*k,y+12+j*18,9,4,1,j%3?"#fff4b054":"#aed7ff55",0);
   }
   box(-3,355,366,288,0,"#171d43bf",0);
   g.strokeStyle="#aabaff40";g.lineWidth=1;
   for(let j=-6;j<=6;j++){g.beginPath();g.moveTo(180+30*j,355);g.lineTo(180+95*j,640);g.stroke()}
   for(let j=0;j<9;j++)box(0,355+j*j*5,360,1,0,"#abaeff30",0);
   const split=title.split(/\s+/), mid=Math.ceil(split.length/2);
   type(title.length<15?"AI EXPLAINED":split.slice(0,mid).join(" "),180,70,23,white,305,5);
   type(title.length<15?title:split.slice(mid).join(" "),180,99,26,gold,308,5);
   box(56,120,248,7,4,ink);box(56,120,Math.max(7,248*p),7,4,coral,0);
   g.save();
   const pop=1-Math.pow(1-Math.min(1,f*6),3);
   g.translate(180,260);g.scale(.85+.15*pop+.045*f,.85+.15*pop+.045*f);g.translate(-180,-260);
   const bob=Math.sin(time*3)*5;
   if(last){
     (title==="WHAT WOULD YOU DO?" && words.includes("cite")?["CITE","CHECK"]:["A","B"]).forEach((letter,j)=>{
       const x=102+j*153,y=193+Math.sin(time*3+j*3)*9;
       box(x-59,y,118,98,19,j?mint:coral,4);
       type(letter,x,y+50,letter.length>1?26:58,ink,105);
     });
     type("OR",180,243,18,white,60,5);
   }else if(mode===3){
     for(let k=0;k<3;k++)for(let j=0;j<4;j++){
       const x=82+98*k,y=181+j*43;
       if(k<2)for(let m=0;m<4;m++){
         g.beginPath();g.moveTo(x,y);g.lineTo(x+98,181+43*m);g.strokeStyle="#bcfaff88";g.lineWidth=1.5;g.stroke();
       }
       box(x-11,y-11,22,22,11,(Math.floor(time*4)+j+k)%4?white:gold);
     }
   }else{
     g.save();g.translate(206,252+bob);g.rotate(.06*Math.sin(time*2));
     box(-85,-94,170,189,11,ink);box(-91,-100,170,189,11,white,3);
     box(-76,-82,56,10,3,mode===2?coral:"#6c64e7",0);
     for(let j=0;j<6;j++){
       const length=(j%3===1?96:134)*Math.min(1,.25+f*5/(j+1));
       box(-75,-53+j*19,length,6,3,mode===1&&j<6*f?"#16a899":"#9ba5bb",0);
     }
     if(mode===2||mode===4){
       g.translate(22+24*Math.sin(time*3),12+bob);
       g.rotate(-.66);box(-7,28,14,64,7,ink);g.rotate(.66);
       box(-39,-39,78,78,39,mode===2?coral:mint,5);type(mode===2?"?":"✓",0,2,48,ink);
     }else type(mode===0?"?":"···",48,59,32,ink);
     g.restore();
   }
   // Floating studio mascot with antenna, articulated arms and blinking visor
   g.save();g.translate(last?180:77,343+bob);
   g.fillStyle="#10152c73";g.beginPath();g.ellipse(0,58-bob,44,7,0,0,7);g.fill();
   box(-4,-62,8,29,4,white);box(-9,-68,18,18,9,gold);
   for(const side of [-1,1]){
     g.save();g.translate(24*side,14);g.rotate(side*(1.1+.75*Math.sin(time*4+side)));
     box(-7,0,14,38,7,mint,3);g.restore();
   }
   box(-25,-3,50,46,17,white,3);box(-12,17,24,10,5,coral);
   box(-44,-46,88,58,19,mint,3);box(-36,-37,72,40,14,ink);
   for(const x of [-15,15])box(x-4,-25,8,time%3<.13?3:16,4,gold,0);
   g.restore();g.restore();
   const n=Math.min(words.length-1,Math.floor(f*words.length)), start=n-n%3;
   const phrase=words.slice(start,start+3);
   g.font='900 27px "RV Head",sans-serif';
   const widths=phrase.map(w=>g.measureText(w).width), total=widths.reduce((a,b)=>a+b)+9*(phrase.length-1);
   g.save();g.translate(180,num("storyPos")*6.4);g.scale(Math.min(1,304/total),1);
   let left=-total/2;
   phrase.forEach((w,j)=>{type(w,left+widths[j]/2,0,27,start+j===n?gold:white,widths[j]+1,6);left+=widths[j]+9});
   g.restore();
   type(val("byline"),180,526,12,white,285,3);
   type(String(i+1).padStart(2,"0")+"   /   "+scenes.length,180,549,11,mint);
 }


function pauseStory(){
 cancelAnimationFrame(raf);raf=null;
 if(source){source.stop();source.disconnect();source=null}
 playState(play,false)
}
function displayStory(p){
 paint(p);$("#storyNeedle").style.left=(p*100)+"%"
}
function showScenes(){
 const list=$("#sceneList");list.replaceChildren();
 scenes.forEach((scene,index)=>{
   const item=make("div","","sceneItem");
   item.classList.toggle("now",index===sceneIndex);
   const b=make("button",fmt(scene.start)+" · "+scene.title);b.onclick=()=>goScene(index);
   const row=make("div","","row"),select=make("select");
   select.setAttribute("aria-label","Scene "+(index+1)+" illustration");
   ["Automatic","Question","Paper","Search","Network","Check","Choice"].forEach((name,i)=>select.add(new Option(name,i-1)));
   select.value=art[index]??-1;
   select.onchange=()=>{art[index]=+select.value<0?null:+select.value;clearLink("movie");goScene(index);storyHistory.commit()};
   const remove=make("button","Remove");
   remove.onclick=()=>{
     const lines=val("storyText").split(/\n/).filter(l=>l.trim());lines.splice(index,1);art.splice(index,1);$("#storyText").value=lines.join("\n");
     buildStory();showScenes();storyHistory.commit()
   };
   row.append(select,remove);item.append(b,row);list.append(item)
 })
}
function goScene(index){
 if(!scenes.length||S.exporting)return;
 pauseStory();
 const scene=scenes[clamp(index,0,scenes.length-1)];
 displayStory((scene.start+(scene.end-scene.start)*.12)/duration);
}
function buildStory(p=0){
 pauseStory();clearLink("movie");$("#storyStatus").textContent="Keep this tab visible during export.";
 const lines=val("storyText").split(/\n/).map(s=>s.trim()).filter(Boolean);
 let count=0;sceneIndex=-1;
 scenes=lines.map((line,index)=>{
   const [head,...body]=line.split("|"),words=(body.join(" ").trim()||head.trim()||"…").split(/\s+/);
   const title=(body.length&&head.trim()?head.trim():words.slice(0,5).join(" ")).toUpperCase();
   const start=count;count+=words.length;return {index,title,words,start,end:count}
 });
 duration=count?(voice?.duration||count*60/num("readSpeed")):0;
 const strip=$("#sceneStrip");strip.replaceChildren();
 for(const s of scenes){
   s.start*=duration/count;s.end*=duration/count;
   const seg=make("span",String(s.index+1));seg.style.flex=String(s.words.length);strip.append(seg)
 }
 play.disabled=seek.disabled=$("#renderStory").disabled=!count;
 $("#storySummary").textContent=count?scenes.length+" scenes · "+duration.toFixed(1)+" s · "+(voice?"Voice track":"Silent"):"Write a script first.";
 displayStory(p);outputs();
}
const storyKeys=["storyText","theme","byline","storyAccent","storyPos","readSpeed"];
const storyHistory=historyFor(()=>JSON.stringify({values:storyKeys.map(val),art}),data=>{
  storyKeys.forEach((key,j)=>byId(key).value=data.values[j]);art=data.art;buildStory();showScenes()
},$("#storyUndo"),$("#storyRedo"));
storyKeys.forEach(id=>byId(id).oninput=()=>{buildStory(id==="storyText"?0:+seek.value);storyHistory.commit(id)});
$("#clearScript").onclick=()=>{$("#storyText").value="";art=[];buildStory();storyHistory.commit()};
$("#newScene").onclick=()=>{
 const el=$("#storyText"),line="New scene | Add your words here.";
 if(el.value.length+line.length+1>el.maxLength)return toast("The script is full.");
 el.value=(el.value.trim()+"\n"+line).trim();buildStory();storyHistory.commit();openPage("scriptPage");el.focus();el.setSelectionRange(el.value.length-line.length,el.value.length);el.scrollTop=el.scrollHeight
};
$("#nextScene").onclick=()=>goScene(sceneIndex+1);
$("#prevScene").onclick=()=>goScene(sceneIndex-1);
seek.oninput=()=>{pauseStory();displayStory(+seek.value)};
function mode(on){
 if(S.exporting||busy)return;
 if(on)video.pause();else pauseStory();
 if(on){$("#sourceEmbed").removeAttribute("src");$("#sourceEmbed").hidden=true;$("#refEmbed").removeAttribute("src");$("#refEmbed").hidden=true}
 $("#editor").hidden=on;$("#story").hidden=!on;
 $("#storyMode").setAttribute("aria-pressed",on);$("#editMode").setAttribute("aria-pressed",!on);
 shell.classList.remove("tall");
 if(on)displayStory(+seek.value);else if(!S.file)demo()
}
$("#storyMode").onclick=()=>mode(true);
$("#editMode").onclick=()=>mode(false);
const narration=$("#narration"),statusText=$("#storyStatus");
narration.onchange=async()=>{
 const file=narration.files[0];if(!file)return;
 pauseStory();narration.disabled=true;$("#renderStory").disabled=play.disabled=true;
 try{
   ac ||= new AudioContext();voice=await ac.decodeAudioData(await file.arrayBuffer());
   $("#voiceInfo").textContent=file.name+" · Timed by word count. Preview to check alignment.";
 }catch{voice=null;$("#voiceInfo").textContent="Could not read track. Try MP3 or WAV. Export will be silent."}
 finally{narration.value="";narration.disabled=false;$("#removeVoice").hidden=!voice;buildStory()}
};
$("#removeVoice").onclick=()=>{voice=null;$("#voiceInfo").textContent="Silent animation · timing based on reading speed.";$("#removeVoice").hidden=true;buildStory()};
function startVoice(offset,output){
 if(!voice)return;
 source=ac.createBufferSource();source.buffer=voice;source.connect(ac.destination);if(output)source.connect(output);source.start(0,offset)
}
play.onclick=async()=>{
 if(raf){pauseStory();return}
 const offset=+seek.value>=1?0:+seek.value*duration;
 if(voice)await ac.resume();
 const now=()=>voice?ac.currentTime:performance.now()/1000;
 const start=now()-offset;startVoice(offset);playState(play,true);
 function tick(){
   const p=Math.min(1,(now()-start)/duration);displayStory(p);
   if(p<1)raf=requestAnimationFrame(tick);else pauseStory()
 }
 tick();
};
surface.onclick=()=>play.click();
$("#stopStory").onclick=()=>cancelRecording?.abort();
$("#renderStory").onclick=async()=>{
 if(S.exporting||!scenes.length||narration.disabled)return;
 pauseStory();clearLink("movie");lockExport(true,$("#stopStory"));
 const ctrl=cancelRecording=new AbortController();
 let output,zero;
 try{
  if(voice){await ac.resume();output=ac.createMediaStreamDestination()}
  const now=()=>voice?ac.currentTime:performance.now()/1000;
  sizeStory(num("storyRes"));displayStory(0);
  const blob=await capture(surface,output?.stream.getAudioTracks()[0],()=>{
    zero=now();startVoice(0,output)
  },()=>{
    const p=Math.min(1,(now()-zero)/duration);
    displayStory(p);statusText.textContent="Rendering · "+Math.round(p*100)+"%";return p
  },pauseStory,ctrl.signal);
  offer("movie",blob,"AI-explainer");statusText.textContent="Ready to download.";
 }catch(e){statusText.textContent=e.message}
 finally{ctrl.abort();output?.stream.getTracks().forEach(t=>t.stop());lockExport(false,$("#stopStory"));resizeAll()}
};
function resizeAll(){
 if(S.exporting)return;
 resizePreview();sizeStory(matchMedia("(max-width:800px)").matches?360:540);displayStory(+seek.value)
}
addEventListener('resize',resizeAll);
addEventListener("visibilitychange",()=>{if(document.hidden&&!S.exporting){video.pause();pauseStory()}});
resizeAll();buildStory();mode(location.hash==="#explainer");
document.fonts.ready.then(()=>{if(!S.exporting){draw();displayStory(+seek.value)}});

