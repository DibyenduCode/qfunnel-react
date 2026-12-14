import { api } from '../api/client';

const STORAGE_KEY = 'qfunnel_ref_attribution';
const SESSION_TRACKED_KEY = 'qfunnel_ref_tracked_session';
const TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function normalizeReferralCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function getStoredReferralCode(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    if (!parsed?.code || !parsed?.expiresAt || Date.now() > Number(parsed.expiresAt)) {
      localStorage.removeItem(STORAGE_KEY);
      return '';
    }
    return String(parsed.code);
  } catch {
    return '';
  }
}

export function setStoredReferralCode(rawCode: string): string {
  const code = normalizeReferralCode(rawCode);
  if (!code) return '';
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ code, expiresAt: Date.now() + TTL_MS })
    );
  } catch {
    // ignore storage quota error
  }
  return code;
}

export function captureAndTrackReferral(search: string, pathname: string): void {
  const params = new URLSearchParams(search);
  const rawRef = params.get('ref') || '';
  if (!rawRef) return;

  const code = setStoredReferralCode(rawRef);
  if (!code) return;

  try {
    const trackedInSession = sessionStorage.getItem(SESSION_TRACKED_KEY);
    if (trackedInSession === code) {
      return;
    }
    sessionStorage.setItem(SESSION_TRACKED_KEY, code);
  } catch {
    // continue gracefully
  }

  api
    .post('/api/affiliate/track-click', {
      ref: code,
      landing_path: pathname || '/',
      referrer_url: typeof document !== 'undefined' ? document.referrer || '' : '',
    })
    .catch(() => {
      // silent telemetry failure
    });
}
