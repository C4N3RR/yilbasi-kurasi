import './style.css';
import { createRoomKeys, makeJoinCode, readJoinCode, makeResultCode, readResultCode } from './transfer.js';
import { questions } from './questions.js';
import { canonical, draw, key, runGuest, runHost, validName } from './room.js';

const app = document.querySelector('#app');
const params = new URLSearchParams(location.hash.slice(1));
const roomId = params.get('oda');
const hostPublic = params.get('anahtar') || '';
const resultCode = params.get('sonuc');
const roomInLink = /^[a-f0-9]{32}$/.test(roomId || '');
const invited = roomInLink && params.get('v') === '2' && /^[A-Za-z0-9_-]{87}$/.test(hostPublic);
const outdatedInvite = roomInLink && !invited;
const hostKey = 'noel-host-v2';
const readSaved = key => {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); }
  catch { return null; }
};
let room = roomInLink ? null : readSaved(hostKey);
const guestKey = 'noel-guest-v2-' + roomId;
let guest = invited ? readSaved(guestKey) : null;
let name = '';
let answers = [];
let index = 0;
let screen = 'home';
let state;
let revealAt = 0;
let timer;
let online = false;
let publish;
let error = '';
let copied = false;
let joinCode = '';
let importedCode = '';
let transferNote = '';
let retryGuest;
const inviteParams = () => new URLSearchParams({ v: '2', oda: room.id, anahtar: room.keys.publicKey });
const baseLink = () => location.href.split('#')[0];

const escape = value => String(value).replace(/[&<>"']/g, symbol => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[symbol]);
const arrow = '<span aria-hidden="true">→</span>';
const header = '<header><span class="brand-mark" aria-hidden="true">✦</span><span>Gizli Noel Baba</span></header>';
const footer = '<footer><span>✧</span> Mutlu yıllar! <span>✧</span></footer>';
const link = () => baseLink() + '#' + inviteParams();
const saveRoom = () => localStorage.setItem(hostKey, JSON.stringify(room));

function show(next, focus = false) {
  screen = next;
  render();
  if (focus) {
    window.scrollTo(0, 0);
    app.querySelector('h1')?.focus();
  }
}

function render() {
  let markup;
  const transferOpen = !!app.querySelector('#transfer[open]');
  if (screen === 'home') {
    markup = `<section class="welcome"><div class="hero"><div class="hero-art"></div><div class="hero-copy">
      <div class="edition"><span></span> YILBAŞI ÖZEL <span></span></div>
      <h1 tabindex="-1">Gizli<br>Noel <em>Baba</em></h1>
      <p>Bir isim çek, bir gülümseme hediye et.</p>
    </div></div><div class="paper entry">
      <div class="welcome-icon" aria-hidden="true">✧</div><h2>Hoş geldin!</h2>
      <p>${invited ? 'Adını yaz, mini testi çöz ve yılbaşı çekilişine katıl.' : 'Arkadaşlarınla küçük bir yılbaşı sürprizi hazırla.'}</p>
      ${outdatedInvite ? '<p class="error">Bu bağlantı eski sürüme ait. Caner’den yeni davet bağlantısını iste.</p>' : invited ? nameForm() : '<button class="primary" id="host">Caner olarak oda aç ' + arrow + '</button><p class="subtle">Katılmak için Caner’in davet bağlantısını aç.</p>'}
      ${invited ? '<p class="subtle">◷ &nbsp; Yaklaşık 2–3 dakika</p>' : ''}
    </div></section>`;
  } else if (screen === 'link-error') {
    markup = '<section class="paper panel"><h1>Sonuç açılmadı</h1><p>Bu bağlantıyı testi doldurduğun tarayıcıda aç. Hâlâ açılmazsa Caner’den bağlantıyı yeniden iste.</p></section>';
  } else if (screen === 'quiz') {
    const [icon, question, options] = questions[index];
    markup = `<section class="paper panel quiz"><div class="quiz-top"><button class="back" id="back" aria-label="Önceki adım">←</button><span>HEDİYE TESTİ</span><b>${index + 1} / ${questions.length}</b></div>
      <div class="progress" aria-label="Soru ${index + 1} / ${questions.length}">${questions.map((_, step) => `<i class="${step <= index ? 'filled' : ''}"></i>`).join('')}</div>
      <div class="tile" aria-hidden="true">${icon}</div><h1 tabindex="-1">${question}</h1>
      <div class="choices" role="group" aria-label="Cevap seçenekleri">${options.map((option, optionIndex) => `<button class="choice" data-option="${optionIndex}" aria-pressed="${answers[index] === optionIndex}"><span class="radio"></span>${option}</button>`).join('')}</div>
      ${errorMessage()}<button class="primary" id="next" ${answers[index] === undefined ? 'disabled' : ''}>${index === questions.length - 1 ? 'Havuza katıl' : 'Sonraki soru'} ${arrow}</button>
    </section>`;
  } else if (screen === 'pool') {
    const names = state?.names || [];
    markup = `<section class="paper panel pool"><div class="tile" aria-hidden="true">🎄</div><h1 tabindex="-1">Çekiliş havuzu</h1>
      <p>${room ? 'Herkes hazır olunca kurayı başlat.' : 'Kura çekilince sürprizin burada açılacak.'}</p>
      <div class="live ${online ? 'connected' : ''}" role="status"><i></i>${online ? (room ? 'Oda açık' : 'Odaya katıldın') : room ? 'Canlı bağlantı bekleniyor' : guest?.joinedManually ? 'Kod hazır · Caner’e gönder' : 'Odaya bağlanılıyor…'}</div>
      <div class="list-heading"><strong>Katılımcılar</strong><span>${names.length} kişi</span></div>
      <ul class="members">${names.map(person => `<li><span class="avatar">${escape(Array.from(person)[0].toLocaleUpperCase('tr'))}</span><strong>${escape(person)}</strong>${person === 'Caner' ? '<small>Oda sahibi</small>' : ''}</li>`).join('')}</ul>
      ${room ? `<input class="invite-input" aria-label="Davet bağlantısı" readonly value="${escape(link())}"><button class="secondary" id="copy">${copied ? 'Bağlantı kopyalandı ✓' : 'Davet bağlantısını kopyala'}</button>
        <button class="primary" id="draw" ${names.length < 3 ? 'disabled' : ''}>Kurayı çek <span aria-hidden="true">✦</span></button>
        <p class="subtle">Kura için en az 3 kişi gerekir. Canlı katılım için bu sayfayı açık tut.</p>` : ''}
      <details class="transfer" id="transfer" ${transferOpen ? 'open' : ''}>
        <summary>${room ? 'Canlı bağlantı yoksa katılım kodu ekle' : 'Bağlanamadın mı? Katılım kodu kullan'}</summary>
        ${room ? `<form id="import-guest"><label for="guest-code">Katılımcının sana gönderdiği kod</label>
          <textarea id="guest-code" required rows="3" maxlength="4000" autocapitalize="none" spellcheck="false">${escape(importedCode)}</textarea>
          <button class="secondary">Katılımcıyı ekle</button></form>` : `
          <p>Caner’e kodunu özelden gönder. O seni havuza ekler ve çekilişten sonra kişisel sonuç bağlantını yollar. Bağlantıyı testi doldurduğun tarayıcıda aç.</p>
          <button class="secondary" id="copy-join">Katılım kodunu kopyala</button>
          ${joinCode ? `<textarea aria-label="Katılım kodun" readonly rows="3">${escape(joinCode)}</textarea>` : ''}
          <button class="secondary" id="retry">Canlı bağlantıyı yeniden dene</button>`}
        <p id="transfer-note" role="status">${escape(transferNote)}</p>
      </details>
      ${errorMessage()}
    </section>`;
  } else if (screen === 'animation') {
    markup = '<section class="paper panel reveal"><div class="present" aria-hidden="true">🎁</div><h1 tabindex="-1">Kura çekiliyor!</h1><p>Yılbaşı sürprizin birazdan burada…</p></section>';
  } else {
    const member = state.result;
    markup = `<section class="paper panel result"><div class="tile" aria-hidden="true">🎁</div><div class="eyebrow">SANA ÇIKAN KİŞİ</div>
      <h1 tabindex="-1">${escape(member.name)}</h1><p>Hediye seçmek için mini test cevaplarına göz at.</p>
      <dl>${questions.map(([icon, question, options], step) => `<div><span aria-hidden="true">${icon}</span><dt>${question}</dt><dd>${options[member.answers[step]]}</dd></div>`).join('')}</dl>
      <button class="primary" id="pdf">Hediye rehberini PDF indir <span aria-hidden="true">↓</span></button><div id="pdf-error" role="status"></div>
      ${room?.matches ? `<details class="transfer results-share"><summary>Katılımcılara özel sonuç bağlantıları</summary>
      <p>Canlı bağlanamayanlara kendi satırındaki bağlantıyı özelden gönder.</p><ul class="members">
      ${Object.entries(room.members).filter(([id]) => id !== room.token).map(([id, person]) => `<li><span>${escape(person.name)}</span><button class="secondary compact" data-result="${id}">Sonuç bağlantısını kopyala</button></li>`).join('')}</ul>
      <textarea aria-label="Kopyalanacak sonuç bağlantısı" id="result-link" readonly rows="2" hidden></textarea><p id="result-note" role="status"></p></details>` : ''}</section>`;
  }
  app.innerHTML = header + markup + footer;
}

function nameForm() {
  return `<form id="join"><label for="name">Adın</label><input id="name" name="name" autocomplete="given-name" maxlength="36" required placeholder="Örn. Deniz" value="${escape(name)}">${errorMessage()}
  <button class="primary">Teste başla ${arrow}</button></form>`;
}

function errorMessage() {
  return error ? `<p class="error" role="alert">${escape(error)}</p>` : '';
}

const validMember = member => validName(member?.name) && Array.isArray(member.answers) &&
  member.answers.length === questions.length &&
  member.answers.every((option, i) => Number.isInteger(option) && option >= 0 && option < questions[i][2].length);
function register(token, member) {
  if (!/^[a-f0-9]{32}$/.test(token || '') || !validMember(member)) return 'Adını ve test cevaplarını kontrol et.';
  if (room.members[token]) return '';
  if (room.matches) return 'Kura çekildi. Bu odaya yeni katılım kapalı.';
  if (canonical(member.name) === 'caner' && token !== room.token) return 'Caner adı oda sahibine ayrıldı. Adına soyadını ekleyebilirsin.';
  if (Object.values(room.members).some(person => canonical(person.name) === canonical(member.name))) return 'Bu ad kullanılıyor. Adına soyadını da ekleyebilirsin.';
  room.members[token] = { name: member.name.trim(), answers: [...member.answers] };
  saveRoom();
  return '';
}

function update(next) {
  state = next;
  if (next.result && next.remainingMs > 0) {
    if (revealAt !== next.revealsAt) {
      revealAt = next.revealsAt;
      clearTimeout(timer);
      timer = setTimeout(() => update({ ...next, remainingMs: 0 }), next.remainingMs);
    }
    if (screen !== 'animation') show('animation', true);
    return;
  }
  if (next.result) {
    if (guest && !guest.result) {
      guest.result = next.result;
      localStorage.setItem(guestKey, JSON.stringify(guest));
    }
    if (screen !== 'result') show('result', true);
    return;
  }
  if (screen === 'pool') render();
}

function status(value) {
  if (online === value) return;
  online = value;
  if (screen === 'pool') render();
}

function connectGuest() {
  retryGuest = runGuest(roomId, { type: 'join', ...guest }, update, status, message => {
    name = guest.member.name;
    answers = guest.member.answers;
    guest = null;
    localStorage.removeItem(guestKey);
    error = message;
    show('home', true);
  });
}

function startHost() {
  publish = runHost(room, update, status, register);
  publish();
}

async function copyOrSelect(value, target) {
  try { await navigator.clipboard.writeText(value); return true; }
  catch { if(target){ target.hidden = false; target.value = value; target.select(); } return false; }
}

app.addEventListener('input', event => {
  if (event.target.id === 'guest-code') importedCode = event.target.value;
});

app.addEventListener('submit', async event => {
  if (event.target.id === 'import-guest') {
    event.preventDefault();
    try {
      if (!importedCode.trim() || importedCode.length > 4000) throw Error('Geçersiz kod.');
      const item = await readJoinCode(room.id, room.keys.privateKey, importedCode);
      if (item?.token === room.token) throw Error('Geçersiz kod.');
      const result = register(item?.token, item?.member);
      if (result) transferNote = result;
      else {
        importedCode = '';
        transferNote = item.member.name.trim() + ' havuza eklendi.';
        publish?.();
      }
    } catch { transferNote = 'Kod okunamadı. Katılımcıdan bu odaya ait kodun tamamını iste.'; }
    return render();
  }
  if (event.target.id !== 'join') return;
  event.preventDefault();
  name = new FormData(event.target).get('name').trim().replace(/\s+/g, ' ');
  if (!validName(name) || canonical(name) === 'caner') {
    error = 'En az iki harfli bir ad yaz. Caner adı oda sahibine ayrıldı.';
    return render();
  }
  error = '';
  index = 0;
  show('quiz', true);
});

app.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.option !== undefined) {
    answers[index] = Number(button.dataset.option);
    for (const choice of app.querySelectorAll('.choice')) {
      choice.setAttribute('aria-pressed', String(choice === button));
    }
    app.querySelector('#next').disabled = false;
  }
  if (button.id === 'host') {
    button.disabled = true;
    try { room = { id: key(), token: key(), keys: await createRoomKeys(), members: {} }; }
    catch { button.disabled = false; return; }
    saveRoom();
    name = 'Caner';
    show('quiz', true);
  }
  if (button.id === 'back') {
    if (index > 0) {
      index--;
      show('quiz', true);
    } else {
      if (room) {
        localStorage.removeItem(hostKey);
        room = null;
      }
      show('home', true);
    }
  }
  if (button.id === 'next') {
    if (index < questions.length - 1) {
      index++;
      return show('quiz', true);
    }
    show('pool', true);
    const member = { name, answers };
    if (room) {
      register(room.token, member);
      startHost();
    } else {
      guest = { token: key(), member };
      localStorage.setItem(guestKey, JSON.stringify(guest));
      connectGuest();
    }
  }
  if (button.id === 'copy') {
    const inviteInput = app.querySelector('.invite-input');
    try {
      await navigator.clipboard.writeText(link());
      copied = true;
      render();
    } catch {
      inviteInput.select();
    }
  }
  if (button.id === 'copy-join' && guest) {
    button.disabled = true;
    try {
      joinCode ||= await makeJoinCode(roomId, hostPublic, { token: guest.token, member: guest.member });
      guest.joinedManually = true;
      localStorage.setItem(guestKey, JSON.stringify(guest));
      render();
      const field = app.querySelector('[aria-label="Katılım kodun"]');
      app.querySelector('#transfer-note').textContent = (await copyOrSelect(joinCode, field)) ? 'Kod kopyalandı. Caner’e özelden gönder.' : 'Kodu kopyalayıp Caner’e özelden gönder.';
    } catch {
      transferNote = 'Kod oluşturulamadı. Sayfayı yenileyip yeniden dene.';
      render();
    }
    return;
  }
  if (button.id === 'retry') {
    retryGuest?.();
    app.querySelector('#transfer-note').textContent = 'Canlı bağlantı yeniden deneniyor…';
    return;
  }
  if (button.dataset.result && room?.matches) {
    const token = button.dataset.result;
    if (!Object.hasOwn(room.matches, token)) return;
    button.disabled = true;
    const target = app.querySelector('#result-link');
    const label = app.querySelector('#result-note');
    try {
      const linkParams = inviteParams();
      linkParams.set('sonuc', await makeResultCode(room.id, token, room.members[room.matches[token]]));
      const value = baseLink() + '#' + linkParams;
      label.textContent = (await copyOrSelect(value, target)) ? 'Kopyalandı. Yalnızca ' + room.members[token].name + ' ile paylaş.' : 'Bağlantıyı ilgili kişiye özelden gönder.';
    } catch { label.textContent = 'Bağlantı hazırlanamadı. Tekrar dene.'; }
    finally {button.disabled = false;}
    return;
  }
  if (button.id === 'draw' && room && !room.matches) {
    const count = Object.keys(room.members).length;
    if (count < 3 || !confirm(`${count} kişiyle kura çekilsin mi? Çekilişten sonra katılım kapanacak.`)) return;
    room.matches = draw(room.members);
    room.revealsAt = Date.now() + 5000;
    saveRoom();
    publish();
  }
  if (button.id === 'pdf') {
    button.disabled = true;
    try {
      const { downloadProfile } = await import('./pdf.js');
      await downloadProfile(state.result);
    } catch {
      app.querySelector('#pdf-error').textContent = 'PDF indirilemedi. Tekrar dene.';
    } finally {
      button.disabled = false;
    }
  }
});

async function openResult() {
  try {
    const result = await readResultCode(roomId, guest?.token, resultCode);
    if (!validMember(result)) throw Error('Geçersiz sonuç.');
    update({ result, remainingMs: 0 });
    history.replaceState(null, '', baseLink() + '#' + new URLSearchParams({ v: '2', oda: roomId, anahtar: hostPublic }));
  } catch { show('link-error'); }
}

if (resultCode && invited) {
  void openResult();
} else if (room?.members[room.token]) {
  show('pool');
  startHost();
} else if (guest?.result) {
  update({ result: guest.result, remainingMs: 0 });
} else if (guest) {
  show('pool');
  connectGuest();
} else {
  show('home');
}

window.addEventListener('hashchange', () => location.reload());
