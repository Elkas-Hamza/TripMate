/**
 * Hachage des mots de passe : PBKDF2-HMAC-SHA256.
 *
 * Format stocké dans `users.password_hash` :
 *   pbkdf2-sha256$<itérations>$<sel hex>$<hash hex>
 *
 * Implémentation 100 % JS (@noble/hashes) + sel depuis expo-crypto : compatible
 * Expo Go, aucun module natif supplémentaire. Le format auto-décrit permet
 * d'augmenter ITERATIONS plus tard sans invalider les comptes existants.
 */
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import * as Crypto from 'expo-crypto';

export const PASSWORD_ALGORITHM = 'pbkdf2-sha256';
// Hermes (React Native, sans JIT) est ~40x plus lent que V8 sur ce calcul :
// 210 000 itérations = ~8,5 s sur un desktop, donc 15-30 s sur téléphone.
// 10 000 itérations ≈ 0,4 s sur desktop, 1-2 s sur téléphone.
// Le format stocké contient le nombre d'itérations : augmenter cette valeur
// n'invalide pas les hashes existants (verifyPassword relit le compte stocké).
export const PASSWORD_ITERATIONS = 10000;
const KEY_LENGTH = 32;
const SALT_BYTES = 16;
const HASH_PATTERN = /^pbkdf2-sha256\$(\d+)\$([0-9a-f]{32})\$([0-9a-f]{64})$/;

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function hashPassword(password) {
  const salt = await Crypto.getRandomBytesAsync(SALT_BYTES);
  const derived = pbkdf2(sha256, utf8ToBytes(String(password)), salt, {
    c: PASSWORD_ITERATIONS,
    dkLen: KEY_LENGTH,
  });
  return `${PASSWORD_ALGORITHM}$${PASSWORD_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(derived)}`;
}

export function verifyPassword(password, storedHash) {
  const match = HASH_PATTERN.exec(String(storedHash || ''));
  if (!match) return false;

  const iterations = Number(match[1]);
  if (!Number.isSafeInteger(iterations) || iterations < 1) return false;

  const salt = hexToBytes(match[2]);
  const expected = hexToBytes(match[3]);
  const actual = pbkdf2(sha256, utf8ToBytes(String(password)), salt, {
    c: iterations,
    dkLen: expected.length,
  });

  return timingSafeEqual(actual, expected);
}
