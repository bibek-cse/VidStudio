'use strict';
const el=id=>document.getElementById(id);
const video=el('srcVideo'),canvas=el('screen'),ctx=canvas.getContext('2d');
const start=()=>Number(el('start').value), end=()=>Number(el('end').value);
const message=t=>el('msg').textContent=t;
const id=new URLSearchParams(location.search).get('v');
const ref=/^[a-zA-Z0-9_-]{11}$/.test(id||'')?id:null;
let src='',credit='',result='',busy=false,cancelled=false,context,audio;
const portrait=new Image();
portrait.src='lotus.webp';
portrait.onload=()=>{if(!src&&!ref)refresh()};
const demo=`0 Gusse mein
1.3 reply likh diya?
3 *Send mat karo.
4.9 Phone rakho.
6.5 Ek saans lo.
8.2 “Tum hamesha…” ko
10 “Mujhe bura laga”
11.9 se replace karo.
13.4 Phir baat karo.`;
function reference(cut=false){
 const range=cut?'&start='+Math.floor(start())+'&end='+Math.ceil(end())+'&autoplay=1':'&start=0&end=15';
 el('yt').src='https://www.youtube-nocookie.com/embed/'+ref+'?cc_load_policy=1&cc_lang_pref=hi'+range;
 el('original').href='https://www.youtube.com/watch?v='+ref+'&t='+Math.floor(start())+'s';
}
if(ref){
 credit='YouTube • '+ref;
 el('reference').hidden=false;el('refname').textContent=credit;reference();
 fetch('data/videos.json').then(r=>r.json()).then(d=>{
  const v=d.videos.find(v=>v.id===ref);
  if(!v)return;
  el('refname').textContent=v.title;
  if(!el('hook').value)el('hook').value=hooks[ref]||v.title.split('#')[0].slice(0,54);
  const newCredit=d.channels[v.src].handle+' • '+ref;
  if(el('credit').value===credit)el('credit').value=newCredit;
  credit=newCredit;refresh();
 }).catch(()=>{});
 el('sample').onclick=()=>{try{validateRange();reference(true)}catch(e){el('refname').textContent=e.message}};
}
el('lines').value=ref?'':demo;
el('hook').value=ref?'':'Gusse mein *reply karna zaroori hai?';
el('layout').onchange=()=>{el('headline').hidden=el('layout').value!=='lesson';refresh()};
if(ref){el('credit').value=credit;el('hint').textContent='Select timestamps below to preview the reference. Load the matching file to export.'}
function validateRange(){
 if(!el('start').value||!el('end').value||start()<0||end()-start()<1||end()-start()>60)throw Error('Choose a 1–60 second excerpt.');
 if(src&&(!Number.isFinite(video.duration)||end()>video.duration+.001))throw Error('Cut exceeds the source duration.');
 if(src&&start()===0&&end()>=video.duration-.001)throw Error('Select an excerpt, not the entire source.');
}
function cues(){
 const arr=[];const duration=end()-start();
 for(const line of el('lines').value.trim().split(/\n/)){
  const m=line.trim().match(/^(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?\s+(.+)$/);
  if(!m)throw Error('Add timed captions, e.g. 0 Man ko shaant kaise karein?');
  const t=+m[1],until=m[2]?+m[2]:undefined,text=m[3].trim();
  if(until!==undefined&&(until<=t||until>duration+.0001)||arr.at(-1)?.until>t)throw Error('Check for overlapping or out-of-range captions.');
  if(t>=duration||(arr.length&&t<=arr.at(-1).t))throw Error('Caption times must increase and fall inside the cut.');
  if(text.split(/\s+/).some(w=>w.length>24))throw Error('Shorten words longer than 24 characters.');
  arr.push({t,text,until});
 }
 return arr;
}
const clamp=(v,max)=>Math.max(0,Math.min(v,max));
function headline(){
 const words=el('hook').value.trim().split(/\s+/);
 let size=49,rows;
 do{
  ctx.font='900 '+size+'px Arial,sans-serif';
  rows=[{width:0,parts:[]}];
  for(const word of words){
   const text=word.replaceAll('*',''),width=ctx.measureText(text).width;
   if(rows.at(-1).width+width>600&&rows.at(-1).parts.length)rows.push({width:0,parts:[]});
   const row=rows.at(-1);
   row.parts.push({text,width,gold:word.startsWith('*')});row.width+=width+11;
  }
  if(rows.length<=2&&rows.every(r=>r.width<=620))break;
  size-=2;
 }while(size>14);
 rows.forEach((row,i)=>{
  let x=355-(row.width-11)/2;
  for(const part of row.parts){
   ctx.fillStyle=part.gold?'#ffda52':'white';
   ctx.fillText(part.text,x+part.width/2,144+(i-(rows.length-1)/2)*size*1.15,590);
   x+=part.width+11;
  }
 });
}
function draw(t,arr){
 const w=720,h=1280,lesson=el('layout').value==='lesson',top=lesson?212:0,frameH=lesson?738:h;
 const style=el('style').value;
 // Measure from the picture bounds, including when the clip is letterboxed.
 const captionY=top+frameH*Number(el('level').value)/100;
 ctx.fillStyle='#130f1e';ctx.fillRect(0,0,w,h);
 if(src&&video.readyState>=2){
  const W=video.videoWidth,H=video.videoHeight;
  const sw=Math.min(W,H*w/frameH)/+el('zoom').value,sh=sw*frameH/w;
  const x=clamp(W*el('x').value/100-sw/2,W-sw),y=clamp(H*el('y').value/100-sh*.37,H-sh);
  ctx.drawImage(video,x,y,sw,sh,0,top,w,frameH);
 }else if(!src&&!ref){
  if(portrait.naturalWidth){
   const side=portrait.naturalWidth;
   const size=lesson?frameH:1110;
   ctx.drawImage(portrait,0,0,side,side,(w-size)/2,lesson?top:84,size,size);
  }
 }
 const shade=ctx.createLinearGradient(0,top,0,top+frameH);
 const alpha=Number(el('dark').value)/100;
 const tint=x=>'rgba(5,4,12,'+(x*alpha)+')';
 const pivot=(captionY-top)/frameH;
 shade.addColorStop(0,tint(.13));
 shade.addColorStop(pivot-.23,tint(.02));
 shade.addColorStop(pivot-.035,tint(.8));
 shade.addColorStop(pivot+.08,tint(.94));
 shade.addColorStop(1,tint(.97));
 ctx.fillStyle=shade;ctx.fillRect(0,top,w,frameH);
 ctx.textAlign='center';
 if(lesson){
  ctx.fillStyle='#090810';ctx.fillRect(0,0,w,top);ctx.fillRect(0,top+frameH,w,h-top-frameH);
 }
 if(lesson){
  ctx.save();ctx.shadowColor='black';ctx.shadowBlur=10;headline();ctx.restore();
 }
 ctx.font='bold 23px Arial';ctx.fillStyle='#ffda84';ctx.fillText('R A D H E   V A N I',338,980);
 ctx.font='bold 21px sans-serif';ctx.fillStyle='white';ctx.fillText(el('credit').value,338,1018,550);
 if(!src&&!ref){ctx.font='19px Arial';ctx.fillText('AI illustration · Original reflection, not a quote',338,1052,550)}
 const index=arr.findLastIndex(c=>c.t<=t),cue=arr[index];
 if(cue&&(cue.until===undefined||t<cue.until)){
  const words=(style==='bold'?cue.text.toUpperCase():cue.text).split(/\s+/),duration=(cue.until??arr[index+1]?.t??end()-start())-cue.t;
  const active=Math.min(words.length-1,Math.floor((t-cue.t)*words.length/duration));
  const emphasis=words.some(w=>w.startsWith('*'))?-1:words.reduce((best,w,i)=>w.length>words[best].length?i:best,0);
  let size=style==='bold'?72:68,rows;
  do{
   ctx.font=(style==='bold'?'italic ':'')+'900 '+size+'px Arial, sans-serif';rows=[[]];
   words.forEach((word,i)=>{
    const text=word.replaceAll('*',''),width=ctx.measureText(text).width;
    if(rows.at(-1).length&&rows.at(-1).reduce((a,b)=>a+b.width+14,0)+width>578)rows.push([]);
    rows.at(-1).push({text,width,i});
   });
   if(rows.length<=2&&rows.flat().every(w=>w.width<=578))break;
   size-=2;
  }while(size>=26);
  ctx.save();ctx.shadowColor='#000b';ctx.shadowBlur=6;ctx.shadowOffsetY=4;
  ctx.lineJoin='round';ctx.lineWidth=7;ctx.strokeStyle='#100919';
  rows.forEach((row,j)=>{
   let x=338-(row.reduce((a,b)=>a+b.width+14,0)-14)/2;
   const y=captionY+size*.35+(j-(rows.length-1)/2)*size*1.13;
   row.forEach(({text,width,i})=>{
    ctx.fillStyle=(style==='karaoke'?i===active:i===emphasis||words[i].startsWith('*'))?'#ffd052':'#ffffff';
    ctx.strokeText(text,x+width/2,y);ctx.fillText(text,x+width/2,y);x+=width+14;
   });
  });
  ctx.restore();
 }else if(!src&&ref){ctx.font='bold 34px sans-serif';ctx.fillText('Load source footage',360,650)}
}
function refresh(){
 el('heightReadout').textContent=el('level').value+'%';
 if(busy)return;
 if(result){URL.revokeObjectURL(result);result='';el('save').hidden=true}
 let arr=[];try{arr=cues()}catch{}
 draw(src?Math.max(0,video.currentTime-start()):0,arr);
}
for(const key of ['start','end','x','y','zoom','credit','lines','style','level','hook','dark','track'])el(key).oninput=refresh;
el('start').onchange=()=>{if(src&&start()>=0&&start()<video.duration)video.currentTime=start();refresh()};
video.onloadeddata=()=>{
 el('end').value=Math.min(end(),Math.floor(video.duration*100)/100);
 if(!ref){el('start').value=0;el('end').value=Math.min(15,Math.floor(video.duration*.75*100)/100)}
 if(start()<video.duration){
  if('FaceDetector' in window){
   if(start()!==video.currentTime)video.addEventListener('seeked',()=>findFace(true),{once:true});
   else findFace(true);
  }
  video.currentTime=start();
 }
 el('hint').textContent='Source: '+video.duration.toFixed(2)+' seconds. Pause and tap the face to frame it.';refresh();
};
video.onerror=()=>message('Cannot decode this video. Try another file or format.');
video.onseeked=video.ontimeupdate=()=>{if(!busy&&!result)refresh()};
el('file').onchange=()=>{
 const f=el('file').files[0];if(!f)return;
 video.pause();if(src)URL.revokeObjectURL(src);el('x').value=50;el('y').value=40;el('zoom').value=1;
 src=URL.createObjectURL(f);video.hidden=false;video.src=src;
 el('lines').value='';el('hook').value=hooks[ref]||'';el('credit').value=credit;message('Add the spoken words and source credit.');refresh();
};
function focusAt(x,y){
 el('x').value=100*x;el('y').value=100*y;refresh();
}
video.onclick=e=>{
 if(busy)return;
 const box=video.getBoundingClientRect();
 const scale=Math.min(box.width/video.videoWidth,box.height/video.videoHeight);
 focusAt(.5+(e.clientX-box.left-box.width/2)/(video.videoWidth*scale),.5+(e.clientY-box.top-box.height/2)/(video.videoHeight*scale));
};
async function findFace(automatic=false){
 const selectedSource=src,position=video.currentTime;
 if(!src||busy)return;

 try{
  const faces=await new FaceDetector({fastMode:true}).detect(video);
  const r=faces.sort((a,b)=>b.boundingBox.width-a.boundingBox.width)[0].boundingBox;
  if(busy||src!==selectedSource||Math.abs(video.currentTime-position)>.1)return;
  focusAt((r.x+r.width/2)/video.videoWidth,(r.y+r.height/2)/video.videoHeight);
  message('Face centered. Check framing throughout the cut.');
 }catch{if(!automatic)message('Face detection unavailable. Pause and tap the face in the source video.')}
};
el('face').onclick=()=>findFace();
for(const [button,key] of [['inPoint','start'],['outPoint','end']]){
 el(button).onclick=()=>{if(src){el(key).value=video.currentTime.toFixed(2);refresh()}};
}
el('stamp').onclick=()=>{
 const input=el('lines');input.value+=(input.value.trim()?'\n':'')+Math.max(0,video.currentTime-start()).toFixed(2)+' ';input.focus();refresh();
};
function stamp(t){return new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',')}
el('subs').onclick=()=>{
 try{
  validateRange();const arr=cues();
  const text=arr.map(({t,text},i)=>[i+1,stamp(t)+' --> '+stamp(arr[i].until??arr[i+1]?.t??end()-start()),text.replaceAll('*',''),''].join('\r\n')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/x-subrip'}));a.download='RadheVani-Hinglish.srt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 }catch(e){message(e.message)}
};
let mixBus;
el('music').onchange=()=>{el('trackPick').hidden=el('music').value!=='custom';refresh()};
el('volume').oninput=()=>{el('percent').textContent=el('volume').value+'%';refresh()};
function lock(on){
 busy=on;
 for(const k of ['file','words','mix','edit','play','export','sample'])el(k).disabled=on;
 el('cancel').hidden=!on;video.controls=!on;
}
el('cancel').onclick=()=>{cancelled=true};
async function run(record){
 let stream,recorder,finished,bed;
 try{
  if(ref&&!src)throw Error('Load the matching source file to render. To preview YouTube use the reference button.');
  validateRange();const arr=cues();
  if(arr.some(c=>c.text.length>54))throw Error('Use Split into phrases before export.');
  if(!el('credit').value.trim())throw Error('Add a source credit first.');
  if(src&&video.readyState<2)throw Error('Wait for a playable video.');
  cancelled=false;video.pause();refresh();lock(true);
  if(ref)reference();
  const music=el('music').value;
  const withBed=music!=='none'&&Number(el('volume').value)>0;
  if(src||withBed){
   if(!context){
    context=new AudioContext();const node=context.createMediaElementSource(video);
    audio=context.createMediaStreamDestination();
    const limiter=context.createDynamicsCompressor();
    limiter.threshold.value=-4;limiter.ratio.value=12;limiter.knee.value=3;
    limiter.connect(audio);limiter.connect(context.destination);
    node.connect(limiter);mixBus=limiter;
   }
   await context.resume();
   if(withBed){
    message('Preparing music…');
    const file=el('track').files[0];
    if(music==='custom'&&!file)throw Error('Select a licensed audio file or switch music off.');
    const bytes=music==='custom'?await file.arrayBuffer():await (await fetch('evening.mp3')).arrayBuffer();
    bed=context.createBufferSource();bed.buffer=await context.decodeAudioData(bytes);
    bed.loop=true;
   }
   if(src&&(video.currentTime!==start()||video.seeking)){
    await new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(Error('Could not seek to start.')),8000);
     video.addEventListener('seeked',()=>{clearTimeout(timeout);resolve()},{once:true});video.currentTime=start();
    });
   }
  }
  draw(0,arr);
  if(record){
   const mimeType=['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm'].find(m=>window.MediaRecorder?.isTypeSupported(m));
   if(!mimeType||!canvas.captureStream)throw Error('Video recording unavailable in this browser. Try Chrome.');
   stream=canvas.captureStream(30);
   if(src||withBed)stream.addTrack(audio.stream.getAudioTracks()[0].clone());
   recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4500000});
   const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   let failed=false;recorder.onerror=()=>{failed=true;cancelled=true};
   finished=new Promise(resolve=>{recorder.onstop=()=>resolve(failed?null:new Blob(chunks,{type:mimeType.split(';')[0]}))});
   recorder.start();
  }
  if(src)await video.play();
  if(bed){
   const g=context.createGain(),t=context.currentTime,len=end()-start(),gain=Number(el('volume').value)/100;
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.2);
   g.gain.setValueAtTime(gain,t+len-Math.min(.65,len/3));
   g.gain.linearRampToValueAtTime(0,t+len);
   bed.connect(g);g.connect(mixBus);bed.start(t);bed.stop(t+len);
  }
  const origin=performance.now(),duration=end()-start();
  while(!cancelled){
   const t=src?video.currentTime-start():(performance.now()-origin)/1000;
   if(t>=duration||src&&video.ended)break;
   if(document.hidden||performance.now()-origin>duration*1000+8000||src&&video.paused){cancelled=true;break}
   draw(Math.max(0,t),arr);
   message((record?'Exporting ':'Preview ')+Math.max(0,t).toFixed(1)+' / '+duration.toFixed(1)+'s');
   await new Promise(r=>setTimeout(r,25));
  }
  video.pause();
  if(recorder?.state==='recording')recorder.stop();
  if(record){
   const blob=await finished;
   if(!blob?.size)throw Error('Recording failed. Try Chrome or another source.');
   if(!cancelled){
    result=URL.createObjectURL(blob);
    const a=el('save');a.href=result;a.hidden=false;
    a.download='RadheVani-'+(ref||'Short')+'-'+start()+'.'+blob.type.split('/')[1];a.textContent='↓ Download '+a.download;
   }
  }
  message(cancelled?'Stopped. Keep this tab visible while rendering.':record?'Your cut is ready.':'Preview complete.');
 }catch(e){message(e.message)}
 finally{
  video.pause();if(recorder?.state==='recording')recorder.stop();
  if(bed){try{bed.stop()}catch{}bed.disconnect()}
  stream?.getTracks().forEach(track=>track.stop());lock(false);
 }
}
el('play').onclick=()=>run(false);el('export').onclick=()=>run(true);
refresh();
el('import').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  validateRange();
  const toSec=s=>s.replace(',','.').split(':').reduce((n,x)=>n*60+Number(x),0);
  const lines=[];
  for(const block of (await file.text()).trim().replace(/\r/g,'').split(/\n\s*\n/)){
   const parts=block.split('\n'),i=parts.findIndex(x=>x.includes('-->'));
   if(i<0)continue;
   const [from,to]=parts[i].trim().split(/\s*-->\s*/).map(toSec);
   if(!Number.isFinite(from+to)||from>=end()||to<=start())continue;
   const words=parts.slice(i+1).join(' ').replace(/<[^>]+>/g,'').trim();
   if(words)lines.push(Math.max(0,from-start()).toFixed(3)+'-'+(Math.min(end(),to)-start()).toFixed(3)+' '+words);
  }
  if(!lines.length)throw Error('No captions overlap this cut.');
  el('lines').value=lines.join('\n');refresh();
  const parsed=cues();
  if(parsed.some(c=>c.text.split(/\s+/).length>4))el('split').click();
  else message('Imported '+lines.length+' cues. Review the wording before export.');
 }catch(e){message(e.message)}
 finally{el('import').value=''}
};
el('split').onclick=()=>{
 try{
  validateRange();
  const arr=cues(),lines=[];
  arr.forEach(({t,text,until},i)=>{
   const words=text.split(/\s+/);
   const duration=(until??arr[i+1]?.t??end()-start())-t;
   let offset=0;
   while(offset<words.length){
    const remaining=words.length-offset;
    let n=remaining<=4?remaining:remaining===6?3:remaining===5?3:4;
    for(let j=2;j<n;j++){
     if(/[.,?!।]$/.test(words[offset+j-1])&&remaining-j>=2){n=j;break}
    }
    while(n>1&&words.slice(offset,offset+n).join(' ').length>40)n--;
    const at=k=>(t+duration*k/words.length).toFixed(3);
    lines.push(at(offset)+'-'+at(offset+n)+' '+words.slice(offset,offset+n).join(' '));
    offset+=n;
   }
  });
  el('lines').value=lines.join('\n');refresh();message('Check these estimated phrase times against the audio.');
 }catch(e){message(e.message)}
};
