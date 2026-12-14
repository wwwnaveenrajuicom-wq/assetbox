'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const C=window.AB_CONFIG,DB=window.AB_DB,ADMIN=C.ADMIN_EMAIL.toLowerCase();
const jget=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch{return d}},jset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.i);toast.i=setTimeout(()=>t.classList.remove('on'),2800)};
const bytes=n=>n>=1e9?(n/1e9).toFixed(1)+' GB':n>=1e6?(n/1e6).toFixed(1)+' MB':Math.max(1,Math.round(n/1e3))+' KB';
const dur=ms=>{const s=Math.round(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const CATS={videos:'Videos',photos:'Photos',vectors:'Vectors & PNGs',audio:'Audio & SFX'};
let sess=null;try{sess=JSON.parse(sessionStorage.getItem('ab_sess'))}catch{}
const saveSess=()=>sessionStorage.setItem('ab_sess',JSON.stringify(sess));
async function sha(s){if(!(window.crypto&&crypto.subtle))throw'Open AssetBox over https or localhost so passwords can be hashed.';return[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('')}

/* Tracker: localStorage by default, Supabase when configured. Admin activity is never tracked. */
function track(type,detail={}){if(sess&&sess.isAdmin)return;const e={ts:Date.now(),type,user:sess?sess.email:'anonymous',detail};
 if(DB.enabled)DB.insert(e).catch(()=>{});else{const a=jget('ab_events',[]);a.push(e);jset('ab_events',a.slice(-5000))}}
const getEv=async()=>DB.enabled?DB.fetchAll():jget('ab_events',[]);

setTimeout(()=>{$('#pre').classList.add('out');setTimeout(()=>$('#pre').remove(),260)},1000);

/* Screens */
function go(v){if(v==='admin'&&!(sess&&sess.isAdmin))v='login';if(v!=='login'&&!sess)v='login';
 $$('.view').forEach(e=>e.classList.toggle('on',e.id===v));$('#hd').hidden=v==='login';$('#who').textContent=sess?sess.email:'';
 if(v==='admin')renderAdmin();if(v==='hub'&&!st.started){st.started=1;st.seed=TREND[Math.random()*TREND.length|0];run(true)}}

/* Auth */
let mode='in';
function setMode(m){mode=m;$('#at').textContent=m==='in'?'Welcome back':'Create your account';$('#go').textContent=m==='in'?'Sign in':'Create account';$('#tog').textContent=m==='in'?'Create account':'I have an account'}
$('#tog').onclick=()=>setMode(mode==='in'?'up':'in');
async function auth(m,email,pw){email=email.trim().toLowerCase();
 if(!/^\S+@\S+\.\S+$/.test(email))throw'Enter a valid email address.';if(pw.length<6)throw'Password must be at least 6 characters.';
 if(DB.enabled){if(m==='up'){if(!(await DB.signUp(email,pw)))throw'Check your inbox to confirm your email, then sign in.'}else await DB.signIn(email,pw)}
 else{const h=await sha(pw),u=jget('ab_users',{});
  if(email===ADMIN){if(m==='up')throw'That email is reserved.';if(h!==C.ADMIN_PASSWORD_SHA256)throw'Incorrect email or password.'}
  else if(m==='up'){if(u[email])throw'An account with this email exists. Sign in instead.';u[email]=h;jset('ab_users',u)}
  else if(u[email]!==h)throw'Incorrect email or password.'}
 sess={email,isAdmin:email===ADMIN};saveSess();if(m==='up')track('signup');track('login');go(sess.isAdmin?'admin':'hub')}
async function doAuth(m,email,pw){const er=$('#err');er.hidden=true;try{await auth(m,email,pw)}catch(x){er.textContent=String(x.message||x);er.hidden=false}}
$('#form').onsubmit=e=>{e.preventDefault();doAuth(mode,$('#em').value,$('#pw').value)};
$('#demo').onclick=async()=>{$('#em').value='demo@assetbox.io';$('#pw').value='demo1234';try{await auth('in','demo@assetbox.io','demo1234')}catch{await doAuth('up','demo@assetbox.io','demo1234')}};
$('#out').onclick=()=>{if(DB.enabled)DB.signOut().catch(()=>{});sess=null;sessionStorage.removeItem('ab_sess');st.started=0;$('#grid').innerHTML='';$('#pw').value='';setMode('in');go('login')};

/* Search engine: Openverse + Wikimedia Commons, no API keys */
const TREND=['nature','city skyline','ocean waves','mountains','abstract','flowers','rain','forest','sunset','space'];
const st={q:'',cat:'all',page:1,seed:'nature',tok:0,started:0};let byId={};
const https=u=>String(u||'').replace(/^http:\/\//,'https://');
async function ov(kind,q,page,n,extra={}){const r=await fetch('https://api.openverse.org/v1/'+kind+'/?'+new URLSearchParams({q,page,page_size:n,...extra}));if(!r.ok)throw new Error('Openverse '+r.status);return(await r.json()).results||[]}
const mapOV=(x,cat)=>{const l=String(x.license||'').toLowerCase(),src=https(x.url);return{id:'ov'+x.id,cat,title:x.title||'Untitled',by:x.creator,lic:l==='pdm'?'Public Domain':l==='cc0'?'CC0':('CC '+l.toUpperCase()+' '+(x.license_version||'')).trim(),src,thumb:https(x.thumbnail||x.url),page:https(x.foreign_landing_url||x.url),ext:(x.filetype||src.split('?')[0].split('.').pop()||'').toLowerCase().slice(0,5),dur:x.duration,size:+x.filesize||0}};
const strip=h=>String(h||'').replace(/<[^>]*>/g,'').trim();
async function cm(search,page,n,cat){const p=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'search',gsrsearch:search,gsrnamespace:'6',gsrlimit:n,gsroffset:(page-1)*n,prop:'imageinfo',iiprop:'url|size|mime|extmetadata',iiurlwidth:'480'});
 const r=await fetch('https://commons.wikimedia.org/w/api.php?'+p);if(!r.ok)throw new Error('Commons '+r.status);const j=await r.json();
 return Object.values((j.query&&j.query.pages)||{}).sort((a,b)=>a.index-b.index).map(pg=>{const i=(pg.imageinfo||[])[0];if(!i)return null;const m=i.extmetadata||{};
  return{id:'cm'+pg.pageid,cat,title:pg.title.replace(/^File:/,'').replace(/\.[^.]+$/,'').replace(/_/g,' '),by:strip(m.Artist&&m.Artist.value),lic:strip(m.LicenseShortName&&m.LicenseShortName.value)||'See source',src:https(i.url),thumb:https(i.thumburl||i.url),page:https(i.descriptionurl||i.url),ext:(i.url.split('.').pop()||'').toLowerCase(),size:i.size||0,mime:i.mime||''}}).filter(Boolean)}
async function fetchCat(c,q,page,small){const n=small?6:16;
 if(c==='photos')return(await ov('images',q,page,n,{category:'photograph'})).map(x=>mapOV(x,'photos'));
 if(c==='audio')return(await ov('audio',q,page,n,st.q?{}:{category:'sound_effect'})).map(x=>mapOV(x,'audio'));
 if(c==='videos')return(await cm('filetype:video '+q,page,n,'videos')).filter(a=>/^video\//.test(a.mime)||/^(webm|mp4|ogv)$/.test(a.ext));
 const r=await Promise.allSettled([ov('images',q,page,Math.ceil(n/2),{extension:'svg,png'}).then(l=>l.map(x=>mapOV(x,'vectors'))),cm('filetype:bitmap transparent '+q,page,Math.ceil(n/2),'vectors').then(l=>l.filter(a=>a.mime==='image/png'))]);
 if(r.every(x=>x.status==='rejected'))throw r[0].reason;return r.flatMap(x=>x.status==='fulfilled'?x.value:[])}
const skel=n=>Array.from({length:n},()=>`<div class="sk" style="height:${140+Math.random()*120|0}px"></div>`).join('');
const rr=ls=>{const o=[];for(let i=0;ls.some(l=>i<l.length);i++)ls.forEach(l=>l[i]&&o.push(l[i]));return o};
function media(a){if(a.cat==='videos')return`<video controls preload="none" playsinline poster="${esc(a.thumb)}" src="${esc(a.src)}"></video>`;
 const img=`<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(a.thumb)}" alt="${esc(a.title)}"${a.cat==='vectors'?' class="chk"':''}>`;return a.cat==='audio'?img+`<audio controls preload="none" src="${esc(a.src)}"></audio>`:img}
const card=a=>`<article class="ac" data-id="${esc(a.id)}">${media(a)}<div class="ai"><b title="${esc(a.title)}">${esc(a.title)}</b><div class="mono muted small">${esc(a.by||'Unknown creator')} · ${esc(a.lic)}${a.size?' · '+bytes(a.size):''}${a.dur?' · '+dur(a.dur):''}</div><div class="row"><span class="pill">${CATS[a.cat]}</span><button class="btn pri small" data-dl="${esc(a.id)}">Free Download</button><a class="btn ghost small" href="${esc(a.page)}" target="_blank" rel="noopener noreferrer">Source</a></div></div></article>`;
async function run(reset){const tok=++st.tok,q=st.q||st.seed,all=st.cat==='all',cats=all?Object.keys(CATS):[st.cat];
 if(reset){st.page=1;byId={};$('#grid').innerHTML=skel(8);$('#more').hidden=true}
 $('#meta').textContent=st.q?`Results for “${st.q}”`:`Trending: ${st.seed}`;
 const res=await Promise.allSettled(cats.map(c=>fetchCat(c,q,st.page,all)));if(tok!==st.tok)return;
 const items=rr(res.map(r=>r.status==='fulfilled'?r.value:[])),fails=res.filter(r=>r.status==='rejected').length;
 items.forEach(a=>byId[a.id]=a);if(reset)$('#grid').innerHTML='';
 $('#grid').insertAdjacentHTML('beforeend',items.map(card).join(''));
 if(!$('#grid').children.length)$('#grid').innerHTML=`<div class="empty">${fails===res.length?'Could not reach the free media sources. Check your connection and try again.':'No free assets found. Try a broader keyword.'}</div>`;
 else if(fails)$('#meta').textContent+=' · some sources are unavailable right now';
 $('#more').hidden=!items.length}
$('#sf').onsubmit=e=>{e.preventDefault();st.q=$('#q').value.trim();if(st.q)track('search',{q:st.q,cat:st.cat});else st.seed=TREND[Math.random()*TREND.length|0];run(true)};
$$('#cats button').forEach(b=>b.onclick=()=>{st.cat=b.dataset.cat;$$('#cats button').forEach(x=>x.classList.toggle('on',x===b));run(true)});
$('#more').onclick=()=>{st.page++;run(false)};
const seen=new Set();
const assetClick=el=>{const c=el.closest('.ac'),a=c&&byId[c.dataset.id];if(!a||seen.has(a.id))return;seen.add(a.id);track('asset_click',{cat:a.cat,title:a.title,q:st.q||''})};
$('#grid').addEventListener('play',e=>assetClick(e.target),true);
$('#grid').addEventListener('error',e=>{if(e.target.tagName==='IMG'){const c=e.target.closest('.ac');if(c&&byId[c.dataset.id].cat!=='audio')c.remove();else e.target.style.display='none'}},true);
$('#grid').addEventListener('click',e=>{if(e.target.tagName==='IMG'||e.target.closest('a'))assetClick(e.target);const b=e.target.closest('[data-dl]');if(b)download(byId[b.dataset.dl],b)});
const fname=a=>(a.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'asset')+'.'+(/^[a-z0-9]{2,5}$/.test(a.ext)?a.ext:'bin');
async function download(a,btn){if(!a)return;assetClick(btn);track('download',{cat:a.cat,title:a.title,q:st.q||''});btn.disabled=true;btn.textContent='Downloading…';
 const save=(href,blank)=>{const l=document.createElement('a');l.href=href;l.download=fname(a);if(blank){l.target='_blank';l.rel='noopener'}document.body.appendChild(l);l.click();l.remove()};
 try{if(a.size>150e6)throw 0;const r=await fetch(a.src);if(!r.ok)throw 0;const u=URL.createObjectURL(await r.blob());save(u);setTimeout(()=>URL.revokeObjectURL(u),4000);toast('Download started')}
 catch{save(a.src,true);toast('This host blocks in-page downloads, so the file opened directly. Use Save as.')}
 btn.disabled=false;btn.textContent='Free Download'}

/* Admin dashboard */
const desc=e=>{const d=e.detail||{};return e.type==='visit'?'Opened the site':e.type==='login'?'Signed in':e.type==='signup'?'Created an account':e.type==='search'?`Searched “${d.q}” in ${CATS[d.cat]||'All'}`:e.type==='asset_click'?`Opened “${d.title}”`:e.type==='download'?`Downloaded “${d.title}” (${CATS[d.cat]||''})`:e.type}
async function renderAdmin(){let ev;try{ev=await getEv();$('#oerr').hidden=true}catch(x){$('#oerr').textContent='Could not load analytics: '+(x.message||x);$('#oerr').hidden=false;return}
 const n=t=>ev.filter(e=>e.type===t).length;
 $('#mx').innerHTML=[['Total page views',n('visit')],['Total user logins',n('login')],['Asset clicks & searches',n('search')+n('asset_click')],['Total file downloads',n('download')]].map(([a,b])=>`<div class="m"><span>${a}</span><b class="mono">${b}</b></div>`).join('');
 const dc={videos:0,photos:0,vectors:0,audio:0};ev.filter(e=>e.type==='download').forEach(e=>{if(e.detail&&e.detail.cat in dc)dc[e.detail.cat]++});
 const tot=Object.values(dc).reduce((a,b)=>a+b,0),col=['#6366f1','#22d3ee','#a78bfa','#f472b6'];let acc=0;
 $('#donut').style.background=tot?`conic-gradient(${Object.keys(dc).map((k,i)=>{const s=acc/tot*100;acc+=dc[k];return`${col[i]} ${s}% ${acc/tot*100}%`}).join(',')})`:'#26262e';
 $('#catLg').innerHTML=Object.keys(dc).map((k,i)=>{const p=tot?Math.round(dc[k]/tot*1000)/10:0;return`<div class="lr" title="${dc[k]} downloads (${p}%)"><span>${CATS[k]}</span><div class="tr"><i style="width:${p}%;background:${col[i]}"></i></div><span class="mono">${dc[k]} · ${p}%</span></div>`}).join('')+(tot?'':'<p class="muted small">No downloads yet.</p>');
 const kw={};const bump=(q,f)=>{q=String(q||'').trim().toLowerCase();if(!q)return;(kw[q]=kw[q]||{s:0,c:0,d:0})[f]++};
 ev.forEach(e=>{const d=e.detail||{};if(e.type==='search')bump(d.q,'s');if(e.type==='asset_click')bump(d.q,'c');if(e.type==='download')bump(d.q,'d')});
 const rows=Object.entries(kw).sort((a,b)=>b[1].s-a[1].s||b[1].c-a[1].c).slice(0,15);
 $('#kw').innerHTML=rows.length?rows.map(([k,v])=>`<tr><td>${esc(k)}</td><td class="mono">${v.s}</td><td class="mono">${v.c}</td><td class="mono">${v.d}</td></tr>`).join(''):'<tr><td colspan="4" class="muted">No searches yet.</td></tr>';
 $('#feed').innerHTML=[...ev].sort((a,b)=>b.ts-a.ts).slice(0,40).map(e=>`<div class="fr"><span class="mono">${new Date(e.ts).toLocaleTimeString()}</span><span class="muted">${esc(e.user)}</span><span>${esc(desc(e))}</span></div>`).join('')||'<p class="muted">Activity will appear here.</p>'}
$('#csv').onclick=async()=>{try{const ev=await getEv(),q=s=>'"'+String(s).replace(/"/g,'""')+'"';const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([['timestamp,type,user,detail',...ev.map(e=>[new Date(e.ts).toISOString(),e.type,e.user,JSON.stringify(e.detail)].map(q).join(','))].join('\n')],{type:'text/csv'}));a.download='assetbox-analytics.csv';a.click()}catch(x){toast('Export failed')}};
let armed=0;$('#reset').onclick=async()=>{const b=$('#reset');if(!armed){armed=1;b.textContent='Click again to confirm';setTimeout(()=>{armed=0;b.textContent='Reset Data'},3000);return}armed=0;b.textContent='Reset Data';try{DB.enabled?await DB.reset():localStorage.removeItem('ab_events');toast('Analytics reset');renderAdmin()}catch(x){toast('Reset failed: '+(x.message||x))}};
setInterval(()=>{if($('#admin').classList.contains('on'))renderAdmin()},1500);
window.addEventListener('storage',e=>{if(e.key==='ab_events'&&$('#admin').classList.contains('on'))renderAdmin()});

/* Start */
(async()=>{try{await DB.init()}catch{toast('Supabase unavailable. Using local mode')}track('visit');setMode('in');
 if(sess)go(sess.isAdmin?'admin':'hub');else go('login')})();
