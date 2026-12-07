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
  const peer = createPeer(room.id);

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

  peer.on('open', () => status(true));
  peer.on('error', error => {
    if (error.type !== 'peer-unavailable') status(false);
  });
  peer.on('disconnected', () => {
    status(false);
    setTimeout(() => { if (peer.disconnected && !peer.destroyed) peer.reconnect(); }, 2000);
  });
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
  const peer = createPeer();
  let connection;
  let connectingSince = 0;
  function connect() {
    if (!peer.open || connection?.open) return;
    if (Date.now() - connectingSince < 6500) return;
    connection?.close();
    connectingSince = Date.now();
    connection = peer.connect('yilbasi-' + id, { reliable: true });
    const current = connection;
    current.on('open', () => {
      if (current === connection) current.send(message);
    });
    current.on('data', reply => {
      if (current !== connection) return;
      if (reply.type === 'error') {
        clearInterval(retry);
        peer.destroy();
        rejected(reply.error);
      }
      if (reply.type === 'state') {
        status(true);
        update(reply.state);
      }
    });
    current.on('close', () => {
      if (current === connection) status(false);
    });
  }
  peer.on('open', connect);
  peer.on('error', error => {
    if (!connection?.open || error.type !== 'peer-unavailable') status(false);
  });
  peer.on('disconnected', () => {
    if (!connection?.open) status(false);
  });
  const retry = setInterval(() => {
    if (peer.disconnected && !peer.destroyed) peer.reconnect();
    connect();
  }, 2000);
}
