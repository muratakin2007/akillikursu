/* Akıllı Kürsü v1.3 — device-local release history and notification centre. */
(function(root){
'use strict';
const DAY=86400000, KEY='ak_news_v1', LEGACY='ak_pwa_catalog_v1';
const text=v=>typeof v==='string'?v.trim():'';
const validCatalog=items=>Array.isArray(items)&&items.every(a=>a&&text(a.id)&&text(a.adi)&&/^https?:\/\//i.test(text(a.url)))&&new Set(items.map(a=>a.id)).size===items.length;
function version(a){
 const raw=text(a.surum)||text(a.adi).match(/\bv\s*(\d+(?:\.\d+)*)(?:\s*[- ]?(beta|alpha|rc)\s*(\d*)\b)?/i)?.[0]||'';
 const m=raw.match(/^v?\s*(\d+(?:\.\d+)*)(?:\s*[- ]?(beta|alpha|rc)\s*(\d*))?$/i);
 if(!m)return null;
 const parts=m[1].split('.').map(Number); while(parts.length>1&&parts.at(-1)===0)parts.pop();
 const stage=(m[2]||(/\bbeta\b/i.test(text(a.surumTipi)+' '+text(a.adi))?'beta': 'stable')).toLowerCase();
 return {parts,stage,build:Number(m[3]||0),label:m[1]+(stage==='stable'?'':' '+stage+(m[3]?' '+m[3]:''))};
}
function compare(a,b){if(!a||!b)return 0;for(let i=0;i<Math.max(a.parts.length,b.parts.length);i++){const d=(a.parts[i]||0)-(b.parts[i]||0);if(d)return Math.sign(d);}const ranks={alpha:0,beta:1,rc:2,stable:3};return Math.sign(ranks[a.stage]-ranks[b.stage]||a.build-b.build);}
function fingerprint(a){const v=version(a);return JSON.stringify([text(a.grupId)||a.id,a.id,v?`${v.parts.join('.')}:${v.stage}:${v.build}`:'']);}
function info(a){return {id:a.id,grupId:text(a.grupId)||a.id,adi:a.adi,surum:a.surum??null,surumTipi:a.surumTipi??null};}
function releaseDate(a){const s=text(a.yayinTarihi);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const d=new Date(s+'T00:00:00+03:00'); if(!Number.isFinite(+d)||new Date(+d+3*3600000).toISOString().slice(0,10)!==s)return null;return +d;}
const recent=(a,now)=>{const d=releaseDate(a);return d!==null&&now>=d&&now-d<7*DAY;};
const beta=a=>version(a)?.stage==='beta'||/\bbeta\b/i.test(text(a.surumTipi)+' '+text(a.adi));
function ribbon(a,now=Date.now()){
 const d=releaseDate(a);if(d===null)return text(a.duyur);if(!recent(a,now))return '';
 if(a.bildirim===false)return text(a.duyur); // explicit manual ribbon within its date window
 return a.duyuruTuru==='uygulama'?'YENİ UYGULAMA':a.duyuruTuru==='surum'?'YENİ SÜRÜM':text(a.duyur)||'YENİ';
}
function seed(data){return {initialized:true,baseline:data.map(info),known:[...new Set(data.map(fingerprint))],history:[]};}
function eventFor(a,kind,old,now){return {key:fingerprint(a),id:a.id,group:text(a.grupId)||a.id,name:a.adi,icon:text(a.ikon)||'🚀',kind,from:version(old||{})?.label||'',to:version(a)?.label||'',published:releaseDate(a)!==null?a.yayinTarihi:null,detected:now,notes:(Array.isArray(a.yenilikler)?a.yenilikler:[a.yenilikler]).map(text).filter(Boolean).slice(0,20),read:false};}
function evolve(state,data,now=Date.now()){
 if(!validCatalog(data))throw Error('Geçersiz katalog');
 const initial=!state?.initialized, previous=initial?[]:state.baseline, known=new Set(initial?[]:state.known), history=initial?[]:state.history.slice();
 const ids=new Map(previous.map(a=>[a.id,a])),groups=new Map();
 for(const a of previous){const g=text(a.grupId)||a.id;if(!groups.has(g))groups.set(g,[]);groups.get(g).push(a);}
 const added=[],newGroups=new Set();
 // Prefer recommended entry for a newly introduced group; other newly added versions are separate.
 const ordered=[...data].sort((a,b)=>Number(b.surumTipi==='Onerilen')-Number(a.surumTipi==='Onerilen'));
 for(const a of ordered){const key=fingerprint(a),g=text(a.grupId)||a.id,old=ids.get(a.id),oldGroup=groups.get(g)||[];if(known.has(key))continue;
  let kind=null,prior=old;
  if(initial){if(recent(a,now))kind=a.duyuruTuru==='uygulama'?'app':beta(a)?'beta':a.duyuruTuru==='surum'?'version':data.filter(x=>(text(x.grupId)||x.id)===g).length===1?'app':'version';}
  else if(!oldGroup.length&&!newGroups.has(g)){kind='app';}
  else if(!old){kind=beta(a)?'beta':'version';prior=oldGroup.find(x=>x.surumTipi==='Onerilen')||oldGroup[0];}
  else if(compare(version(a),version(old))>0){kind=beta(a)?'beta':'version';}
  // A metadata-only backfill of an unknown version must not create a fictitious release.
  if(kind==='app')newGroups.add(g);
  known.add(key);
  if(kind&&a.bildirim!==false){const ev=eventFor(a,kind,prior,now);added.push(ev);}
 }
 const merged=[...added,...history]; const unread=merged.filter(e=>!e.read),read=merged.filter(e=>e.read).slice(0,200);
 return {state:{initialized:true,baseline:data.map(info),known:[...known],history:[...unread,...read].sort((a,b)=>b.detected-a.detected)},added};
}
const api={version,compare,fingerprint,seed,evolve,ribbon,validCatalog};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
root.AKNews=api;
let state=null, catalog=[], startupDone=false, dialog, toastTimer, returnFocus;
function read(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.initialized&&Array.isArray(s.baseline)&&Array.isArray(s.known)&&Array.isArray(s.history))return s;}catch(_){}return null;}
function save(next){state=next;try{localStorage.setItem(KEY,JSON.stringify(next));return true;}catch(e){console.warn('Yenilik geçmişi kaydedilemedi:',e);return false;}}
state=read();
if(!state){try{const old=JSON.parse(localStorage.getItem(LEGACY));if(validCatalog(old?.data))save(seed(old.data));}catch(_){} }
const $=id=>document.getElementById(id);
function el(tag,cls,value){const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;}
const count=()=>state?.history.filter(e=>!e.read).length||0;
const kindLabel=e=>({app:'Yeni uygulama',beta:'Yeni Beta sürümü',version:'Yeni sürüm'})[e.kind]||'Yenilik';
function current(e){return catalog.find(a=>a.id===e.id&&fingerprint(a)===e.key);}
function refresh(){if(!$('ak-news-bell'))return;const n=count();$('ak-news-count').hidden=!n;$('ak-news-count').textContent=n>99?'99+':String(n);$('ak-news-bell').setAttribute('aria-label',n?`Bildirimler: ${n} okunmamış`:'Bildirimler');$('ak-news-all').disabled=!n;if(dialog?.open)render();}
function mark(key){state=read()||state;if(!state)return;save({...state,history:state.history.map(e=>!key||e.key===key?{...e,read:true}:e)});refresh();}
function render(){const list=$('ak-news-list'),n=count();$('ak-news-subtitle').textContent=n?`${n} okunmamış yenilik var.`:'Yeni bildirim yok. Geçmiş yenilikleri burada bulabilirsiniz.';list.replaceChildren();
 if(!state?.history.length){list.append(el('p','ak-news-empty','Yeni uygulamalar ve sürümler yayımlandığında burada görünecek.'));return;}
 for(const e of state.history){const card=el('article','ak-news-item'+(e.read?'':' is-unread')),head=el('div','ak-news-item-head'),icon=el('span','ak-news-icon',e.icon),content=el('div','ak-news-item-copy');icon.setAttribute('aria-hidden','true');const badge=el('span','ak-news-kind '+e.kind,kindLabel(e));content.append(badge,el('h3','',e.name));if(e.from&&e.to&&e.from!==e.to&&e.kind!=='app')content.append(el('p','ak-news-meta',`${e.from} → ${e.to}`));content.append(el('p','ak-news-meta',e.published?`Yayın: ${e.published.split('-').reverse().join('.')}`:`Algılandı: ${new Date(e.detected).toLocaleDateString('tr-TR')}`));head.append(icon,content);card.append(head);
 if(e.notes?.length){const ul=el('ul','ak-news-notes');for(const note of e.notes)ul.append(el('li','',note));card.append(ul);}else card.append(el('p','ak-news-description',e.kind==='app'?'Akıllı Kürsü kataloğuna yeni bir uygulama eklendi.':'Bu uygulama için yeni bir sürüm yayımlandı.'));
 const actions=el('div','ak-news-actions');const app=current(e);if(app){let url;try{url=new URL(app.url);if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))url=null;}catch(_){}if(url){const a=el('a','ak-news-link','Uygulamayı incele ↗');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';a.addEventListener('click',()=>mark(e.key));actions.append(a);}}else actions.append(el('span','ak-news-meta','Bu sürüm artık katalogda bulunmuyor.'));
 if(!e.read){const b=el('button','ak-news-read','Okundu işaretle');b.type='button';b.addEventListener('click',()=>{mark(e.key);$('ak-news-close').focus();});actions.append(b);}card.append(actions);list.append(card);}
}
function busy(){return !!document.querySelector('dialog[open]')||['shareModal','linkChoiceModal','versionModal','aboutModal','privacyModal'].some(id=>{const e=$(id);return e&&!e.classList.contains('opacity-0');})||new URLSearchParams(location.search).has('p')||!['/','/index.html'].includes(location.pathname);}
function open(){if(!dialog||dialog.open)return;returnFocus=document.activeElement;render();try{dialog.showModal();}catch(_){dialog.setAttribute('open','');}hideToast();}
function close(){if(dialog?.open){if(dialog.close)dialog.close();else dialog.removeAttribute('open');} }
function hideToast(){clearTimeout(toastTimer);if($('ak-news-toast'))$('ak-news-toast').hidden=true;}
function toast(n){if(!$('ak-news-toast')||!n||document.hidden)return;$('ak-news-toast-text').textContent=`${n} yeni bildirim var. Yenilikleri inceleyin.`;$('ak-news-toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(hideToast,9000);}
api.cached=function(data){catalog=data;if(!state&&!navigator.onLine&&validCatalog(data)){const result=evolve(null,data);save(result.state);}refresh();};
api.accept=function(data){catalog=data;state=read()||state;const result=evolve(state,data);if(result.added.length||!state||JSON.stringify(result.state.baseline)!==JSON.stringify(state.baseline)||result.state.known.length!==state.known.length)save(result.state);refresh();if(startupDone&&result.added.length)toast(result.added.length);};
api.finishStartup=function(){if(startupDone)return;startupDone=true;refresh();if(count()&&!document.hidden){if(!busy())open();else toast(count());}};
document.addEventListener('DOMContentLoaded',()=>{dialog=$('ak-news-dialog');$('ak-news-bell').addEventListener('click',open);$('ak-news-toast-open').addEventListener('click',open);$('ak-news-toast-close').addEventListener('click',hideToast);$('ak-news-close').addEventListener('click',close);$('ak-news-later').addEventListener('click',close);$('ak-news-all').addEventListener('click',()=>{mark();close();});dialog.addEventListener('click',e=>{if(e.target===dialog)close();});dialog.addEventListener('close',()=>{if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});});window.addEventListener('storage',e=>{if(e.key===KEY){state=read();refresh();}});refresh();});
})(typeof window!=='undefined'?window:globalThis);
