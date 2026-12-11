import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
}

let cachedConfig: FirebaseAppletConfig | null = null;

export function getFirebaseConfig(): FirebaseAppletConfig {
  if (cachedConfig) return cachedConfig;
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error('firebase-applet-config.json is missing. Provision Firebase first.');
  }
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
  if (!raw.projectId || raw.projectId === 'remixed-project-id') {
    throw new Error('Firebase project is not provisioned (placeholder config detected).');
  }
  cachedConfig = raw;
  return raw;
}

export interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  idToken: string;
  isBootstrapAdmin: boolean;
}

interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let certCache: CertCache | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (certCache && Date.now() < certCache.expiresAtMs) {
    return certCache.certs;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public certificates (${res.status}).`);
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await res.json()) as Record<string, string>;
  certCache = {
    certs,
    expiresAtMs: Date.now() + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

export async function checkFirebaseAuthHealth(): Promise<{
  ok: boolean;
  latencyMs: number;
  projectId?: string;
  detail: string;
  lastVerifiedAt?: string;
}> {
  const started = Date.now();
  try {
    const cfg = getFirebaseConfig();
    const certs = await getFirebasePublicCerts();
    const keyCount = Object.keys(certs).length;
    return {
      ok: keyCount > 0,
      latencyMs: Math.max(1, Date.now() - started),
      projectId: cfg.projectId,
      detail: `Firebase Auth RS256 verification active for project ${cfg.projectId} (${keyCount} public keys cached/verified).`,
      lastVerifiedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.max(1, Date.now() - started),
      detail: err instanceof Error ? err.message : 'Firebase Auth verification probe failed.',
    };
  }
}

function base64UrlToBuffer(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export const ADMIN_BOOTSTRAP_EMAIL = 'tharun01d@gmail.com';

export async function verifyFirebaseBearerToken(
  authHeader: string | undefined
): Promise<VerifiedCaller> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Authentication required: Missing Authorization Bearer token.');
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid Firebase ID token format.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    email?: string;
    email_verified?: boolean;
    exp?: number;
    iat?: number;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid Firebase ID token header.');
  }

  const config = getFirebaseConfig();
  const expectedIssuer = `https://securetoken.google.com/${config.projectId}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.aud !== config.projectId) {
    throw new Error('Firebase token audience mismatch.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Firebase token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Firebase token missing subject UID.');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Firebase ID token expired. Please refresh session.');
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('Firebase ID token issued-at timestamp invalid.');
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unable to match Firebase ID token signing key.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signatureValid = verifier.verify(certPem, base64UrlToBuffer(signatureB64));
  if (!signatureValid) {
    throw new Error('Firebase ID token cryptographic signature invalid.');
  }

  const email = payload.email || '';
  const emailVerified = Boolean(payload.email_verified);
  const isBootstrapAdmin =
    emailVerified && email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

  return {
    uid: payload.sub,
    email,
    emailVerified,
    idToken: token,
    isBootstrapAdmin,
  };
}
