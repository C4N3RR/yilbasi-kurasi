import Peer from 'peerjs';

export const key = () => crypto.randomUUID().replaceAll('-', '');
export const canonical = name => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr');
export const validName = name => typeof name === 'string' && canonical(name).length >= 2 && name.length <= 36;

function shuffled(values) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index--) {
    const range = index + 1;
    const random = new Uint32Array(1);
    const limit = Math.floor(2 ** 32 / range) * range;
    do crypto.getRandomValues(random); while (random[0] >= limit);
    const chosen = random[0] % range;
    [copy[index], copy[chosen]] = [copy[chosen], copy[index]];
  }
  return copy;
}

export function draw(members) {
  const ids = Object.keys(members);
  let recipients;
  do recipients = shuffled(ids); while (ids.some((id, index) => id === recipients[index]));
  return Object.fromEntries(ids.map((id, index) => [id, recipients[index]]));
}

function createPeer(id) {
  const options = import.meta.env.DEV && import.meta.env.VITE_SIGNAL_PORT ? {
    host: location.hostname,
    port: Number(import.meta.env.VITE_SIGNAL_PORT),
    secure: false,
    config: { iceServers: [] },
  } : {};
  return id ? new Peer('yilbasi-' + id, options) : new Peer(options);
}

export function runHost(room, update, status, register) {
  const clients = new Map();
  let peer;

  function snapshot(token) {
    return {
      names: Object.values(room.members).map(member => member.name),
      revealsAt: room.revealsAt,
      remainingMs: Math.max(0, (room.revealsAt || 0) - Date.now()),
      result: room.matches ? room.members[room.matches[token]] : null,
    };
  }

  function broadcast() {
    if (room.members[room.token]) update(snapshot(room.token));
    for (const [token, connection] of clients) {
      if (connection.open) connection.send({ type: 'state', state: snapshot(token) });
    }
  }

  try { peer = createPeer(room.id); }
  catch { status(false); return broadcast; }
  const recover = () => {
    if (peer.disconnected && !peer.destroyed && navigator.onLine) peer.reconnect();
  };
  peer.on('open', () => status(true));
  peer.on('error', error => {
    if (error.type !== 'peer-unavailable') status(false);
  });
  peer.on('disconnected', () => {
    status(false);
    setTimeout(recover, 2000);
  });
  window.addEventListener('online', recover);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recover(); });
  peer.on('connection', connection => {
    let token;
    connection.on('data', message => {
      if (!message || !/^[a-f0-9]{32}$/.test(message.token) || message.token === room.token) return;
      if (token && token !== message.token) return;
      const error = message.type === 'join' ? register(message.token, message.member) :
        room.members[message.token] ? '' : 'Bu katılımcı odada bulunamadı.';
      if (error) {
        connection.send({ type: 'error', error });
        return;
      }
      token = message.token;
      const previous = clients.get(token);
      clients.set(token, connection);
      if (previous && previous !== connection) previous.close();
      broadcast();
    });
    connection.on('close', () => {
      if (clients.get(token) === connection) clients.delete(token);
    });
  });
  return broadcast;
}

export function runGuest(id, message, update, status, rejected) {
  let peer;
  try { peer = createPeer(); }
  catch { status(false); return () => location.reload(); }
  let connection;
  let started = 0;
  let nextAttempt = 0;
  let stopped = false;
  let acknowledged = false;

  function abandon(current) {
    if (current !== connection) return;
    connection = null;
    acknowledged = false;
    nextAttempt = Date.now() + 2500;
    current.close();
    status(false);
  }
  function connect(force = false) {
    if (stopped || !navigator.onLine) return;
    if (peer.destroyed) { if (force) location.reload(); return; }
    if (peer.disconnected) { try { peer.reconnect(); } catch {} return; }
    if (!peer.open || (connection?.open && acknowledged)) return;
    const now = Date.now();
    if (!force && (now < nextAttempt || (connection && now - started < 30000))) return;
    if (connection) abandon(connection);
    started = now;
    try { connection = peer.connect('yilbasi-' + id, { reliable: true }); }
    catch { nextAttempt = now + 2500; return; }
    const current = connection;
    if (!current) { nextAttempt = now + 2500; return; }
    current.on('open', () => {
      if (current === connection) current.send(message);
    });
    current.on('data', reply => {
      if (current !== connection || !reply) return;
      if (reply.type === 'error') {
        stopped = true;
        clearInterval(retry);
        window.removeEventListener('online', wake);
        document.removeEventListener('visibilitychange', wake);
        peer.destroy();
        rejected(reply.error);
        return;
      }
      if (reply.type === 'state') {
        acknowledged = true;
        status(true);
        update(reply.state);
      }
    });
    current.on('close', () => abandon(current));
    current.on('error', () => abandon(current));
    current.on('iceStateChanged', state => {
      if (state === 'failed' || state === 'closed') abandon(current);
    });
  }
  const wake = () => { if (!document.hidden) connect(); };
  const retry = setInterval(wake, 2500);
  peer.on('open', wake);
  peer.on('error', error => {
    if (error.type === 'peer-unavailable' && connection && !acknowledged) abandon(connection);
    else if (!acknowledged) status(false);
  });
  peer.on('disconnected', () => { if (!acknowledged) status(false); });
  window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', wake);
  return () => connect(true);
}
