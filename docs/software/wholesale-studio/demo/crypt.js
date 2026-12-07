/* Backups locked with a password: AES-256-GCM, the key from the password by PBKDF2-SHA-256 (310,000 rounds, a
   random 16-byte salt), a random 12-byte IV, through the browser's Web Crypto. This code writes the password
   nowhere; opening the file again takes the same password. */
(function (root, factory) {
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.StudioCrypt = api
})(globalThis, () => {
  'use strict'
  const FORMAT = 'wholesale-studio-locked', ROUNDS = 310000
  const subtle = () => globalThis.crypto && globalThis.crypto.subtle
  const available = () => !!subtle()

  function b64(bytes) {
    let s = ''
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
    return btoa(s)
  }
  const unb64 = (s) => Uint8Array.from(atob(String(s)), (c) => c.charCodeAt(0))

  async function keyFrom(password, salt, rounds) {
    const base = await subtle().importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
    return subtle().deriveKey({ name: 'PBKDF2', salt, iterations: rounds, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  }

  /** text → the locked file's text (JSON). */
  async function lock(text, password, rounds = ROUNDS) {
    if (!available()) throw Error('This browser cannot lock files')
    if (String(password || '').length < 8) throw Error('Use a password of 8 characters or more')
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12))
    const data = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, await keyFrom(password, salt, rounds), new TextEncoder().encode(text)))
    return JSON.stringify({ format: FORMAT, v: 1, cipher: 'AES-256-GCM', kdf: { name: 'PBKDF2-SHA-256', rounds, salt: b64(salt) }, iv: b64(iv), data: b64(data) })
  }

  const isLocked = (obj) => !!obj && obj.format === FORMAT

  /** A locked file's object → the text inside. A wrong password and a changed file give the same error. */
  async function unlock(obj, password) {
    if (!isLocked(obj) || obj.v !== 1) throw Error('This is not a locked Wholesale Studio backup')
    if (!available()) throw Error('This browser cannot open locked files')
    const rounds = Number(obj.kdf && obj.kdf.rounds)
    if (!Number.isInteger(rounds) || rounds < 100000 || rounds > 5000000) throw Error('This locked backup is damaged')
    try {
      const key = await keyFrom(String(password || ''), unb64(obj.kdf.salt), rounds)
      return new TextDecoder().decode(await subtle().decrypt({ name: 'AES-GCM', iv: unb64(obj.iv) }, key, unb64(obj.data)))
    } catch { throw Error('Wrong password, or the file was changed') }
  }

  return { lock, unlock, isLocked, available, FORMAT }
})
