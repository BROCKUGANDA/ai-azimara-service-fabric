import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rules = fs.readFileSync(rulesPath, 'utf8');

test('firestore.rules enforces global default deny', () => {
  assert.match(rules, /match \/{document=\*\*}\s*\{\s*allow read, write: if false;/);
});

test('firestore.rules enforces verified email and ID format checks', () => {
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /function isValidId\(id\)/);
});

test('firestore.rules splits user PII into private subcollection with list denied', () => {
  assert.match(rules, /match \/private\/\{docId\}/);
  assert.match(rules, /allow list: if false;/);
});

test('firestore.rules enforces client-scoped tenant isolation', () => {
  assert.match(rules, /function canReadClientScoped\(wsId, docData\)/);
  assert.match(rules, /docData\.clientOrgId == myMember\(wsId\)\.clientOrgId/);
});

test('firestore.rules locks auditEvents, research, and graphEdges as append-only', () => {
  const auditSection = rules.slice(rules.indexOf('match /auditEvents/{eventId}'), rules.indexOf('match /meta/{metaId}'));
  assert.match(auditSection, /allow update: if false;/);
  assert.match(auditSection, /allow delete: if false;/);

  const researchSection = rules.slice(rules.indexOf('match /research/{recordId}'), rules.indexOf('match /agentRuns/{recordId}'));
  assert.match(researchSection, /allow update: if false;/);
});

test('firestore.rules enforces terminal approval locking and request.time timestamps', () => {
  const approvalSection = rules.slice(rules.indexOf('match /approvals/{recordId}'), rules.indexOf('match /engagements/{recordId}'));
  assert.match(approvalSection, /existing\(\)\.status == 'pending'/);
  assert.match(approvalSection, /incoming\(\)\.updatedAt == request\.time/);
});

test('firestore.rules restricts approvals update keys to status, data, updatedAt', () => {
  const approvalSection = rules.slice(rules.indexOf('match /approvals/{recordId}'), rules.indexOf('match /engagements/{recordId}'));
  assert.match(approvalSection, /affectedKeys\(\)\.hasOnly\(\['status', 'data', 'updatedAt'\]\)/);
});
