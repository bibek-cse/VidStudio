const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// Each four-second cue is original editorial writing, never a quoted transcript.
const episodes = [
 ["मन की शांति",[
 ["मन कैसे *शांत हो?","How can the mind find quiet?"],
 ["माला हाथ में है। *मन कहाँ है?","Your beads are in your hand. Where is your mind?"],
 ["शायद कल की *किसी बात में।","Perhaps in yesterday’s conversation."],
 ["ध्यान भटका तो *खुद को मत डाँटो।","When attention wanders, be gentle with yourself."],
 ["अगले मनके से *फिर शुरू करो।","Begin again with the next bead."]]],
 ["परिवार",[
 ["बच्चा आपका *समय माँगता है","Your child is asking for your time."],
 ["आज उसने कहा, *मेरी बात सुनो।","Today they said, “Listen to me.”"],
 ["हमने कहा, *बस एक मिनट।","We said, “Just a minute.”"],
 ["आज फ़ोन रखकर *पूछें, फिर क्या हुआ?","Put the phone down and ask, “What happened next?”"],
 ["इस बार *पूरा जवाब सुनें।","This time, stay for the whole answer."]]],
 ["क्रोध",[
 ["गुस्से में *क्या कहें?","What can we say in anger?"],
 ["जवाब लिख लिया? *अभी भेजें नहीं।","Typed your reply? Hold it for a moment."],
 ["पहले पढ़ें, *चोट कहाँ लगी?","Read it back. What hurt you?"],
 ["“तुम हमेशा…” की जगह *“मुझे दुख हुआ” कहें।","Try “I felt hurt” instead of “You always…”"],
 ["फिर पूछें, *क्या हम बात करें?","Then ask, “Can we talk?”"]]],
 ["सेवा",[
 ["सेवा कहाँ से *शुरू करें?","Where does service begin?"],
 ["आज खाने के बाद *ज़रा रुकिए।","Pause after dinner tonight."],
 ["रोज़ आख़िरी थाली *कौन उठाता है?","Who clears the last plate every day?"],
 ["आज वो काम *आप कर लीजिए।","Take that task on yourself today."],
 ["कल भी याद रहे, *तो आदत बन जाए।","Remember again tomorrow. Let it become a habit."]]]
];
const hinglish=[
 ["Man ko *shaant kaise karein?", "Haath mein mala hai. *Man kahaan hai?", "Shayad kal ki *kisi baat mein.", "Focus hata? *Khud ko mat daanto.", "Agla manka. *Phir se shuru karo."],
 ["Bachche ko *aapka time chahiye.", "Usne kaha, *meri baat suno.", "Hum bole, *bas ek minute.", "Phone rakho. Poochho, *phir kya hua?", "Is baar *poori baat suno."],
 ["Gusse mein *kya bolein?", "Reply likh liya? *Abhi send mat karo.", "Socho, *kis baat se hurt hua?", "“Tum hamesha” ki jagah *“Mujhe bura laga.”", "Phir poochho, *baat karein?"],
 ["Seva *kahaan se shuru karein?", "Aaj dinner ke baad *zara rukna.", "Roz aakhri plate *kaun uthata hai?", "Aaj woh kaam *aap kar lo.", "Kal phir karo. *Aadat ban jaayegi."]
];
let episode=0, clock, started, elapsed=0, lang=3;
const marked = s=>s.split('*').map((x,i)=>i?'<mark>'+esc(x)+'</mark>':esc(x)).join('');
function select(i){
 episode=i;
 $('#question').innerHTML=marked(episodes[i][1][0][0]);
 $('#episodes').innerHTML=episodes.map(([title],n)=>`<button aria-pressed="${i===n}" data-episode="${n}"><span>0${n+1}</span> ${title}</button>`).join('');
}
$('#episodes').onclick=e=>{const b=e.target.closest('button');if(b)select(+b.dataset.episode)};
function paint(){
 const [hi,en]=episodes[episode][1][Math.min(4,Math.floor(elapsed/4))];
 $('#hi').innerHTML=marked(lang===3?hinglish[episode][Math.min(4,Math.floor(elapsed/4))]:hi);$('#en').textContent=en;
 $('#hi').hidden=lang===2;$('#en').hidden=lang===1||lang===3;
 $('#time').value=elapsed;
 $('#lang').textContent=['हिन्दी + EN','हिन्दी','English','Hinglish'][lang];
}
function stop(){
 clearInterval(clock);clock=null;
 $('#pause').textContent=elapsed>=20?'Replay':'Play';
}
function play(){
 stop();if(elapsed>=20)elapsed=0;
 started=performance.now()-elapsed*1000;
 $('#pause').textContent='Pause';paint();
 clock=setInterval(()=>{elapsed=Math.min(20,(performance.now()-started)/1000);paint();if(elapsed>=20)stop()},100);
}
$('#begin').onclick=()=>{$('#reading').showModal();elapsed=0;play()};
$('#reading').onclose=stop;
$('#pause').onclick=()=>clock?stop():play();
$('#next').onclick=()=>{select((episode+1)%episodes.length);elapsed=0;play()};
$('#lang').onclick=()=>{lang=(lang+1)%4;paint()};
$('#time').oninput=e=>{elapsed=+e.target.value;started=performance.now()-elapsed*1000;paint();if(!clock)stop()};
$('#srt').onclick=()=>{
 const stamp=s=>'00:00:'+String(s).padStart(2,'0')+',000';
 const data=episodes[episode][1].map(([h,e],n)=>[n+1,stamp(n*4)+' --> '+stamp(n*4+4),...(lang===3?[hinglish[episode][n].replace('*','')]:[lang!==2?h.replace('*',''):'',lang!==1?e:''].filter(Boolean)),''].join('\r\n')).join('\r\n');
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([data],{type:'application/x-subrip;charset=utf-8'}));
 link.download='RadheVani-0'+(episode+1)+'-'+['hi-en','hi','en','hinglish'][lang]+'.srt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
};
select(0);
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#about').onclick=$('#credits').onclick=()=>$('#info').showModal();
const topics={naam:'नाम जप',bhakti:'भक्ति',mind:'मन',parents:'माता-पिता',love:'प्रेम',youth:'युवा',anger:'क्रोध',karma:'कर्म'};
let all=[], channels={}, list=[], topic='', tab='all', observer;
const watch=v=>'https://www.youtube.com/watch?v='+v.id;
const channel=v=>'https://www.youtube.com/'+encodeURIComponent(channels[v.src].handle).replace('%40','@');
const handle=v=>esc(channels[v.src].handle);
const source=v=>`<a target="_blank" rel="noopener" href="${channel(v)}">${handle(v)}</a> · <a target="_blank" rel="noopener" href="${watch(v)}">मूल वीडियो ↗</a>`;
const views=v=>Number(v.views)>0?new Intl.NumberFormat('en',{notation:'compact'}).format(v.views)+' views':'';
const hookText=v=>hooks[v.id]||clean(v).split(" ").slice(0,9).join(" ");
const hookHTML=v=>hookText(v).split(' ').map(w=>w.startsWith('*')?'<mark>'+esc(w.slice(1))+'</mark>':esc(w)).join(' ');
const clean=v=>v.title.replace(/#(?!\d)\S+/g,'').replace(/\s*\|?\s*Bhajan Marg\s*$/i,'').trim()||v.title;
function render(){
 const query=$('#search').value.trim().toLowerCase(),src=$('#src').value,sort=$('#sort').value;
 list=all.filter(v=>(tab==='all'||v.short===(tab==='shorts'))&&(src==='all'||v.src===src)&&(!topic||v.topics?.includes(topic))&&(v.title+' '+hookText(v).replaceAll('*','')).toLowerCase().includes(query));
 list.sort((a,b)=>sort==='popular'?b.views-a.views:(sort==='latest'?-1:1)*String(a.published).localeCompare(String(b.published)));
 $('#topics').innerHTML=Object.entries({'':'सभी विषय',...topics}).map(([key,label])=>`<button data-topic="${key}" aria-pressed="${key===topic}">${label}</button>`).join('');
 $('#grid').innerHTML=list.map((v,i)=>`<article><button class="open" data-i="${i}">
 <span class="poster"><img loading="lazy" src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt=""><b>${v.short?'Shorts':'Video'}</b><i>▶</i></span>
 <strong>${hookHTML(v)}</strong></button>
 <div class="by">${source(v)}</div><a class="cut" href="studio.html?v=${v.id}">✂ Select clip</a><small>${views(v)} · ${esc((v.published||'').slice(0,10))}</small></article>`).join('');
 $('#grid').querySelectorAll('img').forEach(img=>img.onerror=()=>img.hidden=true);
 $('#status').textContent=list.length?'':all.length?'इस फ़िल्टर में कोई वीडियो नहीं मिला।':'वीडियो उपलब्ध नहीं हैं। कृपया फिर कोशिश करें।';
}
$('#grid').onclick=e=>{const b=e.target.closest('.open');if(b)openViewer(+b.dataset.i)};
$('#topics').onclick=e=>{const b=e.target.closest('button');if(b){topic=b.dataset.topic;render()}};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
 $('.tabs .active').classList.remove('active');b.classList.add('active');tab=b.dataset.tab;render();
});
$('#search').oninput=$('#sort').onchange=$('#src').onchange=render;
const reels=$('#reels');
function openViewer(index){
 if($('#featurePlayer').src)$('#featurePlayer').src=$('#featurePlayer').src;
 reels.innerHTML=list.map((v,i)=>`<section class="reel" data-i="${i}">
 <div class="focusTitle"><small>RADHE VANI &nbsp; / &nbsp; 15 SEC PREVIEW</small><div>${hookHTML(v)}</div></div>
 <div class="frame ${v.short?'short':''}"></div>
 <div class="details"><a class="editNow" href="studio.html?v=${v.id}">✂ Edit clip</a>
 <div>Uploader · ${source(v)}</div>
 <small>YouTube CC · हिन्दी उपलब्ध होने पर · पुनः उपयोग की अनुमति की पुष्टि नहीं हुई है।</small>
 <div class="tools"><button data-copy="${i}">Copy credits</button><button data-share="${i}">Share</button>
 <button data-step="-1" aria-label="Previous" ${i===0?'disabled':''}>↑</button><button data-step="1" aria-label="Next" ${i===list.length-1?'disabled':''}>↓</button></div></div></section>`).join('');
 $('#viewer').showModal();
 reels.children[index].scrollIntoView({block:'start'});
 observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
  const frame=entry.target.querySelector('.frame');
  if(entry.intersectionRatio<0.55){frame.replaceChildren();return}
  if(frame.childElementCount)return;
  const v=list[+entry.target.dataset.i],f=document.createElement('iframe');
  f.src='https://www.youtube-nocookie.com/embed/'+v.id+'?start=0&end=15&autoplay=1&playsinline=1&rel=0&cc_load_policy=1&cc_lang_pref=hi';
  f.title=v.title;f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;frame.append(f);
 }),{root:reels,threshold:[0,.55]});
 for(const r of reels.children)observer.observe(r);
}
$('#viewer').onclose=()=>{observer?.disconnect();reels.replaceChildren()};
reels.onclick=async e=>{
 const b=e.target.closest('button');if(!b)return;
 const i=+b.closest('.reel').dataset.i,v=list[i],ch=channels[v.src];
 if(b.dataset.step){reels.children[i+Number(b.dataset.step)]?.scrollIntoView({block:'start'});return}
 const credit=[v.title,'YouTube uploader: '+ch.name+' ('+ch.handle+')',channel(v),watch(v),'Curated by Radhe Vani (@12bibekdas). Rights remain with their respective owners. Reuse permission unverified.'].join('\n');
 try{
  if(b.dataset.share && navigator.share)return await navigator.share({title:v.title,text:v.title+' — '+ch.handle,url:watch(v)});
  await navigator.clipboard.writeText(b.dataset.copy?credit:watch(v));b.textContent='Copied ✓';
 }catch(err){if(err.name!=='AbortError')window.prompt('Copy',credit)}
};
let deferred;
window.addEventListener('beforeinstallprompt', e=>{e.preventDefault();deferred=e;$('#installBtn').hidden=false});
$('#installBtn').onclick=async()=>{if(deferred){await deferred.prompt();deferred=null;$('#installBtn').hidden=true}};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
async function load(){
 try{
  const r=await fetch('data/videos.json',{cache:'no-store'});if(!r.ok)throw Error(r.status);
  const d=await r.json();channels=d.channels;
  for(const [key,ch] of Object.entries(channels))$('#src').add(new Option(ch.handle,key));
  all=d.videos.filter(v=>/^[\w-]{11}$/.test(v.id)&&channels[v.src]?.handle?.startsWith('@'));
  const picks=['f-RsW-jVDCk','3FnMqv3Tt1Q','USvWFm-jnWQ','9bjRvZ37CbM'].map(id=>all.find(v=>v.id===id)).filter(Boolean);
  if(!picks.length)picks.push(...all.filter(v=>v.short&&v.src==='bm').slice(0,4));
  if(picks.length){
   const names={'f-RsW-jVDCk':'Muskaan','3FnMqv3Tt1Q':'Bachpan','USvWFm-jnWQ':'Naam jap','9bjRvZ37CbM':'Sach'};
   const show=i=>{
    const v=picks[i];
    $('#featureTitle').innerHTML=hookHTML(v);
    $('#featureCredit').innerHTML=source(v);
    $('#featureEdit').href='studio.html?v='+v.id;
    $('#featurePlayer').title=clean(v);
    $('#featurePlayer').src='https://www.youtube-nocookie.com/embed/'+v.id+'?start=0&end=15&playsinline=1&rel=0&cc_load_policy=1&cc_lang_pref=hi';
    $('#featureChoices').innerHTML=picks.map((clip,n)=>`<button aria-pressed="${n===i}" data-pick="${n}">${names[clip.id]||'Clip '+(n+1)}</button>`).join('');
   };
   $('#featureChoices').onclick=e=>{if(e.target.dataset.pick!==undefined)show(+e.target.dataset.pick)};
   $('#feature').hidden=false;const requested=new URLSearchParams(location.search).get("watch");show(Math.max(0,picks.findIndex(v=>v.id===requested)));
  }
  $('#updated').textContent='Feed updated '+new Date(d.updated).toLocaleString('en-IN');
  render();
 }catch{ $('#status').textContent='वीडियो लोड नहीं हुए। कृपया पेज फिर खोलें।' }
}
load();
