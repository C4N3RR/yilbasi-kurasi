import './style.css';
import { questions } from './questions.js';
import { canonical, draw, key, runGuest, runHost, validName } from './room.js';

const app = document.querySelector('#app');
const roomId = new URLSearchParams(location.hash.slice(1)).get('oda');
const invited = /^[a-f0-9]{32}$/.test(roomId || '');
const hostKey = 'noel-host-v1';
const savedHost = JSON.parse(localStorage.getItem(hostKey) || 'null');
let room = invited ? null : savedHost;
const guestKey = 'noel-guest-' + roomId;
let guest = invited ? JSON.parse(localStorage.getItem(guestKey) || 'null') : null;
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

const escape = value => String(value).replace(/[&<>"']/g, symbol => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[symbol]);
const arrow = '<span aria-hidden="true">→</span>';
const header = '<header><span class="brand-mark" aria-hidden="true">✦</span><span>Gizli Noel Baba</span></header>';
const footer = '<footer><span>✧</span> Mutlu yıllar! <span>✧</span></footer>';
const link = () => location.href.split('#')[0] + '#oda=' + room.id;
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
  if (screen === 'home') {
    markup = `<section class="welcome"><div class="hero"><div class="hero-art"></div><div class="hero-copy">
      <div class="edition"><span></span> YILBAŞI ÖZEL <span></span></div>
      <h1 tabindex="-1">Gizli<br>Noel <em>Baba</em></h1>
      <p>Bir isim çek, bir gülümseme hediye et.</p>
    </div></div><div class="paper entry">
      <div class="welcome-icon" aria-hidden="true">✧</div><h2>Hoş geldin!</h2>
      <p>${invited ? 'Adını yaz, mini testi çöz ve yılbaşı çekilişine katıl.' : 'Arkadaşlarınla küçük bir yılbaşı sürprizi hazırla.'}</p>
      ${invited ? nameForm() : '<button class="primary" id="host">Caner olarak oda aç ' + arrow + '</button><p class="subtle">Katılmak için Caner’in davet bağlantısını aç.</p>'}
      ${invited ? '<p class="subtle">◷ &nbsp; Yaklaşık 2–3 dakika</p>' : ''}
    </div></section>`;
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
      <div class="live ${online ? 'connected' : ''}" role="status"><i></i>${online ? 'Oda açık' : 'Bağlantı bekleniyor…'}</div>
      <div class="list-heading"><strong>Katılımcılar</strong><span>${names.length} kişi</span></div>
      <ul class="members">${names.map(person => `<li><span class="avatar">${escape(Array.from(person)[0].toLocaleUpperCase('tr'))}</span><strong>${escape(person)}</strong>${person === 'Caner' ? '<small>Oda sahibi</small>' : ''}</li>`).join('')}</ul>
      ${room ? `<input class="invite-input" aria-label="Davet bağlantısı" readonly value="${escape(link())}"><button class="secondary" id="copy">${copied ? 'Bağlantı kopyalandı ✓' : 'Davet bağlantısını kopyala'}</button>
        <button class="primary" id="draw" ${names.length < 3 || !online ? 'disabled' : ''}>Kurayı çek <span aria-hidden="true">✦</span></button>
        <p class="subtle">Kura için en az 3 kişi gerekir. Herkes sonucunu alana kadar bu sayfayı açık tut.</p>` : ''}
      ${errorMessage()}
    </section>`;
  } else if (screen === 'animation') {
    markup = '<section class="paper panel reveal"><div class="present" aria-hidden="true">🎁</div><h1 tabindex="-1">Kura çekiliyor!</h1><p>Yılbaşı sürprizin birazdan burada…</p></section>';
  } else {
    const member = state.result;
    markup = `<section class="paper panel result"><div class="tile" aria-hidden="true">🎁</div><div class="eyebrow">SANA ÇIKAN KİŞİ</div>
      <h1 tabindex="-1">${escape(member.name)}</h1><p>Hediye seçmek için mini test cevaplarına göz at.</p>
      <dl>${questions.map(([icon, question, options], step) => `<div><span aria-hidden="true">${icon}</span><dt>${question}</dt><dd>${options[member.answers[step]]}</dd></div>`).join('')}</dl>
      <button class="primary" id="pdf">Hediye rehberini PDF indir <span aria-hidden="true">↓</span></button><div id="pdf-error" role="status"></div></section>`;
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

function register(token, member) {
  if (!validName(member?.name) || !Array.isArray(member.answers) ||
    member.answers.length !== questions.length ||
    member.answers.some((option, step) => !Number.isInteger(option) || !questions[step][2][option])) return 'Adını ve test cevaplarını kontrol et.';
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
  runGuest(roomId, { type: 'join', ...guest }, update, status, message => {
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

app.addEventListener('submit', event => {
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
    room = { id: key(), token: key(), members: {} };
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
  if (button.id === 'draw' && !room.matches && online) {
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

if (room?.members[room.token]) {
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
