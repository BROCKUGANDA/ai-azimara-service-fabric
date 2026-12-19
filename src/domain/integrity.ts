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
  const truncated = rawText.slice(0, maxChars);
  const flaggedPatterns: string[] = [];

  for (const pattern of INJECTION_PATTERNS) {
    const matches = truncated.match(pattern);
    if (matches && matches.length > 0) {
      flaggedPatterns.push(matches[0]);
    }
  }

  const safeLabel = label.replace(/[^\w.\-\s/]/g, '').slice(0, 120);
  const strippedDelimiters = truncated.replace(/<\/?untrusted_data[^>]*>/gi, '[delimiter_removed]');
  const wrapped = `<untrusted_data source="${safeLabel}">\n${strippedDelimiters}\n</untrusted_data>`;

  return { wrapped, flaggedPatterns };
}

const PRIVATE_HOST_REGEX =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.0\.0\.0|::1|\[::1\]|fc00:|fe80:)/i;

export function isSafeExternalHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (PRIVATE_HOST_REGEX.test(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function sanitizeHref(raw: string | undefined): string {
  if (!raw) return '#';
  return isSafeExternalHttpUrl(raw) ? raw : '#';
}
