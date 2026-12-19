import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileUp,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { EpistemicIndicator } from './EpistemicBadge';
import { ROLE_LABELS, hasPermission, type Permission } from '../domain/governance';
import { uploadAndHashEvidence } from '../lib/apiClient';
import type { EvidenceRecord, UserRole } from '../domain/types';

// ============================================================================
// APPROVAL CENTER
// ============================================================================
export const ApprovalCenterView: React.FC = () => {
  const { state, executionMode, busyAction, decideApproval, executeApprovedTool, openCase } = useWorkspace();
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'decided'>('all');
  const [reasons, setReasons] = useState<Record<string, string>>({});

  if (!state) return null;

  const list = state.approvals.filter((a) => {
    if (filter === 'pending') return a.status === 'pending';
    if (filter === 'approved') return a.status === 'approved';
    if (filter === 'decided') return a.status !== 'pending';
    return true;
  });

  const pendingCount = state.approvals.filter((a) => a.status === 'pending').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[var(--loom-text)]">Approval Center</h1>
          <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
            {pendingCount} pending gate(s) · Every approval locks to a SHA-256 material-input hash and expiration timestamp.
          </p>
        </div>
        <div className="inline-flex p-0.5 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-md">
          {(['all', 'pending', 'approved', 'decided'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded capitalize ${
                filter === f ? 'bg-[var(--loom-elevated)] text-[var(--loom-text)]' : 'text-[var(--loom-text-muted)]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg divide-y divide-[var(--loom-border)]">
        {list.length === 0 ? (
          <p className="p-8 text-center text-xs text-[var(--loom-text-muted)]">No approvals match this filter.</p>
        ) : (
          list.map((ap) => {
            const linkedCase = state.cases.find((c) => c.id === ap.caseId);
            const isExecBusy = busyAction === `exec:${ap.id}`;
            return (
              <div key={ap.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--loom-text-muted)]">
                      {linkedCase && (
                        <button
                          type="button"
                          onClick={() => openCase(linkedCase.id, 'provider')}
                          className="text-[var(--loom-accent)] hover:underline"
                        >
                          {linkedCase.caseNumber}
                        </button>
                      )}
                      <span>·</span>
                      <span>{ap.category.replace(/_/g, ' ')}</span>
                      <span>·</span>
                      <span>{ap.targetToolSlug || ap.targetToolkit || 'action'}</span>
                      <span>·</span>
                      <span>Requested by {ap.requestedBy}</span>
                    </div>
                    <h2 className="text-base font-semibold text-[var(--loom-text)]">{ap.title}</h2>
                    <p className="text-xs text-[var(--loom-text-secondary)]">{ap.proposedChange}</p>
                    <p className="text-xs text-[var(--loom-text-muted)]">Impact: {ap.impactDescription}</p>
                  </div>
                  <div className="text-right space-y-1 shrink-0">
                    <div
                      className={`font-mono text-xs font-medium capitalize ${
                        ap.status === 'approved'
                          ? 'text-[var(--loom-accent)]'
                          : ap.status === 'pending'
                            ? 'text-[var(--loom-warn)]'
                            : 'text-[var(--loom-danger)]'
                      }`}
                    >
                      {ap.status.replace('_', ' ')}
                    </div>
                    <div className="font-mono text-[10px] text-[var(--loom-text-muted)] tabular-nums">
                      Expires {ap.expiresAt.slice(0, 10)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-mono text-[var(--loom-text-muted)] pt-2 border-t border-[var(--loom-border)]">
                  <span>SHA-256 {ap.inputHash.slice(0, 24)}…</span>
                  <span>Authority: {ap.requiredAuthority.map((r) => ROLE_LABELS[r]).join(', ')}</span>
                  <span>Evidence refs: {ap.supportingEvidenceRefs.length}</span>
                </div>

                {ap.status === 'pending' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      aria-label={`Approval decision reason for ${ap.title}`}
                      value={reasons[ap.id] ?? ''}
                      onChange={(e) => setReasons((prev) => ({ ...prev, [ap.id]: e.target.value }))}
                      placeholder="Decision rationale (required for reject or changes requested)…"
                      className="flex-1 min-w-[240px] bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs text-[var(--loom-text)]"
                    />
                    <button
                      type="button"
                      onClick={() => void decideApproval(ap.id, 'approved', reasons[ap.id] ?? '')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded bg-[#51E0BE] text-[#071411] hover:bg-[#6ae8ca] whitespace-nowrap"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void decideApproval(ap.id, 'changes_requested', reasons[ap.id] ?? '')}
                      className="px-3 py-1.5 text-xs font-medium rounded border border-[var(--loom-border)] text-[var(--loom-warn)] whitespace-nowrap"
                    >
                      Request Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => void decideApproval(ap.id, 'rejected', reasons[ap.id] ?? '')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-[#F07870]/50 text-[var(--loom-danger)] whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                )}

                {ap.status === 'approved' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-[var(--loom-accent)]">
                      Approved by {ap.decidedBy} — {ap.decisionReason}
                    </span>
                    <button
                      type="button"
                      disabled={isExecBusy}
                      onClick={() => void executeApprovedTool(ap.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded bg-[#83AFFF] text-[#091220] hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {isExecBusy ? 'Executing...' : `Execute via Composio (${executionMode === 'live' ? 'Live' : 'Simulated'})`}
                    </button>
                  </div>
                )}

                {ap.status !== 'pending' && ap.status !== 'approved' && ap.decidedBy && (
                  <div className="text-xs text-[var(--loom-text-muted)]">
                    Decided by {ap.decidedBy}: {ap.decisionReason}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

// ============================================================================
// EVIDENCE VAULT (5-LAYER EXTRACTION DIFF)
// ============================================================================
export const EvidenceVaultView: React.FC = () => {
  const { state, activeRole, actorName, attachEvidence, verifyEvidenceItem, pushToast } = useWorkspace();
  const [selectedId, setSelectedId] = useState<string | null>(state?.evidence[0]?.id ?? null);
  const [clientFilter, setClientFilter] = useState<string>('all');
  const [uploadCaseId, setUploadCaseId] = useState<string>(state?.cases[0]?.id ?? 'case-nordgrid');
  const [uploadCat, setUploadCat] = useState<EvidenceRecord['category']>('iso_certificate');
  const [verifyNote, setVerifyNote] = useState('');

  if (!state) return null;

  const docs = state.evidence.filter((e) => clientFilter === 'all' || e.clientOrgId === clientFilter);
  const selected = docs.find((d) => d.id === selectedId) ?? docs[0] ?? null;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(docs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'azimara-evidence-manifest.json';
    a.click();
    URL.revokeObjectURL(url);
    pushToast('info', 'Evidence manifest exported');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[var(--loom-text)]">Evidence Vault</h1>
          <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
            {docs.length} SHA-256 indexed artifact(s) · 5-layer epistemic separation from raw upload to approved conclusion.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter evidence by client"
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="bg-[var(--loom-foundation)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs"
          >
            <option value="all">All clients</option>
            {state.clients.map((cl) => <option key={cl.id} value={cl.id}>{cl.name}</option>)}
          </select>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-[var(--loom-border)] hover:bg-[var(--loom-surface)]"
          >
            <Download className="w-3.5 h-3.5" />
            Export Manifest
          </button>
        </div>
      </div>

      {/* Upload bar */}
      <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg px-4 py-3 flex flex-wrap items-center gap-3">
        <span className="text-xs text-[var(--loom-text-muted)]">Ingest artifact:</span>
        <select
          aria-label="Target case for upload"
          value={uploadCaseId}
          onChange={(e) => setUploadCaseId(e.target.value)}
          className="bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2 py-1 text-xs"
        >
          {state.cases.map((c) => <option key={c.id} value={c.id}>{c.caseNumber} · {c.title.slice(0, 32)}</option>)}
        </select>
        <select
          aria-label="Category for upload"
          value={uploadCat}
          onChange={(e) => setUploadCat(e.target.value as EvidenceRecord['category'])}
          className="bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2 py-1 text-xs"
        >
          <option value="iso_certificate">ISO certificate</option>
          <option value="soc2_report">SOC 2 report</option>
          <option value="dpa">DPA</option>
          <option value="security_questionnaire">Security questionnaire</option>
          <option value="supplier_profile">Supplier profile</option>
          <option value="technical_doc">Technical doc</option>
        </select>
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#51E0BE] text-[#071411] cursor-pointer">
          <FileUp className="w-3.5 h-3.5" />
          Upload & Hash
          <input
            type="file"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const hashed = await uploadAndHashEvidence(file);
                const created = await attachEvidence(uploadCaseId, hashed, uploadCat);
                if (created) setSelectedId(created.id);
              } catch (err) {
                pushToast('error', 'Upload failed', err instanceof Error ? err.message : 'Error');
              }
              e.target.value = '';
            }}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg divide-y divide-[var(--loom-border)] overflow-hidden">
          {docs.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setSelectedId(d.id)}
              className={`w-full text-left p-4 transition-colors space-y-1 ${
                selected?.id === d.id ? 'bg-[var(--loom-elevated)]' : 'hover:bg-[var(--loom-surface)]'
              }`}
            >
              <div className="text-xs font-semibold text-[var(--loom-text)] truncate">{d.fileName}</div>
              <div className="font-mono text-[10px] text-[var(--loom-text-muted)]">
                {d.sha256.slice(0, 18)}… · v{d.version}
              </div>
              <EpistemicIndicator state={d.epistemicState} compact />
            </button>
          ))}
        </div>

        <div className="xl:col-span-8 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
          {selected ? (
            <div className="divide-y divide-[var(--loom-border)]">
              <div className="p-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">{selected.fileName}</h2>
                  <p className="font-mono text-[11px] text-[var(--loom-text-muted)] mt-1 break-all">
                    SHA-256: {selected.sha256}
                  </p>
                  <p className="text-xs text-[var(--loom-text-muted)] mt-1">
                    Uploaded by {selected.uploadedBy} · Classification: {selected.classification} · Retention until {selected.retentionUntil}
                  </p>
                </div>
                <EpistemicIndicator state={selected.epistemicState} />
              </div>

              {[
                { step: 'Layer 1', title: 'Original Source Snippet', tone: 'text-[var(--loom-text-muted)]', body: selected.originalSnippet },
                { step: 'Layer 2', title: 'Extracted Text (Unverified)', tone: 'text-[var(--loom-info)]', body: selected.extractedText || 'Binary artifact — no plain text extracted.' },
                { step: 'Layer 3', title: 'AI Interpretation (Nemotron VL)', tone: 'text-[var(--loom-warn)]', body: selected.aiInterpretation },
                { step: 'Layer 4', title: 'Human-Verified Finding', tone: 'text-[var(--loom-accent)]', body: selected.humanVerifiedFinding || 'Not yet verified by a human specialist.' },
                { step: 'Layer 5', title: 'Final Approved Conclusion', tone: 'text-[var(--loom-accent)]', body: selected.finalApprovedConclusion || 'Pending case approval and deliverable release.' },
              ].map((layer) => (
                <div key={layer.step} className="p-5 space-y-1">
                  <div className={`font-mono text-[11px] ${layer.tone}`}>
                    {layer.step} · {layer.title}
                  </div>
                  <p className="text-xs text-[var(--loom-text-secondary)] leading-relaxed whitespace-pre-wrap">
                    {layer.body}
                  </p>
                </div>
              ))}

              {hasPermission(activeRole, 'evidence.verify') && (
                <div className="p-5 flex flex-wrap items-center gap-2 bg-[var(--loom-bg)]/50">
                  <input
                    type="text"
                    aria-label="Human verification finding note"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Record verified finding against original source…"
                    className="flex-1 min-w-[220px] bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await verifyEvidenceItem(selected.id, verifyNote || `Verified by ${actorName}.`);
                      setVerifyNote('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded bg-[#51E0BE] text-[#071411]"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verify Evidence
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="p-10 text-center text-xs text-[var(--loom-text-muted)]">Select an artifact to inspect.</div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// AUDIT & SECURITY
// ============================================================================
const KEY_PERMISSIONS: Permission[] = [
  'cases.read_all',
  'cases.transition',
  'agents.run',
  'workflows.publish',
  'approvals.decide_provider',
  'evidence.verify',
  'integrations.manage',
  'economics.read',
  'audit.read',
  'deliverables.accept',
];

export const AuditAndSecurityView: React.FC = () => {
  const { state, verifyAuditLedger } = useWorkspace();
  const [chainResult, setChainResult] = useState<{ valid: boolean; checkedCount: number; reason?: string } | null>(null);

  const ordered = useMemo(
    () => [...(state?.auditEvents ?? [])].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [state?.auditEvents],
  );

  if (!state) return null;

  const roles = Object.keys(ROLE_LABELS) as UserRole[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[var(--loom-text)]">Security & Audit Ledger</h1>
          <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
            Append-only SHA-256 hash-chained log ({ordered.length} events) · 8-role RBAC permission matrix.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            const res = await verifyAuditLedger();
            setChainResult(res);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#51E0BE] text-[#071411] hover:bg-[#6ae8ca] whitespace-nowrap"
        >
          <ShieldCheck className="w-4 h-4" />
          Verify SHA-256 Hash Chain
        </button>
      </div>

      {chainResult && (
        <div
          role="status"
          className={`flex items-center gap-2.5 px-4 py-3 rounded-md border text-xs ${
            chainResult.valid
              ? 'border-[#51E0BE]/50 bg-[#51E0BE]/10 text-[var(--loom-accent)]'
              : 'border-[#F07870]/50 bg-[#F07870]/10 text-[var(--loom-danger)]'
          }`}
        >
          {chainResult.valid ? <ShieldCheck className="w-4 h-4 shrink-0" /> : <ShieldAlert className="w-4 h-4 shrink-0" />}
          <span>
            {chainResult.valid
              ? `Integrity verified: all ${chainResult.checkedCount} SHA-256 audit chain links match cleanly.`
              : `Chain break detected: ${chainResult.reason}`}
          </span>
        </div>
      )}

      <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--loom-border)] text-[var(--loom-text-muted)] font-mono">
                <th className="py-2.5 px-4 font-medium">Timestamp</th>
                <th className="py-2.5 px-4 font-medium">Actor</th>
                <th className="py-2.5 px-4 font-medium">Action</th>
                <th className="py-2.5 px-4 font-medium">Summary</th>
                <th className="py-2.5 px-4 font-medium text-right">Entry Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--loom-border)]">
              {ordered.map((ev) => (
                <tr key={ev.id} className="hover:bg-[var(--loom-surface)]">
                  <td className="py-2.5 px-4 font-mono text-[11px] tabular-nums text-[var(--loom-text-muted)] whitespace-nowrap">
                    {ev.timestamp.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap text-[var(--loom-text)]">{ev.actorName}</td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-[var(--loom-info)] whitespace-nowrap">{ev.action}</td>
                  <td className="py-2.5 px-4 text-[var(--loom-text-secondary)]">{ev.summary}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-[10px] text-[var(--loom-text-muted)] whitespace-nowrap">
                    {ev.entryHash.slice(0, 12)}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* RBAC Matrix */}
      <section className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--loom-border)] flex items-center gap-2">
          <Lock className="w-4 h-4 text-[var(--loom-accent)]" />
          <h2 className="text-sm font-semibold">RBAC Permission Matrix (8 Roles)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-[var(--loom-border)] text-[var(--loom-text-muted)] font-mono">
                <th className="py-2.5 px-4 font-medium">Permission</th>
                {roles.map((r) => (
                  <th key={r} className="py-2.5 px-3 font-medium text-center whitespace-nowrap">
                    {ROLE_LABELS[r].split(' ')[0]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--loom-border)]">
              {KEY_PERMISSIONS.map((perm) => (
                <tr key={perm}>
                  <td className="py-2 px-4 font-mono text-[var(--loom-text-secondary)]">{perm}</td>
                  {roles.map((r) => (
                    <td key={r} className="py-2 px-3 text-center">
                      {hasPermission(r, perm) ? (
                        <span className="text-[var(--loom-accent)] font-mono" aria-label="Allowed">✓</span>
                      ) : (
                        <span className="text-[var(--loom-text-muted)]/40 font-mono" aria-label="Denied">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
