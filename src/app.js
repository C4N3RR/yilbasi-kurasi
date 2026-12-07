import './style.css';
import { questions } from './questions.js';

const service = import.meta.env.VITE_RAFFLE_API || 'https://yilbasi-kurasi-oda.ivoryplume131.chatgpt.site';
const app = document.querySelector('#app');
const tokenKey = 'noel-shared-participant-v3';
const organizerKey = 'noel-shared-organizer-v3';
const take = key => { try { return localStorage.getItem(key) || ''; } catch { return ''; } };
const save = (key,value) => { try { localStorage.setItem(key,value); } catch {} };
const hex = buffer => [...buffer].map(x=>x.toString(16).padStart(2,'0')).join('');
let token = take(tokenKey);
if(!/^[a-f0-9]{64}$/.test(token)) { token = hex(crypto.getRandomValues(new Uint8Array(32))); save(tokenKey,token); }
const hash = new URLSearchParams(location.hash.slice(1));
const setup = hash.get('yonetici');
if (setup || hash.has('oda') || hash.has('sonuc')) history.replaceState(null,'',location.pathname+location.search);
let admin = /^[a-f0-9]{48}$/.test(setup || '') ? setup : take(organizerKey);
let verifiedAdmin = false;
let screen = 'home', name = '', answers = [], index = 0, state, busy = false;
let error = '', online = true, timer, syncing = false;
let transition = 0;
const esc = value => String(value).replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]);
const arrow = '<span aria-hidden="true">→</span>';
const header = '<header><span class="brand-mark" aria-hidden="true">✦</span><span>Gizli Noel Baba</span></header>';
const footer = '<footer><span>✧</span> Mutlu yıllar! <span>✧</span></footer>';
const hasAnswer = () => Number.isInteger(answers[index]);
const errorHtml = () => error ? `<p class="error" role="alert">${esc(error)}</p>` : '';

function render() {
  let markup;
  if(screen === 'home'){
    markup = `<section class="welcome"><div class="hero"><div class="hero-copy">
      <div class="edition"><span></span> YILBAŞI ÖZEL <span></span></div>
      <h1 tabindex="-1">Gizli<br>Noel <em>Baba</em></h1><p>Bir isim çek, bir gülümseme hediye et.</p>
      </div><div class="hero-art" aria-hidden="true"></div></div><div class="paper entry"><div class="welcome-icon" aria-hidden="true">✧</div><h2>Hoş geldin!</h2>
      <p>Adını yaz, mini testi çöz ve ortak çekilişe katıl.</p>
      ${state?.closed ? '<p class="subtle">Kura çekildi. Sonucunu görmek için testi doldurduğun tarayıcıda aynı siteyi aç.</p>' : `<form id="join"><label for="name">Adın</label>
      <input id="name" name="name" autocomplete="given-name" maxlength="36" required placeholder="Örn. Deniz" value="${esc(name)}" ${verifiedAdmin ? 'readonly' : ''}>
      <button class="primary" ${busy?'disabled':''}>Teste başla ${arrow}</button></form>`}
      ${errorHtml()}<p class="subtle">Adın ve test cevapların çekiliş için saklanır. Cevaplarını sadece sana hediye alacak kişi görür; sonucun için aynı tarayıcıyı kullan.</p>
      </div></section>`;
  } else if(screen==='quiz') {
    const [icon, question, options] = questions[index];
    markup = `<section class="paper panel quiz"><div class="quiz-top"><button class="back" id="back" aria-label="Önceki adım" ${busy?'disabled':''}>←</button><span>HEDİYE TESTİ</span><b>${index+1} / ${questions.length}</b></div>
      <div class="progress" aria-label="Soru ${index+1} / ${questions.length}">${questions.map((_,i)=>`<i class="${i<=index?'filled':''}"></i>`).join('')}</div>
      <div class="tile" aria-hidden="true">${icon}</div><h1 tabindex="-1">${question}</h1><div class="choices" role="group" aria-label="Cevap seçenekleri">${options.map((o,i)=>`<button class="choice" data-option="${i}" aria-pressed="${answers[index]===i}" ${busy?'disabled':''}><span class="radio"></span>${o}</button>`).join('')}</div>
      ${errorHtml()}<button class="primary" id="next" ${busy||!hasAnswer()?'disabled':''}>${busy?'Katılıyor…':index===questions.length-1?'Havuza katıl':'Sonraki soru'} ${arrow}</button></section>`;
  } else if(screen==='pool') {
    markup = `<section class="paper panel pool"><div class="tile" aria-hidden="true">🎄</div><h1 tabindex="-1">Çekiliş havuzu</h1>
      <p>${state?.isOrganizer?'Herkes hazır olduğunda kurayı başlat.':'Katıldın! Caner kurayı çekince sonucun burada açılacak. Sayfayı kapatıp aynı tarayıcıdan geri dönebilirsin.'}</p>
      <div class="live ${online?'connected':''}" role="status"><i></i>${online?'Katılım kaydedildi':'Bağlantı kesildi · yeniden deneniyor'}</div>
      <div class="list-heading"><strong>Katılımcılar</strong><span>${state?.count??0} kişi</span></div>
      ${state?.names ? `<ul class="members">${state.names.map(n=>`<li><span class="avatar">${esc(Array.from(n)[0].toLocaleUpperCase('tr'))}</span><strong>${esc(n)}</strong></li>`).join('')}</ul>` : ''}
      ${state?.isOrganizer ? `<button class="primary" id="draw" ${busy||!online||state.count<3?'disabled':''}>Kurayı çek <span aria-hidden="true">✦</span></button><p class="subtle">En az 3 kişi gerekir. Kura çekilince yeni katılım kapanır.</p>` : ''}
      ${errorHtml()}</section>`;
  } else if(screen==='animation') {
    markup = '<section class="paper panel reveal"><div class="present" aria-hidden="true">🎁</div><h1 tabindex="-1">Kura çekiliyor!</h1><p>Sonucun birazdan burada…</p></section>';
  } else {
    const member=state.result;
    markup = `<section class="paper panel result"><div class="tile" aria-hidden="true">🎁</div><div class="eyebrow">SANA ÇIKAN KİŞİ</div>
      <h1 tabindex="-1">${esc(member.name)}</h1><p>Hediye seçmek için mini test cevaplarına göz at.</p>
      <dl>${questions.map(([icon,q,options],i)=>`<div><span aria-hidden="true">${icon}</span><dt>${q}</dt><dd>${options[member.answers[i]]}</dd></div>`).join('')}</dl>
      <button class="primary" id="pdf">Hediye rehberini PDF indir <span aria-hidden="true">↓</span></button><div id="pdf-error" role="status"></div></section>`;
  }
  app.innerHTML=header+markup+footer;
}
function show(next,focus=true){
  const changed=screen!==next;
  screen=next;render();
  if(changed&&focus){window.scrollTo(0,0);app.querySelector('h1')?.focus();}
}
async function api(path,extra={}){
  const reply=await fetch(service+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,...(admin?{admin}:{}),...extra}),signal:AbortSignal.timeout(8000)});
  const data=await reply.json();
  if(!reply.ok) throw new Error(data.error||'Oda şu an açılamadı.');
  return data;
}
function apply(data){
  const before=JSON.stringify(state);
  const wasOnline=online;
  state=data;online=true;
  if(data.result){clearTimeout(timer);show('result');return;}
  if(data.joined&&data.closed){if(screen!=='animation')show('animation');return;}
  if(data.joined && (screen!=='pool'||before!==JSON.stringify(data)||!wasOnline))show('pool');
  if(!data.joined&&screen==='home'&&data.closed)render();
}
function schedule(){
  clearTimeout(timer);
  if(screen==='pool'||screen==='animation')timer=setTimeout(sync,screen==='animation'?600:document.hidden?12000:2500);
}
async function sync(){
  if(syncing||busy&&screen!=='home'){schedule();return;}
  syncing=true;
  const version=transition;
  try {const data=await api('state');if(version===transition)apply(data);}
  catch {if(version===transition&&online&&screen==='pool'){online=false;render();}}
  finally {syncing=false;schedule();}
}
app.addEventListener('input',e=>{if(e.target.id==='name')name=e.target.value;});
app.addEventListener('submit',e=>{
  if(e.target.id!=='join')return;
  e.preventDefault();
  if(busy)return;
  name=new FormData(e.target).get('name').trim().normalize('NFKC').replace(/\s+/gu,' ');
  if(name.length<2){error='En az iki karakterli bir ad yaz.';return render();}
  if(name.toLocaleLowerCase('tr')==='caner'&&!verifiedAdmin){error='Caner adı organizatöre ayrıldı. Başka bir ad veya soyadını da ekleyebilirsin.';return render();}
  error='';index=0;answers=[];show('quiz');
});
app.addEventListener('click',async e=>{
  const button=e.target.closest('button');if(!button||busy)return;
  if(button.dataset.option!==undefined){
    answers[index]=Number(button.dataset.option);
    for(const choice of app.querySelectorAll('.choice'))choice.setAttribute('aria-pressed',String(choice===button));
    app.querySelector('#next').disabled=false;return;
  }
  if(button.id==='back'){error='';if(index>0){index--;render();app.querySelector('h1')?.focus();}else show('home');return;}
  if(button.id==='next'&&hasAnswer()){
    error='';
    if(index<questions.length-1){index++;render();app.querySelector('h1')?.focus();return;}
    busy=true;transition++;render();
    try {const data=await api('join',{name,answers});busy=false;apply(data);schedule();}
    catch(ex){error=ex.message==='Failed to fetch'?'Odaya ulaşılamadı. Cevapların duruyor; yeniden dene.':ex.message;busy=false;if(error.startsWith('Bu ad kullanılıyor'))show('home');else render();}
    return;
  }
  if(button.id==='draw'&&state?.isOrganizer&&state.count>=3&&online){
    if(!confirm(`${state.count} kişiyle kura çekilsin mi? Sonrasında katılım kapanacak.`))return;
    busy=true;transition++;error='';render();
    try {const data=await api('draw');busy=false;apply(data);}
    catch(ex){busy=false;error=ex.message;render();}
    finally{schedule();}
    return;
  }
  if(button.id==='pdf'){
    button.disabled=true;
    try{const {downloadProfile}=await import('./pdf.js');await downloadProfile(state.result);}
    catch{app.querySelector('#pdf-error').textContent='PDF indirilemedi. Tekrar dene.';}
    finally{button.disabled=false;}
  }
});
window.addEventListener('online',sync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(screen==='pool'||screen==='animation'))void sync();});
async function init(){
  busy=true;render();
  if(admin){
    try {verifiedAdmin=(await api('admin')).isOrganizer;if(verifiedAdmin){name='Caner';save(organizerKey,admin);}}
    catch {if(setup){error='Organizatör bağlantısı doğrulanamadı. Özel bağlantıyı tekrar aç.';} admin='';}
  }
  await sync();busy=false;
  if(screen==='home'||screen==='pool')render();
}
void init();
