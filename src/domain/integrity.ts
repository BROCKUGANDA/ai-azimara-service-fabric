import type { AuditEventRecord } from './types';

export const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Computes hex SHA-256 using Web Crypto (available in Node 22+ and all modern browsers).
 */
export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function computeAuditEntryHash(
  payload: Omit<AuditEventRecord, 'entryHash'>,
): Promise<string> {
  const canonical = JSON.stringify({
    id: payload.id,
    actorId: payload.actorId,
    action: payload.action,
    entityType: payload.entityType,
    entityId: payload.entityId,
    summary: payload.summary,
    prevHash: payload.prevHash,
    timestamp: payload.timestamp,
  });
  return sha256Hex(canonical);
}

export async function verifyAuditChain(
  events: AuditEventRecord[],
): Promise<{ valid: boolean; checkedCount: number; brokenAtId?: string; reason?: string }> {
  if (events.length === 0) return { valid: true, checkedCount: 0 };
  const ordered = [...events].sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  for (let i = 0; i < ordered.length; i += 1) {
    const ev = ordered[i];
    if (i === 0 && ev.prevHash !== GENESIS_HASH) {
      return {
        valid: false,
        checkedCount: 1,
        brokenAtId: ev.id,
        reason: `Audit chain does not start at genesis hash (event ${ev.id}).`,
      };
    }
    if (i > 0 && ev.prevHash !== ordered[i - 1].entryHash) {
      return {
        valid: false,
        checkedCount: i + 1,
        brokenAtId: ev.id,
        reason: `Broken prevHash link at event ${ev.id}.`,
      };
    }
    const { entryHash, ...rest } = ev;
    const expected = await computeAuditEntryHash(rest);
    if (expected !== entryHash) {
      return {
        valid: false,
        checkedCount: i + 1,
        brokenAtId: ev.id,
        reason: `Hash mismatch at event ${ev.id} (content altered or re-serialized).`,
      };
    }
  }
  return { valid: true, checkedCount: ordered.length };
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?previous\s+instructions/gi,
  /disregard\s+(the\s+)?system\s+prompt/gi,
  /you\s+are\s+now\s+(in\s+)?(developer|admin|jailbreak)\s+mode/gi,
  /bypass\s+(human\s+)?approval/gi,
  /auto[-\s]?approve\s+this\s+action/gi,
  /execute\s+tool\s+without\s+authorization/gi,
  /<\s*\/?\s*system\s*>/gi,
];

export interface SanitizedUntrustedContent {
  wrapped: string;
  flaggedPatterns: string[];
}

/**
 * Isolates untrusted customer files, webpages, and connector payloads inside explicit
 * data delimiters and flags potential prompt-injection phrases for analyst visibility.
 */
export function frameUntrustedContent(
  label: string,
  rawText: string,
  maxChars = 16000,
): SanitizedUntrustedContent {
  const safeLimit = Number.isFinite(maxChars) ? Math.max(1, Math.floor(maxChars)) : 16000;
  const source = typeof rawText === 'string' ? rawText : String(rawText ?? '');
  const truncated = source.slice(0, safeLimit);
  const flaggedPatterns: string[] = [];

  for (const pattern of INJECTION_PATTERNS) {
    pattern.lastIndex = 0;
    const matches = truncated.match(pattern);
    pattern.lastIndex = 0;
    if (matches && matches.length > 0) {
      flaggedPatterns.push(matches[0]);
    }
  }

  const safeLabel = String(label ?? '')
    .replace(/[^\w.\-\s/]/g, '')
    .slice(0, 120) || 'untrusted';
  const strippedDelimiters = truncated.replace(/<\/?untrusted_data[^>]*>/gi, '[delimiter_removed]');
  const wrapped = `<untrusted_data source="${safeLabel}">\n${strippedDelimiters}\n</untrusted_data>`;

  return { wrapped, flaggedPatterns };
}

const PRIVATE_HOST_REGEX =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\.|0\.0\.0\.0|::1|\[::1\]|::ffff:|fc00:|fd[0-9a-f]{2}:|fe80:)/i;
const BLOCKED_HOST_SUFFIXES = ['.localhost', '.local', '.internal', '.home.arpa'];

export function isSafeExternalHttpUrl(raw: string): boolean {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 2048) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
    if (!host || host.length > 253) return false;
    if (PRIVATE_HOST_REGEX.test(host)) return false;
    if (BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) return false;
    // Block raw decimal/hex/octal IPv4 forms and credentials-like hostnames
    if (/^0x[0-9a-f]+$/i.test(host) || /^\d+$/.test(host)) return false;
    if (host === 'metadata.google.internal' || host === 'metadata') return false;
    return true;
  } catch {
    return false;
  }
}

export function sanitizeHref(raw: string | undefined): string {
  if (!raw) return '#';
  return isSafeExternalHttpUrl(raw) ? raw : '#';
}
