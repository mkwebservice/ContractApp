const CREDENTIAL_KEY = 'contractflow_biometric_cred_id';
const ENABLED_KEY = 'contractflow_biometric_enabled';

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Checks whether the current device/browser supports platform biometric authentication
 * (Windows Hello on Windows, Fingerprint/Face on Android).
 */
export async function isBiometricAvailable(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !window.PublicKeyCredential ||
    !navigator.credentials
  ) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function isBiometricEnabled(): boolean {
  return localStorage.getItem(ENABLED_KEY) === 'true' && Boolean(localStorage.getItem(CREDENTIAL_KEY));
}

/**
 * Registers a platform biometric credential (Windows Hello / Android Fingerprint) for quick-unlock.
 */
export async function enrollBiometricUnlock(userId: string, userEmail: string): Promise<boolean> {
  const available = await isBiometricAvailable();
  if (!available) return false;

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const userIdBytes = new TextEncoder().encode(userId);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: {
        name: 'ContractFlow',
        id: window.location.hostname,
      },
      user: {
        id: userIdBytes,
        name: userEmail || 'user@contractflow.app',
        displayName: userEmail || 'ContractFlow User',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 }, // ES256
        { type: 'public-key', alg: -257 }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;

  if (!credential) return false;

  const credId = bufferToBase64Url(credential.rawId);
  localStorage.setItem(CREDENTIAL_KEY, credId);
  localStorage.setItem(ENABLED_KEY, 'true');
  return true;
}

/**
 * Prompts the user to verify biometrics (Windows Hello / Android Fingerprint) to unlock the app.
 */
export async function verifyBiometricUnlock(): Promise<boolean> {
  const credId = localStorage.getItem(CREDENTIAL_KEY);
  if (!credId) return false;

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [
          {
            id: base64UrlToBuffer(credId),
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return Boolean(assertion);
  } catch {
    return false;
  }
}

export function disableBiometricUnlock(): void {
  localStorage.removeItem(CREDENTIAL_KEY);
  localStorage.removeItem(ENABLED_KEY);
}
