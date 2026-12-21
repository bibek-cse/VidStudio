'use strict';
const el=id=>document.getElementById(id);
const video=el('srcVideo'),canvas=el('screen'),ctx=canvas.getContext('2d');
const start=()=>Number(el('start').value), end=()=>Number(el('end').value);
const message=t=>el('msg').textContent=t;
const id=new URLSearchParams(location.search).get('v');
const ref=/^[a-zA-Z0-9_-]{11}$/.test(id||'')?id:null;
let src='',credit='',result='',busy=false,cancelled=false,context,audio;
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
 const range=cut?'&start='+Math.floor(start())+'&end='+Math.ceil(end())+'&autoplay=1':'';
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
  const newCredit=d.channels[v.src].handle+' • '+ref;
  if(el('credit').value===credit)el('credit').value=newCredit;
  credit=newCredit;refresh();
 }).catch(()=>{});
 el('sample').onclick=()=>{try{validateRange();reference(true)}catch(e){el('refname').textContent=e.message}};
}
el('lines').value=ref?'':demo;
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
  if(text.length>54||text.split(/\s+/).some(w=>w.length>24))throw Error('Split long captions into shorter phrases.');
  arr.push({t,text,until});
 }
 return arr;
}
const clamp=(v,max)=>Math.max(0,Math.min(v,max));
function draw(t,arr){
 const w=720,h=1280;
 ctx.fillStyle='#130f1e';ctx.fillRect(0,0,w,h);
 if(src&&video.readyState>=2){
  const W=video.videoWidth,H=video.videoHeight;
  const sw=Math.min(W,H*9/16)/+el('zoom').value,sh=sw*16/9;
  const x=clamp(W*el('x').value/100-sw/2,W-sw),y=clamp(H*el('y').value/100-sh*.37,H-sh);
  ctx.drawImage(video,x,y,sw,sh,0,0,w,h);
 }else if(!src&&!ref){
  const glow=ctx.createRadialGradient(360,428,6,360,428,590);
  glow.addColorStop(0,'#ab5236');glow.addColorStop(.48,'#512342');glow.addColorStop(1,'#140f21');
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  ctx.save();ctx.translate(360,428);ctx.strokeStyle='#ffce78';ctx.lineWidth=3;
  for(let i=0;i<12;i++){
   ctx.rotate(Math.PI/6);ctx.beginPath();ctx.moveTo(0,0);
   ctx.bezierCurveTo(-68,-65,-46,-130,0,-182);ctx.bezierCurveTo(46,-130,68,-65,0,0);ctx.stroke();
  }
  ctx.beginPath();ctx.arc(0,0,26,0,Math.PI*2);ctx.fillStyle='#ffde8d';ctx.fill();ctx.restore();
 }
 const shade=ctx.createLinearGradient(0,0,0,h);
 shade.addColorStop(0,'#080513ad');shade.addColorStop(.32,'#08051300');shade.addColorStop(.73,'#080513bc');shade.addColorStop(1,'#080513e0');
 ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
 ctx.textAlign='center';ctx.font='bold 28px Georgia';ctx.fillStyle='#ffda84';ctx.fillText('R A D H E   V A N I',360,106);
 ctx.font='bold 23px sans-serif';ctx.fillStyle='white';ctx.fillText(el('credit').value,350,1025,560);
 const index=arr.findLastIndex(c=>c.t<=t),cue=arr[index];
 if(cue&&(cue.until===undefined||t<cue.until)){
  const words=cue.text.split(/\s+/),duration=(cue.until??arr[index+1]?.t??end()-start())-cue.t;
  const active=Math.min(words.length-1,Math.floor((t-cue.t)*words.length/duration));
  let size=70,rows;
  do{
   ctx.font='900 '+size+'px Arial, sans-serif';rows=[[]];
   words.forEach((word,i)=>{
    const text=word.replaceAll('*',''),width=ctx.measureText(text).width;
    if(rows.at(-1).length&&rows.at(-1).reduce((a,b)=>a+b.width+14,0)+width>578)rows.push([]);
    rows.at(-1).push({text,width,i});
   });
   if(rows.length<=2&&rows.flat().every(w=>w.width<=578))break;
   size-=2;
  }while(size>=26);
  ctx.lineJoin='round';ctx.lineWidth=10;ctx.strokeStyle='#100919';
  rows.forEach((row,j)=>{
   let x=338-(row.reduce((a,b)=>a+b.width+14,0)-14)/2;
   const y=861+(j-(rows.length-1)/2)*size*1.2;
   row.forEach(({text,width,i})=>{
    ctx.fillStyle=i===active||words[i].startsWith('*')?'#ffd052':'#ffffff';
    ctx.strokeText(text,x+width/2,y);ctx.fillText(text,x+width/2,y);x+=width+14;
   });
  });
 }else if(!src&&ref){ctx.font='bold 34px sans-serif';ctx.fillText('Load source footage',360,650)}
}
function refresh(){
 if(busy)return;
 if(result){URL.revokeObjectURL(result);result='';el('save').hidden=true}
 let arr=[];try{arr=cues()}catch{}
 draw(src?Math.max(0,video.currentTime-start()):0,arr);
}
for(const key of ['start','end','x','y','zoom','credit','lines'])el(key).oninput=refresh;
el('start').onchange=()=>{if(src&&start()>=0&&start()<video.duration)video.currentTime=start();refresh()};
video.onloadeddata=()=>{
 el('end').value=Math.min(end(),Math.floor(video.duration*100)/100);
 if(!ref){el('start').value=0;el('end').value=Math.min(15,Math.floor(video.duration*.75*100)/100)}
 if(start()<video.duration)video.currentTime=start();
 el('hint').textContent='Source: '+video.duration.toFixed(2)+' seconds. Pause and tap the face to frame it.';refresh();
};
video.onerror=()=>message('Cannot decode this video. Try another file or format.');
video.onseeked=video.ontimeupdate=()=>{if(!busy&&!result)refresh()};
el('file').onchange=()=>{
 const f=el('file').files[0];if(!f)return;
 video.pause();if(src)URL.revokeObjectURL(src);
 src=URL.createObjectURL(f);video.hidden=false;video.src=src;
 el('lines').value='';el('credit').value=credit;message('Add the spoken words and source credit.');refresh();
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
el('face').onclick=async()=>{
 try{
  const faces=await new FaceDetector({fastMode:true}).detect(video);
  const r=faces.sort((a,b)=>b.boundingBox.width-a.boundingBox.width)[0].boundingBox;
  focusAt((r.x+r.width/2)/video.videoWidth,(r.y+r.height/2)/video.videoHeight);
  message('Face centered. Check framing throughout the cut.');
 }catch{message('Face detection unavailable. Pause and tap the face in the source video.')}
};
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
function lock(on){
 busy=on;
 for(const k of ['file','words','edit','play','export','sample'])el(k).disabled=on;
 el('cancel').hidden=!on;video.controls=!on;
}
el('cancel').onclick=()=>{cancelled=true};
async function run(record){
 let stream,recorder,finished;
 try{
  if(ref&&!src)throw Error('Load the matching source file to render. To preview YouTube use the reference button.');
  validateRange();const arr=cues();
  if(!el('credit').value.trim())throw Error('Add a source credit first.');
  if(src&&video.readyState<2)throw Error('Wait for a playable video.');
  cancelled=false;video.pause();refresh();lock(true);
  if(ref)reference();
  if(src){
   if(!context){
    context=new AudioContext();const node=context.createMediaElementSource(video);
    audio=context.createMediaStreamDestination();node.connect(audio);node.connect(context.destination);
   }
   await context.resume();
   if(video.currentTime!==start()||video.seeking){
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
   if(src)stream.addTrack(audio.stream.getAudioTracks()[0].clone());
   recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4500000});
   const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   let failed=false;recorder.onerror=()=>{failed=true;cancelled=true};
   finished=new Promise(resolve=>{recorder.onstop=()=>resolve(failed?null:new Blob(chunks,{type:mimeType.split(';')[0]}))});
   recorder.start();
  }
  if(src)await video.play();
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
  el('lines').value=lines.join('\n');refresh();cues();message('Imported '+lines.length+' cues. Review the wording before export.');
 }catch(e){message(e.message)}
 finally{el('import').value=''}
};
