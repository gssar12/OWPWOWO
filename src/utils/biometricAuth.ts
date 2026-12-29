// WebAuthn (Passkey / Fingerprint / Face ID / Windows Hello) & Recovery Code helpers
// Pure browser WebAuthn + WebCrypto (zero external dependencies)

export interface BiometricRegistrationResult {
  credentialId: string;
  publicKeySpkiB64: string;
  algorithm: number;
  deviceLabel: string;
}

export interface BiometricAssertionResult {
  credentialId: string;
  clientDataJSONB64: string;
  authenticatorDataB64: string;
  signatureB64: string;
  userHandleB64?: string;
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.credentials !== 'undefined' &&
    typeof navigator.credentials.create === 'function' &&
    typeof navigator.credentials.get === 'function'
  );
}

export async function isPlatformBiometricAvailable(): Promise<boolean> {
  if (!isWebAuthnSupported()) return false;
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return true;
  } catch {
    return false;
  }
}

export function bufferToBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToUint8Array(b64u: string): Uint8Array {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function bufferToBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

export function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function detectBiometricDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'جهاز الإدارة';
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'بصمة / Face ID — iPhone';
  if (/iPad/i.test(ua)) return 'بصمة / Face ID — iPad';
  if (/Android/i.test(ua)) return 'بصمة الجهاز — Android';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Touch ID — Mac';
  if (/Windows/i.test(ua)) return 'Windows Hello — جهاز ويندوز';
  return 'بصمة المتصفح الموثوق';
}

export function generateRecoveryCodes(count: number = 4): string[] {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    codes.push(`GHRZ-${chars.slice(0, 4)}-${chars.slice(4, 8)}`);
  }
  return codes;
}

function getEffectiveRpId(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const host = window.location.hostname;
  if (!host || host === '0.0.0.0') return undefined;
  return host;
}

export function mapWebAuthnErrorToArabic(err: unknown): string {
  const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: string }).name) : '';
  const msg = err && typeof err === 'object' && 'message' in err ? String((err as { message: string }).message) : '';
  if (name === 'NotAllowedError') {
    return 'تم إلغاء التحقق بالبصمة أو انتهت مهلة الاستجابة. حاول مرة أخرى.';
  }
  if (name === 'InvalidStateError') {
    return 'بصمة هذا الجهاز مسجلة بالفعل لهذا الحساب.';
  }
  if (name === 'SecurityError') {
    return 'تتطلب البصمة فتح الموقع عبر رابط آمن (HTTPS).';
  }
  if (name === 'NotSupportedError') {
    return 'هذا المتصفح أو الجهاز لا يدعم التحقق الحيوي بالبصمة.';
  }
  if (msg.includes('publicKey')) {
    return 'لم يتمكن المتصفح من قراءة المفتاح العام للبصمة.';
  }
  return 'تعذر إتمام التحقق بالبصمة. يمكنك استخدام كلمة المرور أو رمز الاسترداد.';
}

// Convert ASN.1 DER ECDSA signature (WebAuthn output) to raw IEEE P1363 (r || s, 64 bytes) for WebCrypto
function derEcdsaToP1363(der: Uint8Array): Uint8Array | null {
  if (der.length < 8 || der[0] !== 0x30) return null;
  let offset = 2;
  if (der[1] & 0x80) {
    const lenBytes = der[1] & 0x7f;
    offset = 2 + lenBytes;
  }
  if (der[offset] !== 0x02) return null;
  const rLen = der[offset + 1];
  const rStart = offset + 2;
  const rEnd = rStart + rLen;
  if (der[rEnd] !== 0x02) return null;
  const sLen = der[rEnd + 1];
  const sStart = rEnd + 2;
  const sEnd = sStart + sLen;
  if (sEnd > der.length) return null;

  const rBytes = der.slice(rStart, rEnd);
  const sBytes = der.slice(sStart, sEnd);

  const normalize32 = (bytes: Uint8Array): Uint8Array => {
    const trimmed = bytes[0] === 0x00 && bytes.length > 32 ? bytes.slice(bytes.length - 32) : bytes;
    if (trimmed.length === 32) return trimmed;
    const out = new Uint8Array(32);
    if (trimmed.length < 32) {
      out.set(trimmed, 32 - trimmed.length);
    } else {
      out.set(trimmed.slice(trimmed.length - 32));
    }
    return out;
  };

  const out = new Uint8Array(64);
  out.set(normalize32(rBytes), 0);
  out.set(normalize32(sBytes), 32);
  return out;
}

// Minimal CBOR decoder for WebAuthn attestationObject authData fallback
function extractP256SpkiFromAttestation(attObjBuf: ArrayBuffer): { spkiB64: string; alg: number } | null {
  try {
    const bytes = new Uint8Array(attObjBuf);
    // Locate "authData" ASCII key in CBOR map
    const target = [0x61, 0x75, 0x74, 0x68, 0x44, 0x61, 0x74, 0x61]; // "authData"
    let idx = -1;
    for (let i = 0; i <= bytes.length - target.length - 4; i++) {
      let match = true;
      for (let j = 0; j < target.length; j++) {
        if (bytes[i + j] !== target[j]) {
          match = false;
          break;
        }
      }
      if (match) {
        idx = i + target.length;
        break;
      }
    }
    if (idx < 0 || idx >= bytes.length) return null;

    // Read CBOR byte string header for authData (major type 2: 0x58 = 1-byte len, 0x59 = 2-byte len)
    const major = bytes[idx];
    let authStart = idx + 1;
    let authLen = 0;
    if (major === 0x58) {
      authLen = bytes[idx + 1];
      authStart = idx + 2;
    } else if (major === 0x59) {
      authLen = (bytes[idx + 1] << 8) | bytes[idx + 2];
      authStart = idx + 3;
    } else if (major >= 0x40 && major <= 0x57) {
      authLen = major - 0x40;
    } else {
      return null;
    }

    const authData = bytes.slice(authStart, authStart + authLen);
    if (authData.length < 55) return null;
    // Flags byte at offset 32; bit 6 (0x40) = attestedCredentialData
    if ((authData[32] & 0x40) === 0) return null;
    const credIdLen = (authData[53] << 8) | authData[54];
    const coseStart = 55 + credIdLen;
    if (coseStart >= authData.length) return null;
    const cose = authData.slice(coseStart);

    // Search for CBOR -2 (0x21 0x58 0x20 <32-byte X>) and -3 (0x22 0x58 0x20 <32-byte Y>)
    let xBytes: Uint8Array | null = null;
    let yBytes: Uint8Array | null = null;
    for (let k = 0; k <= cose.length - 35; k++) {
      if (cose[k] === 0x21 && cose[k + 1] === 0x58 && cose[k + 2] === 0x20) {
        xBytes = cose.slice(k + 3, k + 35);
      }
      if (cose[k] === 0x22 && cose[k + 1] === 0x58 && cose[k + 2] === 0x20) {
        yBytes = cose.slice(k + 3, k + 35);
      }
    }
    if (!xBytes || !yBytes || xBytes.length !== 32 || yBytes.length !== 32) return null;

    // Standard DER SubjectPublicKeyInfo prefix for P-256 uncompressed EC point
    const spkiPrefix = new Uint8Array([
      0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01,
      0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00, 0x04
    ]);
    const spki = new Uint8Array(spkiPrefix.length + 64);
    spki.set(spkiPrefix, 0);
    spki.set(xBytes, spkiPrefix.length);
    spki.set(yBytes, spkiPrefix.length + 32);
    return { spkiB64: bufferToBase64(spki), alg: -7 };
  } catch {
    return null;
  }
}

export async function registerAdminBiometricCredential(params: {
  username: string;
  displayName: string;
  challengeB64?: string;
  excludeCredentialIds?: string[];
}): Promise<BiometricRegistrationResult> {
  if (!isWebAuthnSupported()) {
    throw new Error('المتصفح لا يدعم المصادقة بالبصمة (WebAuthn).');
  }

  const challenge = params.challengeB64
    ? base64UrlToUint8Array(params.challengeB64)
    : crypto.getRandomValues(new Uint8Array(32));

  const userIdBytes = new TextEncoder().encode(`ghorzah-admin:${params.username || 'superadmin'}`);
  const rpId = getEffectiveRpId();

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: challenge.buffer as ArrayBuffer,
      rp: {
        name: 'غُرزة — إدارة المنصة',
        ...(rpId ? { id: rpId } : {})
      },
      user: {
        id: userIdBytes.buffer as ArrayBuffer,
        name: params.username || 'superadmin',
        displayName: params.displayName || 'المدير العام - غُرزة'
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },   // ES256 (ECDSA P-256)
        { type: 'public-key', alg: -257 }  // RS256 (fallback)
      ],
      excludeCredentials: (params.excludeCredentialIds || []).map((id) => ({
        type: 'public-key' as const,
        id: base64UrlToUint8Array(id).buffer as ArrayBuffer
      })),
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        residentKey: 'preferred',
        userVerification: 'required'
      },
      timeout: 60_000,
      attestation: 'none'
    }
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('لم يتم إنشاء مفتاح البصمة.');
  }

  const attResp = credential.response as AuthenticatorAttestationResponse & {
    getPublicKey?: () => ArrayBuffer | null;
    getPublicKeyAlgorithm?: () => number;
  };

  let publicKeySpkiB64 = '';
  let algorithm = -7;

  if (typeof attResp.getPublicKey === 'function') {
    const pkBuf = attResp.getPublicKey();
    if (pkBuf) {
      publicKeySpkiB64 = bufferToBase64(pkBuf);
      algorithm = typeof attResp.getPublicKeyAlgorithm === 'function' ? attResp.getPublicKeyAlgorithm() : -7;
    }
  }

  if (!publicKeySpkiB64 && attResp.attestationObject) {
    const parsed = extractP256SpkiFromAttestation(attResp.attestationObject);
    if (parsed) {
      publicKeySpkiB64 = parsed.spkiB64;
      algorithm = parsed.alg;
    }
  }

  if (!publicKeySpkiB64) {
    throw new Error('تعذر استخراج المفتاح العام للبصمة من هذا المتصفح.');
  }

  return {
    credentialId: bufferToBase64Url(credential.rawId),
    publicKeySpkiB64,
    algorithm,
    deviceLabel: detectBiometricDeviceLabel()
  };
}

export async function requestAdminBiometricAssertion(params: {
  credentialIds: string[];
  challengeB64?: string;
}): Promise<{ assertion: BiometricAssertionResult; expectedChallengeB64: string }> {
  if (!isWebAuthnSupported()) {
    throw new Error('المتصفح لا يدعم المصادقة بالبصمة (WebAuthn).');
  }

  const challengeBytes = params.challengeB64
    ? base64UrlToUint8Array(params.challengeB64)
    : crypto.getRandomValues(new Uint8Array(32));
  const expectedChallengeB64 = bufferToBase64Url(challengeBytes);
  const rpId = getEffectiveRpId();

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: challengeBytes.buffer as ArrayBuffer,
      ...(rpId ? { rpId } : {}),
      allowCredentials: params.credentialIds.map((id) => ({
        type: 'public-key' as const,
        id: base64UrlToUint8Array(id).buffer as ArrayBuffer
      })),
      userVerification: 'required',
      timeout: 60_000
    }
  })) as PublicKeyCredential | null;

  if (!assertion) {
    throw new Error('لم يكتمل التحقق بالبصمة.');
  }

  const resp = assertion.response as AuthenticatorAssertionResponse;
  return {
    expectedChallengeB64,
    assertion: {
      credentialId: bufferToBase64Url(assertion.rawId),
      clientDataJSONB64: bufferToBase64Url(resp.clientDataJSON),
      authenticatorDataB64: bufferToBase64Url(resp.authenticatorData),
      signatureB64: bufferToBase64Url(resp.signature),
      userHandleB64: resp.userHandle ? bufferToBase64Url(resp.userHandle) : undefined
    }
  };
}

export async function verifyBiometricAssertionLocally(params: {
  assertion: BiometricAssertionResult;
  expectedChallengeB64: string;
  publicKeySpkiB64: string;
  algorithm: number;
}): Promise<boolean> {
  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) return false;
    const clientDataBytes = base64UrlToUint8Array(params.assertion.clientDataJSONB64);
    const clientData = JSON.parse(new TextDecoder().decode(clientDataBytes)) as {
      type?: string;
      challenge?: string;
      origin?: string;
    };
    if (clientData.type !== 'webauthn.get') return false;
    if (clientData.challenge !== params.expectedChallengeB64) return false;
    if (typeof window !== 'undefined' && clientData.origin !== window.location.origin) {
      return false;
    }

    const authData = base64UrlToUint8Array(params.assertion.authenticatorDataB64);
    if (authData.length < 37) return false;
    // Both User Present (0x01) and User Verified (0x04) must be set for biometric auth
    if ((authData[32] & 0x05) !== 0x05) return false;

    // Verify RP ID hash matches current hostname when present
    if (typeof window !== 'undefined' && window.location.hostname) {
      const rpDigest = new Uint8Array(
        await crypto.subtle.digest('SHA-256', new TextEncoder().encode(window.location.hostname))
      );
      for (let i = 0; i < 32; i++) {
        if (authData[i] !== rpDigest[i]) return false;
      }
    }

    const clientDataHash = new Uint8Array(
      await crypto.subtle.digest('SHA-256', clientDataBytes.buffer as ArrayBuffer)
    );
    const signedData = new Uint8Array(authData.length + clientDataHash.length);
    signedData.set(authData, 0);
    signedData.set(clientDataHash, authData.length);

    const spkiBytes = base64ToUint8Array(params.publicKeySpkiB64);
    const sigBytes = base64UrlToUint8Array(params.assertion.signatureB64);

    if (params.algorithm === -257) {
      const key = await crypto.subtle.importKey(
        'spki',
        spkiBytes.buffer as ArrayBuffer,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify']
      );
      return await crypto.subtle.verify(
        'RSASSA-PKCS1-v1_5',
        key,
        sigBytes.buffer as ArrayBuffer,
        signedData.buffer as ArrayBuffer
      );
    }

    // Default ES256 (-7)
    const p1363Sig = derEcdsaToP1363(sigBytes);
    if (!p1363Sig) return false;
    const key = await crypto.subtle.importKey(
      'spki',
      spkiBytes.buffer as ArrayBuffer,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      p1363Sig.buffer as ArrayBuffer,
      signedData.buffer as ArrayBuffer
    );
  } catch {
    return false;
  }
}
