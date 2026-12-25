// Fetches what waits at the end of a short link. The key stands behind the # and never leaves the browser. Apple is
// asked for a letter by its name and hands out something only that key can open. As in Room.swift.

const encoder = new TextEncoder();
const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (letter) => letter.charCodeAt(0));

export const isShort = (hash) => /^#[\w-]{22}$/.test(hash);

/** The name of the letter a short link leads to, and the key that opens it. */
export async function room(hash) {
  const secret = await crypto.subtle.importKey('raw', bytes(hash.slice(1)), 'HKDF', false, ['deriveBits']);
  const derive = async (purpose, length) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: encoder.encode(`sofrarium.${purpose}`) }, secret, length * 8));
  const topic = Array.from(await derive('topic', 16), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return { name: `${topic}.link`, key: await crypto.subtle.importKey('raw', await derive('key', 32), 'AES-GCM', false, ['decrypt']) };
}

/** What is in a letter, in the form of a long link. Fails when it was changed or laid down under another name. */
export async function unseal(sealed, { name, key }) {
  const all = bytes(sealed);
  return `#${new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12), additionalData: encoder.encode(name) }, key, all.slice(12)))}`;
}

/** Throws an Error called inApp (this page may not ask), gone or offline. */
export async function fetchLetter(hash, { address, token }) {
  if (!token) throw new Error('inApp');
  const place = await room(hash);
  let answer;
  try {
    // Plain text needs no question beforehand whether asking is allowed.
    answer = await fetch(`${address}?ckAPIToken=${encodeURIComponent(token)}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ records: [{ recordName: place.name }], desiredKeys: ['body'] }) });
  } catch { throw new Error('offline'); }
  if (!answer.ok) throw new Error(answer.status === 404 ? 'gone' : 'inApp');
  const record = (await answer.json()).records?.[0];
  if (!record?.fields?.body) throw new Error('gone');
  try { return await unseal(record.fields.body.value, place); } catch { throw new Error('damaged'); }
}
