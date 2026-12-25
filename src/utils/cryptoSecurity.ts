// Cryptographic Security Engine for Tailor Platform
// Standard synchronous SHA-256 and salted credential hashing with zero external dependencies

// Standard SHA-256 implementation (FIPS 180-4)
function sha256Sync(ascii: string): string {
  function rightRotate(value: number, amount: number): number {
    return (value >>> amount) | (value << (32 - amount));
  }

  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let i = 0;
  let j = 0;
  let result = '';
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;

  // Initial hash values: first 32 bits of the fractional parts of the square roots of the first 8 primes 2..19
  const hash: number[] = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];

  // Round constants: first 32 bits of the fractional parts of the cube roots of the first 64 primes 2..311
  const k: number[] = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  // UTF-8 encoding support
  let binaryString = '';
  for (let c = 0; c < ascii.length; c++) {
    const code = ascii.charCodeAt(c);
    if (code < 128) {
      binaryString += String.fromCharCode(code);
    } else if (code < 2048) {
      binaryString += String.fromCharCode((code >> 6) | 192);
      binaryString += String.fromCharCode((code & 63) | 128);
    } else {
      binaryString += String.fromCharCode((code >> 12) | 224);
      binaryString += String.fromCharCode(((code >> 6) & 63) | 128);
      binaryString += String.fromCharCode((code & 63) | 128);
    }
  }

  const bitLength = binaryString.length * 8;
  for (i = 0; i < binaryString.length; i++) {
    words[i >> 2] |= (binaryString.charCodeAt(i) & 0xff) << (24 - (i % 4) * 8);
  }

  // Append 1 bit and pad
  words[bitLength >> 5] |= 0x80 << (24 - (bitLength % 32));
  words[(((bitLength + 64) >> 9) << 4) + 15] = bitLength;

  const w: number[] = new Array(64);
  for (i = 0; i < words.length; i += 16) {
    let [a, b, c, d, e, f, g, h] = hash;

    for (j = 0; j < 64; j++) {
      if (j < 16) {
        w[j] = words[i + j] || 0;
      } else {
        const s0 = rightRotate(w[j - 15], 7) ^ rightRotate(w[j - 15], 18) ^ (w[j - 15] >>> 3);
        const s1 = rightRotate(w[j - 2], 17) ^ rightRotate(w[j - 2], 19) ^ (w[j - 2] >>> 10);
        w[j] = (((w[j - 16] + s0) | 0) + ((w[j - 7] + s1) | 0)) | 0;
      }

      const s1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (((((h + s1) | 0) + ch) | 0) + ((k[j] + w[j]) | 0)) | 0;
      const s0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) | 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }

    hash[0] = (hash[0] + a) | 0;
    hash[1] = (hash[1] + b) | 0;
    hash[2] = (hash[2] + c) | 0;
    hash[3] = (hash[3] + d) | 0;
    hash[4] = (hash[4] + e) | 0;
    hash[5] = (hash[5] + f) | 0;
    hash[6] = (hash[6] + g) | 0;
    hash[7] = (hash[7] + h) | 0;
  }

  for (i = 0; i < 8; i++) {
    result += ((hash[i] >>> 0).toString(16)).padStart(8, '0');
  }

  return result;
}

export function hashStringSHA256(input: string): string {
  return sha256Sync(input);
}

// Generate secure random salt using CSPRNG
export function generateSalt(length: number = 16): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  if (typeof crypto === 'undefined' || typeof crypto.getRandomValues !== 'function') {
    throw new Error('Secure random number generator is unavailable in this environment.');
  }
  const randomBytes = new Uint32Array(length);
  crypto.getRandomValues(randomBytes);
  let salt = '';
  for (let i = 0; i < length; i++) {
    salt += chars.charAt(randomBytes[i] % chars.length);
  }
  return salt;
}

export function generateSecureId(prefix: string = 'id', byteLength: number = 6): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(byteLength);
    crypto.getRandomValues(buf);
    const hex = Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}-${Date.now()}-${hex}`;
  }
  throw new Error('Secure random number generator is unavailable in this environment.');
}

// Salted hash helper (3-round iterated key stretching for non-server utility needs)
export function hashPasswordWithSalt(password: string, salt: string): string {
  const round1 = sha256Sync(`${salt}_tailor_v3_${password}`);
  const round2 = sha256Sync(`${round1}:${salt}:${password.length}`);
  const round3 = sha256Sync(`${salt}::${round2}::salt_end`);
  return round3;
}

// Clean up any legacy client-side credential artifacts if present
import {
  getAdminBearerToken,
  getAdminGateToken,
  setAdminGateToken,
  hasOfflineAdminSessionFlag,
  setOfflineAdminSessionFlag,
} from './sessionTokens';

export function purgeLegacyClientSecrets(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('tailor_rbac_master_gate_cred_v4');
      localStorage.removeItem('tailor_rbac_role_mfa_credentials_v4');
      localStorage.removeItem('tailor_rbac_system_entropy_v3');
      localStorage.removeItem('tailor_admin_custom_master_password');
      localStorage.removeItem('tailor_admin_custom_pin');
      localStorage.removeItem('tailor_admin_custom_master_key');
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('tailor_rbac_master_gate_token_v4');
      sessionStorage.removeItem('tailor_rbac_admin_session_v3');
      sessionStorage.removeItem('tailor_admin_session_auth');
      sessionStorage.removeItem('tailor_admin_session_role');
      sessionStorage.removeItem('tailor_impersonated_mode');
    }
  } catch {
    // ignore storage access issues
  }
}

export function isPortalGateUnlocked(): boolean {
  let offlineGate = false;
  try {
    if (typeof sessionStorage !== 'undefined') {
      offlineGate = sessionStorage.getItem('ghorzah_ss_offline_admin_gate') === '1';
    }
  } catch {
    offlineGate = false;
  }
  return Boolean(getAdminGateToken() || getAdminBearerToken() || offlineGate || hasOfflineAdminSessionFlag());
}

export function lockPortalGate(): void {
  setAdminGateToken(null);
  setOfflineAdminSessionFlag(false);
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('tailor_rbac_master_gate_token_v4');
      sessionStorage.removeItem('ghorzah_ss_offline_admin_gate');
    }
  } catch {
    // ignore
  }
}

