import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  FileUp,
  Menu,
  Plus,
  Printer,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useWorkspace, type PortalRoute } from '../context/WorkspaceContext';
import { SignalLoomLogo } from './SignalLoomLogo';
import { CaseStatusIndicator, EpistemicIndicator } from './EpistemicBadge';
import { CASE_STATUS_LABELS, CASE_STATUS_ORDER } from '../domain/caseStateMachine';
import { formatCurrency } from '../domain/graphAndPricing';
import { isProviderRole, hasPermission } from '../domain/governance';
import { uploadAndHashEvidence, type UploadedEvidenceHash } from '../lib/apiClient';
import type { CasePriority, DeliverableReport } from '../domain/types';

const PORTAL_NAV: Array<{ id: PortalRoute; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'services', label: 'Available Services' },
  { id: 'requests', label: 'My Requests' },
  { id: 'engagements', label: 'Active Engagements' },
  { id: 'documents', label: 'Evidence & Documents' },
  { id: 'approvals', label: 'Approvals' },
  { id: 'deliverables', label: 'Deliverables' },
  { id: 'reports', label: 'Reports' },
  { id: 'team', label: 'Team' },
  { id: 'settings', label: 'Settings' },
];

export const CustomerPortal: React.FC = () => {
  const {
    state,
    activeRole,
    activeClientOrgId,
    isDemoSession,
    portalRoute,
    setPortalRoute,
    setSurface,
    enterDemoWorkspace,
    selectedCaseId,
    setSelectedCaseId,
    submitServiceRequest,
    addCaseMessage,
    attachEvidence,
    decideApproval,
    respondToDeliverable,
    pushToast,
  } = useWorkspace();

  const [mobileMenu, setMobileMenu] = useState(false);
  const [showSubmit, setShowSubmit] = useState(false);
  const [selectedDeliverableId, setSelectedDeliverableId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [replyBody, setReplyBody] = useState('');

  // New request form
  const [reqServiceId, setReqServiceId] = useState('svc-vendor-onboarding');
  const [reqTitle, setReqTitle] = useState('');
  const [reqSubject, setReqSubject] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqOutcome, setReqOutcome] = useState('');
  const [reqPriority, setReqPriority] = useState<CasePriority>('medium');
  const [reqFile, setReqFile] = useState<UploadedEvidenceHash | null>(null);
  const [reqError, setReqError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [respondingDeliverable, setRespondingDeliverable] = useState(false);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);

  useEffect(() => {
    if (!showSubmit) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submittingRequest && !uploading) setShowSubmit(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSubmit, submittingRequest, uploading]);

  const scoped = useMemo(() => {
    if (!state) return null;
    const exact = state.clients.find((c) => c.id === activeClientOrgId);
    const client = exact ?? (isDemoSession || isProviderRole(activeRole) ? state.clients[0] : undefined);
    if (!client) return null;
    const cid = client.id;
    return {
      client,
      cases: state.cases.filter((c) => c.clientOrgId === cid),
      engagements: state.engagements.filter((e) => e.clientOrgId === cid),
      evidence: state.evidence.filter((e) => e.clientOrgId === cid),
      approvals: state.approvals.filter((a) => a.clientOrgId === cid),
      deliverables: state.deliverables.filter((d) => d.clientOrgId === cid),
      services: state.services.filter((s) => s.published),
    };
  }, [state, activeClientOrgId, isDemoSession, activeRole]);

  if (!state) return null;
  if (!scoped) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-[#0C1821]">
        <div className="max-w-md bg-white border border-[#D4DFE2] rounded-lg p-6 text-sm">
          No client organization is linked to this account yet. Contact your service provider administrator to be added to a client workspace.
        </div>
      </div>
    );
  }
  const { client } = scoped;
  const effectiveReqServiceId = scoped.services.some((s) => s.id === reqServiceId)
    ? reqServiceId
    : (scoped.services[0]?.id ?? '');
  const activeCase = selectedCaseId ? scoped.cases.find((c) => c.id === selectedCaseId) ?? null : null;
  const selectedDeliv =
    scoped.deliverables.find((d) => d.id === selectedDeliverableId) ?? scoped.deliverables[0] ?? null;
  const canRespondDeliverable = hasPermission(activeRole, 'deliverables.accept');

  const canReturnToProvider = isProviderRole(activeRole) || isDemoSession;

  const downloadMarkdown = (rep: DeliverableReport) => {
    const md = [
      `# ${rep.title}`,
      `Version: ${rep.version} | Status: ${rep.status} | Generated: ${rep.generatedAt}`,
      `Integrity SHA-256: ${rep.integrityHash}`,
      '',
      '## Executive Summary',
      rep.executiveSummary,
      '',
      '## Work Performed',
      ...rep.workPerformed.map((w) => `- ${w}`),
      '',
      '## Verified Findings',
      ...(rep.verifiedFindings.length ? rep.verifiedFindings.map((f) => `- ${f}`) : ['- None recorded yet.']),
      '',
      '## Risk Observations',
      ...(rep.riskObservations.length ? rep.riskObservations.map((r) => `- ${r}`) : ['- No open risk observations.']),
      '',
      '## Recommended Next Actions',
      ...rep.recommendedNextActions.map((a) => `- ${a}`),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${rep.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    pushToast('info', 'Dossier downloaded as Markdown');
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRequest || uploading) return;
    if (reqTitle.trim().length < 4) {
      setReqError('Please enter a request title (at least 4 characters).');
      return;
    }
    if (reqDesc.trim().length < 10) {
      setReqError('Please describe your request scope (at least 10 characters).');
      return;
    }
    if (!effectiveReqServiceId) {
      setReqError('Select a published service offering.');
      return;
    }
    setReqError('');
    setSubmittingRequest(true);
    try {
      const created = await submitServiceRequest({
        clientOrgId: client.id,
        serviceId: effectiveReqServiceId,
        title: reqTitle,
        subjectEntity: reqSubject,
        description: reqDesc,
        requestedOutcome: reqOutcome || 'Deliver verified handover report.',
        priority: reqPriority,
        businessImpact: reqPriority === 'critical' || reqPriority === 'high' ? 'high' : 'medium',
        uploadedFile: reqFile,
        channel: 'customer_portal',
      });
      if (created) {
        setShowSubmit(false);
        setReqTitle('');
        setReqSubject('');
        setReqDesc('');
        setReqOutcome('');
        setReqFile(null);
        setPortalRoute('requests');
        setSelectedCaseId(created.id);
      } else {
        setReqError('Request could not be submitted. Check the form details or permissions and try again.');
      }
    } finally {
      setSubmittingRequest(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-[#0C1821] flex flex-col">
      {/* Calm Porcelain Portal Header */}
      <header className="sticky top-0 z-30 h-16 glass-header">
        <div className="max-w-7xl mx-auto h-full px-5 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenu((v) => !v)}
              aria-label="Toggle portal menu"
              className="lg:hidden p-1.5 text-[#4C616B]"
            >
              {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <SignalLoomLogo variant="primary" tone="light" size={24} />
            <span className="hidden sm:inline text-xs text-[#5B717C] border-l border-[#D4DFE2] pl-4 truncate">
              Client Portal · <strong className="text-[#0E1B24] font-semibold">{client.name}</strong>
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowSubmit(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#0E8A6E] text-white hover:bg-[#0b735b] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Submit New Request
            </button>
            {canReturnToProvider && (
              <button
                type="button"
                onClick={() => (isDemoSession ? enterDemoWorkspace('provider') : setSurface('provider'))}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#D4DFE2] text-[#0E1B24] hover:bg-[#F4F6F6] whitespace-nowrap"
              >
                Return to Provider Console
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-5 lg:px-8 py-6 grid grid-cols-1 lg:grid-cols-[210px_1fr] gap-8">
        {/* Portal Side Navigation */}
        <aside className={`${mobileMenu ? 'block' : 'hidden'} lg:block space-y-1`}>
          <nav aria-label="Customer portal navigation" className="space-y-0.5">
            {PORTAL_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPortalRoute(item.id);
                  if (item.id !== 'requests') setSelectedCaseId(null);
                  setMobileMenu(false);
                }}
                aria-current={portalRoute === item.id ? 'page' : undefined}
                className={`w-full text-left px-3 py-2 text-xs font-medium rounded-md transition-colors ${
                  portalRoute === item.id
                    ? 'bg-white text-[#0E8A6E] border border-[#D4DFE2] font-semibold'
                    : 'text-[#41555F] hover:bg-white/60'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
          {canReturnToProvider && (
            <button
              type="button"
              onClick={() => (isDemoSession ? enterDemoWorkspace('provider') : setSurface('provider'))}
              className="lg:hidden mt-4 w-full text-left px-3 py-2 text-xs font-medium text-[#0E8A6E] border border-[#D4DFE2] rounded-md bg-white"
            >
              Return to Provider Console
            </button>
          )}
        </aside>

        {/* Portal Main */}
        <main className="min-w-0 space-y-6">
          {portalRoute === 'overview' && (
            <>
              <div>
                <p className="font-mono text-[11px] text-[#0E8A6E]">Organization-scoped workspace · Internal provider notes hidden</p>
                <h1 className="text-2xl font-semibold text-[#0E1B24] mt-1">{client.name}</h1>
                <p className="text-sm text-[#4C616B] mt-0.5">{client.industry} · {client.region} · Renewal {client.renewalDate}</p>
              </div>
              <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#D4DFE2] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#D4DFE2]">
                {[
                  { label: 'Active requests', value: scoped.cases.filter((c) => c.status !== 'CLOSED').length },
                  { label: 'Active engagements', value: scoped.engagements.length },
                  { label: 'Deliverables ready', value: scoped.deliverables.length },
                  { label: 'Shared documents', value: scoped.evidence.length },
                ].map((k) => (
                  <div key={k.label} className="p-5">
                    <div className="text-xs text-[#5B717C]">{k.label}</div>
                    <div className="font-display text-2xl font-semibold tabular-nums mt-1">{k.value}</div>
                  </div>
                ))}
              </section>
              <section className="bg-white border border-[#D4DFE2] rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#D4DFE2] flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Recent Requests</h2>
                  <button type="button" onClick={() => setPortalRoute('requests')} className="text-xs text-[#0E8A6E] hover:underline">
                    View all
                  </button>
                </div>
                <div className="divide-y divide-[#D4DFE2]">
                  {scoped.cases.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCaseId(c.id);
                        setPortalRoute('requests');
                      }}
                      className="w-full text-left px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F4F6F6]"
                    >
                      <div>
                        <div className="font-mono text-[11px] text-[#0E8A6E]">{c.caseNumber}</div>
                        <div className="text-sm font-medium">{c.title}</div>
                      </div>
                      <CaseStatusIndicator status={c.status} tone="light" />
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {portalRoute === 'services' && (
            <div className="space-y-4">
              <h1 className="text-xl font-semibold">Available Services</h1>
              <div className="bg-white border border-[#D4DFE2] rounded-lg divide-y divide-[#D4DFE2]">
                {scoped.services.map((s) => (
                  <div key={s.id} className="p-5 flex flex-wrap items-start justify-between gap-4">
                    <div className="max-w-2xl">
                      <div className="font-mono text-[11px] text-[#0E8A6E]">{s.category}</div>
                      <h2 className="text-base font-semibold mt-0.5">{s.name}</h2>
                      <p className="text-xs text-[#4C616B] mt-1 leading-relaxed">{s.description}</p>
                    </div>
                    <div className="text-right space-y-2">
                      <div className="font-mono text-sm font-semibold tabular-nums">{formatCurrency(s.unitPrice, s.currency)}</div>
                      <button
                        type="button"
                        onClick={() => {
                          setReqServiceId(s.id);
                          setShowSubmit(true);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-[#0E8A6E] text-white"
                      >
                        Request service
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {portalRoute === 'requests' && activeCase && (
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => setSelectedCaseId(null)}
                className="inline-flex items-center gap-1.5 text-xs text-[#4C616B] hover:text-[#0E1B24]"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to my requests
              </button>
              <div className="bg-white border border-[#D4DFE2] rounded-lg p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CaseStatusIndicator status={activeCase.status} tone="light" />
                  <span className="font-mono text-xs text-[#5B717C]">{activeCase.caseNumber} · Due {activeCase.dueAt.slice(0, 10)}</span>
                </div>
                <h1 className="text-xl font-semibold">{activeCase.title}</h1>
                <p className="text-xs text-[#41555F] leading-relaxed">{activeCase.description}</p>
                <div className="overflow-x-auto pt-2">
                  <ol className="flex items-center min-w-[680px] gap-1">
                    {CASE_STATUS_ORDER.map((st, idx) => {
                      const curr = Math.max(0, CASE_STATUS_ORDER.indexOf(activeCase.status));
                      const done = idx < curr || activeCase.status === 'CLOSED';
                      const isCurr = st === activeCase.status;
                      return (
                        <li key={st} className="flex-1 min-w-0">
                          <div className={`h-1 rounded-sm mb-1 ${isCurr ? 'bg-[#0E8A6E]' : done ? 'bg-[#0E8A6E]/40' : 'bg-[#D4DFE2]'}`} />
                          <span className="block text-[10px] font-mono truncate text-[#5B717C]">{CASE_STATUS_LABELS[st]}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>

              {/* Customer-only messages */}
              <div className="bg-white border border-[#D4DFE2] rounded-lg overflow-hidden">
                <div className="px-5 py-3 border-b border-[#D4DFE2] flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Messages with Delivery Team</h2>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#0E8A6E] cursor-pointer">
                    <FileUp className="w-3.5 h-3.5" />
                    {uploadingEvidence ? 'Hashing…' : 'Attach document'}
                    <input
                      type="file"
                      className="sr-only"
                      disabled={uploadingEvidence}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setUploadingEvidence(true);
                        try {
                          const hashed = await uploadAndHashEvidence(f);
                          await attachEvidence(activeCase.id, hashed, 'supplier_profile');
                        } catch (err) {
                          pushToast('error', 'Upload failed', err instanceof Error ? err.message : 'Error');
                        } finally {
                          setUploadingEvidence(false);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>
                <div className="divide-y divide-[#D4DFE2]">
                  {activeCase.messages
                    .filter((m) => m.visibility === 'customer')
                    .map((m) => (
                      <div key={m.id} className="px-5 py-3.5 space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="font-semibold">{m.authorName}</span>
                          <span className="font-mono text-[10px] text-[#5B717C]">{m.createdAt.replace('T', ' ').slice(0, 16)}</span>
                        </div>
                        <p className="text-[#41555F] leading-relaxed">{m.body}</p>
                      </div>
                    ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!replyBody.trim() || sendingReply) return;
                    setSendingReply(true);
                    try {
                      await addCaseMessage(activeCase.id, replyBody, 'customer');
                      setReplyBody('');
                    } finally {
                      setSendingReply(false);
                    }
                  }}
                  className="p-4 border-t border-[#D4DFE2] flex gap-2"
                >
                  <input
                    type="text"
                    aria-label="Reply to delivery team"
                    maxLength={4000}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Write a message to your delivery specialist…"
                    className="flex-1 bg-[#F4F6F6] border border-[#D4DFE2] rounded px-3 py-1.5 text-xs"
                  />
                  <button type="submit" disabled={sendingReply || !replyBody.trim()} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded bg-[#0E8A6E] text-white disabled:opacity-60">
                    <Send className="w-3.5 h-3.5" />
                    {sendingReply ? 'Sending…' : 'Send'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {portalRoute === 'requests' && !activeCase && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-semibold">My Requests ({scoped.cases.length})</h1>
              </div>
              <div className="bg-white border border-[#D4DFE2] rounded-lg divide-y divide-[#D4DFE2]">
                {scoped.cases.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCaseId(c.id)}
                    className="w-full text-left px-5 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F4F6F6]"
                  >
                    <div>
                      <div className="font-mono text-[11px] text-[#0E8A6E]">{c.caseNumber}</div>
                      <div className="text-sm font-semibold">{c.title}</div>
                      <div className="text-xs text-[#5B717C]">{c.category} · Due {c.dueAt.slice(0, 10)}</div>
                    </div>
                    <CaseStatusIndicator status={c.status} tone="light" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {(portalRoute === 'deliverables' || portalRoute === 'reports') && (
            <div className="space-y-5">
              <h1 className="text-xl font-semibold">{portalRoute === 'reports' ? 'Reports' : 'Deliverables'}</h1>
              {scoped.deliverables.length === 0 ? (
                <div className="bg-white border border-[#D4DFE2] rounded-lg p-10 text-center text-xs text-[#5B717C]">
                  No deliverables published yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  <div className="xl:col-span-4 bg-white border border-[#D4DFE2] rounded-lg divide-y divide-[#D4DFE2] overflow-hidden">
                    {scoped.deliverables.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setSelectedDeliverableId(d.id);
                          setFeedback('');
                        }}
                        className={`w-full text-left p-4 space-y-1 ${selectedDeliv?.id === d.id ? 'bg-[#E9EFEF]' : 'hover:bg-[#F4F6F6]'}`}
                      >
                        <div className="text-xs font-semibold">{d.title}</div>
                        <div className="font-mono text-[10px] text-[#5B717C]">v{d.version} · {d.status.replace(/_/g, ' ')}</div>
                      </button>
                    ))}
                  </div>
                  <div className="xl:col-span-8 bg-white border border-[#D4DFE2] rounded-lg p-6 space-y-5">
                    {selectedDeliv && (
                      <>
                        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#D4DFE2]">
                          <div>
                            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#0E8A6E]">
                              <FileCheck2 className="w-4 h-4" />
                              v{selectedDeliv.version} · {selectedDeliv.status.replace(/_/g, ' ')}
                            </div>
                            <h2 className="text-lg font-semibold mt-1">{selectedDeliv.title}</h2>
                            <p className="font-mono text-[10px] text-[#5B717C] mt-1 break-all">
                              Integrity SHA-256: {selectedDeliv.integrityHash}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => downloadMarkdown(selectedDeliv)} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded border border-[#D4DFE2] hover:bg-[#F4F6F6]">
                              <Download className="w-3.5 h-3.5" />
                              Download .md
                            </button>
                            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded border border-[#D4DFE2] hover:bg-[#F4F6F6]">
                              <Printer className="w-3.5 h-3.5" />
                              Print
                            </button>
                          </div>
                        </div>

                        <div className="space-y-4 text-xs leading-relaxed text-[#41555F]">
                          <div>
                            <h3 className="font-semibold text-[#0E1B24] mb-1">Executive Summary</h3>
                            <p>{selectedDeliv.executiveSummary}</p>
                          </div>
                          <div>
                            <h3 className="font-semibold text-[#0E1B24] mb-1">Work Performed</h3>
                            <ul className="space-y-1">{selectedDeliv.workPerformed.map((w, i) => <li key={i}>· {w}</li>)}</ul>
                          </div>
                          <div>
                            <h3 className="font-semibold text-[#0E1B24] mb-1">Verified Findings</h3>
                            {selectedDeliv.verifiedFindings.length === 0 ? (
                              <p className="text-[#5B717C]">No human-verified notes recorded on individual attachments yet.</p>
                            ) : (
                              <ul className="space-y-1">{selectedDeliv.verifiedFindings.map((f, i) => <li key={i}>· {f}</li>)}</ul>
                            )}
                          </div>
                          {selectedDeliv.riskObservations.length > 0 && (
                            <div>
                              <h3 className="font-semibold text-[#0E1B24] mb-1">Risk Observations</h3>
                              <ul className="space-y-1 text-[#A86407]">{selectedDeliv.riskObservations.map((r, i) => <li key={i}>· {r}</li>)}</ul>
                            </div>
                          )}
                        </div>

                        {selectedDeliv.status === 'awaiting_acceptance' && canRespondDeliverable ? (
                          <div className="pt-4 border-t border-[#D4DFE2] space-y-2.5">
                            <input
                              type="text"
                              aria-label="Acceptance or clarification feedback"
                              maxLength={2000}
                              value={feedback}
                              onChange={(e) => setFeedback(e.target.value)}
                              placeholder="Optional acceptance note or clarification request…"
                              className="w-full bg-[#F4F6F6] border border-[#D4DFE2] rounded px-3 py-2 text-xs"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={respondingDeliverable}
                                onClick={async () => {
                                  if (respondingDeliverable) return;
                                  setRespondingDeliverable(true);
                                  try {
                                    await respondToDeliverable(selectedDeliv.id, 'accepted', feedback);
                                    setFeedback('');
                                  } finally {
                                    setRespondingDeliverable(false);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded bg-[#0E8A6E] text-white disabled:opacity-60"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                {respondingDeliverable ? 'Recording…' : 'Accept Delivery'}
                              </button>
                              <button
                                type="button"
                                disabled={respondingDeliverable}
                                onClick={async () => {
                                  if (respondingDeliverable) return;
                                  setRespondingDeliverable(true);
                                  try {
                                    await respondToDeliverable(selectedDeliv.id, 'changes_requested', feedback);
                                    setFeedback('');
                                  } finally {
                                    setRespondingDeliverable(false);
                                  }
                                }}
                                className="px-3.5 py-2 text-xs font-medium rounded border border-[#D4DFE2] text-[#A86407] disabled:opacity-60"
                              >
                                Request Clarification
                              </button>
                            </div>
                          </div>
                        ) : selectedDeliv.status === 'accepted' ? (
                          <div className="pt-4 border-t border-[#D4DFE2] flex items-center gap-2 text-xs text-[#0E8A6E]">
                            <ShieldCheck className="w-4 h-4" />
                            <span>Accepted by {selectedDeliv.acceptedBy} — {selectedDeliv.customerFeedback}</span>
                          </div>
                        ) : selectedDeliv.status === 'changes_requested' ? (
                          <div className="pt-4 border-t border-[#D4DFE2] flex items-center gap-2 text-xs text-[#A86407]">
                            <ShieldAlert className="w-4 h-4" />
                            <span>Clarification requested by {selectedDeliv.acceptedBy} — {selectedDeliv.customerFeedback}</span>
                          </div>
                        ) : (
                          <div className="pt-4 border-t border-[#D4DFE2] text-xs text-[#5B717C]">
                            This deliverable is not currently awaiting customer acceptance.
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {portalRoute === 'engagements' && (
            <div className="space-y-4">
              <h1 className="text-xl font-semibold">Active Engagements</h1>
              <div className="bg-white border border-[#D4DFE2] rounded-lg divide-y divide-[#D4DFE2]">
                {scoped.engagements.map((e) => (
                  <div key={e.id} className="p-5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-mono text-[#0E8A6E]">{e.contractRef}</div>
                      <div className="text-sm font-semibold">{e.title}</div>
                      <div className="text-[#5B717C]">{e.startDate} to {e.endDate}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-sm font-semibold">{formatCurrency(e.monthlyValue, e.currency)} / mo</div>
                      <div className="text-[#0E8A6E]">{e.slaAttainmentPercent}% SLA</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {portalRoute === 'documents' && (
            <div className="space-y-4">
              <h1 className="text-xl font-semibold">Evidence & Documents ({scoped.evidence.length})</h1>
              <div className="bg-white border border-[#D4DFE2] rounded-lg divide-y divide-[#D4DFE2]">
                {scoped.evidence.map((ev) => (
                  <div key={ev.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-start gap-2.5">
                      <FileText className="w-4 h-4 text-[#0E8A6E] mt-0.5" />
                      <div>
                        <div className="font-semibold">{ev.fileName}</div>
                        <div className="font-mono text-[10px] text-[#5B717C]">SHA-256 {ev.sha256.slice(0, 20)}…</div>
                      </div>
                    </div>
                    <EpistemicIndicator state={ev.epistemicState} tone="light" compact />
                  </div>
                ))}
              </div>
            </div>
          )}

          {portalRoute === 'approvals' && (
            <div className="space-y-4">
              <h1 className="text-xl font-semibold">Approvals</h1>
              <div className="bg-white border border-[#D4DFE2] rounded-lg divide-y divide-[#D4DFE2]">
                {scoped.approvals.map((ap) => (
                  <div key={ap.id} className="p-5 flex flex-wrap items-start justify-between gap-4 text-xs">
                    <div>
                      <div className="font-mono text-[10px] text-[#5B717C]">{ap.category.replace(/_/g, ' ')} · Expires {ap.expiresAt.slice(0, 10)}</div>
                      <div className="text-sm font-semibold mt-0.5">{ap.title}</div>
                      <p className="text-[#4C616B] mt-1">{ap.proposedChange}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono capitalize text-[#0E8A6E]">{ap.status.replace('_', ' ')}</span>
                      {ap.status === 'pending' &&
                        ap.requiredAuthority.includes(activeRole) &&
                        hasPermission(activeRole, 'approvals.decide_client') &&
                        Date.parse(ap.expiresAt) > Date.now() && (
                        <button
                          type="button"
                          onClick={() => void decideApproval(ap.id, 'approved', 'Approved via customer portal.')}
                          className="px-3 py-1.5 rounded bg-[#0E8A6E] text-white font-semibold"
                        >
                          Approve
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {portalRoute === 'team' && (
            <div className="space-y-4">
              <h1 className="text-xl font-semibold">Organization Team</h1>
              <div className="bg-white border border-[#D4DFE2] rounded-lg divide-y divide-[#D4DFE2]">
                {(client.contacts ?? []).map((ct, i) => (
                  <div key={i} className="p-4 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold">{ct.name}</div>
                      <div className="text-[#5B717C]">{ct.role} · {ct.department}</div>
                    </div>
                    <span className="font-mono text-[#0E8A6E]">{ct.isPrimary ? 'Primary' : 'Member'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {portalRoute === 'settings' && (
            <div className="bg-white border border-[#D4DFE2] rounded-lg p-6 space-y-2 text-xs text-[#41555F]">
              <h1 className="text-xl font-semibold text-[#0E1B24]">Portal Settings</h1>
              <p>Organization: <strong>{client.name}</strong> ({client.region})</p>
              <p>Data isolation: strictly scoped to <span className="font-mono">{client.id}</span>. Internal provider notes and other client workspaces are inaccessible from this portal.</p>
            </div>
          )}
        </main>
      </div>

      {/* Submit New Service Request Modal */}
      {showSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-label="Submit new service request">
          <div className="w-full max-w-lg bg-white border border-[#D4DFE2] rounded-lg overflow-hidden text-[#0E1B24]">
            <div className="px-5 py-3.5 border-b border-[#D4DFE2] flex items-center justify-between">
              <h2 className="text-sm font-semibold">Submit New Service Request</h2>
              <button type="button" onClick={() => setShowSubmit(false)} aria-label="Close request modal"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmitRequest} className="p-5 space-y-3.5 max-h-[82vh] overflow-y-auto">
              {reqError && (
                <div role="alert" className="flex items-center gap-2 text-xs text-[#C5382F]">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{reqError}</span>
                </div>
              )}
              <div>
                <label htmlFor="pr-svc" className="block text-xs text-[#4C616B] mb-1">Service</label>
                <select id="pr-svc" value={effectiveReqServiceId} onChange={(e) => setReqServiceId(e.target.value)} className="w-full bg-[#F4F6F6] border border-[#D4DFE2] rounded px-2.5 py-2 text-xs">
                  {scoped.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="pr-title" className="block text-xs text-[#4C616B] mb-1">Request title</label>
                <input id="pr-title" type="text" value={reqTitle} onChange={(e) => setReqTitle(e.target.value)} placeholder="e.g. Onboard Borealis Telemetry GmbH" className="w-full bg-[#F4F6F6] border border-[#D4DFE2] rounded px-3 py-2 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pr-subj" className="block text-xs text-[#4C616B] mb-1">Subject / supplier</label>
                  <input id="pr-subj" type="text" value={reqSubject} onChange={(e) => setReqSubject(e.target.value)} className="w-full bg-[#F4F6F6] border border-[#D4DFE2] rounded px-3 py-2 text-xs" />
                </div>
                <div>
                  <label htmlFor="pr-prio" className="block text-xs text-[#4C616B] mb-1">Priority</label>
                  <select id="pr-prio" value={reqPriority} onChange={(e) => setReqPriority(e.target.value as CasePriority)} className="w-full bg-[#F4F6F6] border border-[#D4DFE2] rounded px-2.5 py-2 text-xs">
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="pr-desc" className="block text-xs text-[#4C616B] mb-1">Scope & details</label>
                <textarea id="pr-desc" rows={3} value={reqDesc} onChange={(e) => setReqDesc(e.target.value)} placeholder="Describe what needs to be reviewed, target date, and data scope…" className="w-full bg-[#F4F6F6] border border-[#D4DFE2] rounded px-3 py-2 text-xs" />
              </div>
              <div>
                <label htmlFor="pr-out" className="block text-xs text-[#4C616B] mb-1">Expected outcome</label>
                <input id="pr-out" type="text" value={reqOutcome} onChange={(e) => setReqOutcome(e.target.value)} placeholder="Readiness report and compliance gap checklist" className="w-full bg-[#F4F6F6] border border-[#D4DFE2] rounded px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs text-[#4C616B] mb-1">Attach supporting file (optional)</label>
                <input
                  type="file"
                  aria-label="Upload supporting document"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploading(true);
                    try {
                      const hashed = await uploadAndHashEvidence(f);
                      setReqFile(hashed);
                    } catch (err) {
                      pushToast('error', 'Upload failed', err instanceof Error ? err.message : 'Error');
                    } finally {
                      setUploading(false);
                    }
                  }}
                  className="text-xs"
                />
                {reqFile && <p className="font-mono text-[11px] text-[#0E8A6E] mt-1">Hashed {reqFile.fileName} ({reqFile.sha256.slice(0, 14)}…)</p>}
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowSubmit(false)} className="px-3 py-1.5 text-xs rounded border border-[#D4DFE2]">Cancel</button>
                <button type="submit" disabled={uploading || submittingRequest} className="px-4 py-1.5 text-xs font-semibold rounded bg-[#0E8A6E] text-white disabled:opacity-60">
                  {uploading ? 'Hashing...' : submittingRequest ? 'Submitting…' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
