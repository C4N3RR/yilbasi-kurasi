const curve = { name: 'ECDH', namedCurve: 'P-256' };
const subtle = () => crypto.subtle;
const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
function un64(text) {
  if (typeof text !== 'string' || !/^[A-Za-z0-9_-]+$/.test(text) || text.length > 8192) throw Error('Geçersiz kod.');
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
}
const newPair = () => subtle().generateKey(curve, true, ['deriveKey']);
const pub = key => subtle().importKey('raw', un64(key), curve, false, []);
const shared = (priv, publicKey) => subtle().deriveKey({ name: 'ECDH', public: publicKey }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const context = (room, kind) => enc.encode('yilbasi-v2:' + kind + ':' + room);
async function seal(key, aad, object) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, enc.encode(JSON.stringify(object)));
  return b64(iv) + '.' + b64(encrypted);
}
async function open(key, aad, parts) {
  if (parts.length !== 2) throw Error('Geçersiz kod.');
  const iv = un64(parts[0]);
  if (iv.length !== 12) throw Error('Geçersiz kod.');
  return JSON.parse(dec.decode(await subtle().decrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, un64(parts[1]))));
}
export async function createRoomKeys() {
  const pair = await newPair();
  return { publicKey: b64(await subtle().exportKey('raw', pair.publicKey)), privateKey: await subtle().exportKey('jwk', pair.privateKey) };
}
export async function makeJoinCode(id, hostPublic, guest) {
  const pair = await newPair();
  const key = await shared(pair.privateKey, await pub(hostPublic));
  return 'K2.' + b64(await subtle().exportKey('raw', pair.publicKey)) + '.' + await seal(key, context(id, 'join'), guest);
}
export async function readJoinCode(id, hostPrivate, code) {
  const [v, sender, ...rest] = code.trim().split('.');
  if (v !== 'K2') throw Error('Geçersiz kod.');
  const key = await shared(await subtle().importKey('jwk', hostPrivate, curve, false, ['deriveKey']), await pub(sender));
  return open(key, context(id, 'join'), rest);
}
const tokenKey = token => {
  if (!/^[a-f0-9]{32}$/.test(token || '')) throw Error('Bu tarayıcıda katılım yok.');
  return subtle().importKey('raw', Uint8Array.from(token.match(/../g), x => parseInt(x, 16)), 'AES-GCM', false, ['encrypt', 'decrypt']);
};
export async function makeResultCode(id, token, result) {
  return seal(await tokenKey(token), context(id, 'result'), result);
}
export async function readResultCode(id, token, code) {
  return open(await tokenKey(token), context(id, 'result'), code.split('.'));
}
