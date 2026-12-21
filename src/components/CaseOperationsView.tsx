import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Columns3,
  ExternalLink,
  FileText,
  FileUp,
  GitCommitHorizontal,
  List,
  Play,
  Plus,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { VerifiedWorkGraph } from './VerifiedWorkGraph';
import { CaseStatusIndicator, EpistemicIndicator, ExecutionModeTag } from './EpistemicBadge';
import { CASE_STATUS_LABELS, CASE_STATUS_ORDER, getAllowedNextStatuses } from '../domain/caseStateMachine';
import { evaluateCaseSla, formatDurationMinutes, resolveSlaPolicy } from '../domain/sla';
import { hasPermission, isProviderRole } from '../domain/governance';
import { sanitizeHref } from '../domain/integrity';
import { uploadAndHashEvidence, type UploadedEvidenceHash } from '../lib/apiClient';
import type { CasePriority, CaseStatus, EvidenceRecord } from '../domain/types';

type QueueView = 'list' | 'kanban' | 'timeline' | 'calendar' | 'workload' | 'client';
type DetailTab = 'graph' | 'overview' | 'evidence' | 'research' | 'approvals' | 'messages';

export const CaseOperationsView: React.FC = () => {
  const {
    state,
    activeRole,
    activeClientOrgId,
    actorName,
    executionMode,
    selectedCaseId,
    setSelectedCaseId,
    busyAction,
    submitServiceRequest,
    transitionCase,
    addCaseMessage,
    toggleCaseTask,
    attachEvidence,
    verifyEvidenceItem,
    promoteGraphNode,
    runOrchestratorPipeline,
    runResearchQuery,
    decideApproval,
    executeApprovedTool,
    generateDeliverableReport,
    pushToast,
  } = useWorkspace();

  const [queueView, setQueueView] = useState<QueueView>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [detailTab, setDetailTab] = useState<DetailTab>('graph');
  const [showNewModal, setShowNewModal] = useState(false);

  // Transition state
  const [nextStatus, setNextStatus] = useState<CaseStatus | ''>('');
  const [transitionReason, setTransitionReason] = useState('');

  // Message composer
  const [msgBody, setMsgBody] = useState('');
  const [msgVisibility, setMsgVisibility] = useState<'internal' | 'customer'>('internal');

  // Research composer
  const [researchQuery, setResearchQuery] = useState('');

  // Approval reason drafts
  const [approvalReasons, setApprovalReasons] = useState<Record<string, string>>({});

  // Evidence upload state
  const [uploadCategory, setUploadCategory] = useState<EvidenceRecord['category']>('security_questionnaire');
  const [uploading, setUploading] = useState(false);

  // New case form state
  const [ncClientId, setNcClientId] = useState('cli-meridian');
  const [ncServiceId, setNcServiceId] = useState('svc-vendor-onboarding');
  const [ncTitle, setNcTitle] = useState('');
  const [ncSubject, setNcSubject] = useState('');
  const [ncDescription, setNcDescription] = useState('');
  const [ncOutcome, setNcOutcome] = useState('');
  const [ncPriority, setNcPriority] = useState<CasePriority>('high');
  const [ncImpact, setNcImpact] = useState<'high' | 'medium' | 'low'>('high');
  const [ncUploaded, setNcUploaded] = useState<UploadedEvidenceHash | null>(null);
  const [ncError, setNcError] = useState('');

  useEffect(() => {
    if (selectedCaseId) {
      window.scrollTo({ top: 0 });
    }
  }, [selectedCaseId]);

  useEffect(() => {
    if (!showNewModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowNewModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showNewModal]);

  const filteredCases = useMemo(() => {
    if (!state) return [];
    const q = search.trim().toLowerCase();
    return state.cases.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && c.priority !== priorityFilter) return false;
      if (queueView === 'workload' && c.assigneeName !== actorName && c.assigneeName !== 'Unassigned') {
        return false;
      }
      if (!q) return true;
      return (
        c.caseNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (c.subjectEntity ?? '').toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [state, search, statusFilter, priorityFilter, queueView, actorName]);

  if (!state) return null;

  const effectiveNcClientId = state.clients.some((c) => c.id === ncClientId)
    ? ncClientId
    : (state.clients[0]?.id ?? '');
  const effectiveNcServiceId = state.services.some((s) => s.id === ncServiceId)
    ? ncServiceId
    : (state.services[0]?.id ?? '');

  const activeCase = selectedCaseId ? state.cases.find((c) => c.id === selectedCaseId) ?? null : null;

  const handleFileUpload = async (file: File | undefined, onDone: (res: UploadedEvidenceHash) => void) => {
    if (!file) return;
    setUploading(true);
    try {
      const hashed = await uploadAndHashEvidence(file);
      onDone(hashed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      pushToast('error', 'File upload error', msg);
    } finally {
      setUploading(false);
    }
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ncTitle.trim().length < 4 || ncDescription.trim().length < 10) {
      setNcError('Provide a case title (min 4 characters) and description (min 10 characters).');
      return;
    }
    if (!effectiveNcClientId || !effectiveNcServiceId) {
      setNcError('Select a valid client organization and service offering.');
      return;
    }
    setNcError('');
    const created = await submitServiceRequest({
      clientOrgId: effectiveNcClientId,
      serviceId: effectiveNcServiceId,
      title: ncTitle,
      subjectEntity: ncSubject,
      description: ncDescription,
      requestedOutcome: ncOutcome,
      priority: ncPriority,
      businessImpact: ncImpact,
      uploadedFile: ncUploaded,
      channel: 'internal_console',
    });
    if (created) {
      setShowNewModal(false);
      setNcTitle('');
      setNcSubject('');
      setNcDescription('');
      setNcOutcome('');
      setNcUploaded(null);
      setDetailTab('graph');
    } else {
      setNcError('Case could not be created. Check the form details or permissions and try again.');
    }
  };

  // =========================================================================
  // CASE DETAIL VIEW
  // =========================================================================
  if (activeCase) {
    const client = state.clients.find((cl) => cl.id === activeCase.clientOrgId);
    const service = state.services.find((s) => s.id === activeCase.serviceId);
    const policy = resolveSlaPolicy(state.slaPolicies, activeCase.slaPolicyId);
    const sla = evaluateCaseSla({
      createdAt: activeCase.createdAt,
      priority: activeCase.priority,
      caseStatus: activeCase.status,
      pausedMinutes: activeCase.slaPausedMinutes,
      policy,
    });
    const caseNodes = state.graphNodes.filter((n) => n.caseId === activeCase.id);
    const caseEdges = state.graphEdges.filter((e) => e.caseId === activeCase.id);
    const caseEvidence = state.evidence.filter((e) => e.caseId === activeCase.id);
    const caseResearch = state.research.filter((r) => r.caseId === activeCase.id);
    const caseApprovals = state.approvals.filter((a) => a.caseId === activeCase.id);
    const allowedNext = getAllowedNextStatuses(activeCase.status);
    const currentStepIdx = Math.max(0, CASE_STATUS_ORDER.indexOf(activeCase.status));
    const isBusyOrch = busyAction === `orchestrate:${activeCase.id}`;
    const isBusyDeliverable = busyAction === `deliverable:${activeCase.id}`;
    const canRunAgents = hasPermission(activeRole, 'agents.run');
    const canTransition = hasPermission(activeRole, 'cases.transition');
    const canUploadEvidence = hasPermission(activeRole, 'evidence.upload');
    const canResearch = hasPermission(activeRole, 'research.run');
    const preExecutionStatuses: CaseStatus[] = [
      'NEW',
      'TRIAGE',
      'INFORMATION_REQUIRED',
      'READY_FOR_PLAN',
      'PLAN_REVIEW',
      'AWAITING_APPROVAL',
      'BLOCKED',
      'ESCALATED',
      'FAILED',
      'REOPENED',
    ];
    const canRunPipeline = canRunAgents && preExecutionStatuses.includes(activeCase.status);
    const hasPendingDeliverable = state.deliverables.some(
      (d) => d.caseId === activeCase.id && d.status === 'awaiting_acceptance',
    );
    const canGenerateReport =
      canTransition &&
      ['VERIFICATION', 'DELIVERED', 'AWAITING_CUSTOMER_ACCEPTANCE'].includes(activeCase.status) &&
      !hasPendingDeliverable;

    const tabs: Array<{ id: DetailTab; label: string; count?: number }> = [
      { id: 'graph', label: 'Work Graph', count: caseNodes.length },
      { id: 'overview', label: 'Overview & Policy', count: activeCase.policyChecks.length },
      { id: 'evidence', label: 'Evidence', count: caseEvidence.length },
      { id: 'research', label: 'Research', count: caseResearch.length },
      { id: 'approvals', label: 'Approvals', count: caseApprovals.length },
      { id: 'messages', label: 'Messages & Timeline', count: activeCase.messages.length },
    ];

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedCaseId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to case queue
          </button>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[var(--loom-text-muted)]">
            <span>{activeCase.caseNumber}</span>
            <span>·</span>
            <span>Workflow v{activeCase.workflowVersion}</span>
            <span>·</span>
            <ExecutionModeTag mode={activeCase.executionMode} />
            <span>·</span>
            <span
              className={
                sla.status === 'breached'
                  ? 'text-[var(--loom-danger)]'
                  : sla.status === 'at_risk'
                    ? 'text-[var(--loom-warn)]'
                    : 'text-[var(--loom-accent)]'
              }
            >
              SLA {sla.status.replace('_', ' ')} ({formatDurationMinutes(sla.remainingBusinessMinutes)})
            </span>
          </div>
        </div>

        {/* Case header */}
        <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <CaseStatusIndicator status={activeCase.status} />
                <span className="text-xs font-mono text-[var(--loom-text-muted)] capitalize">
                  {activeCase.priority} priority
                </span>
                <span className="text-xs text-[var(--loom-text-muted)]">
                  {client?.name} · {service?.name}
                </span>
              </div>
              <h1 className="text-xl font-semibold text-[var(--loom-text)]">{activeCase.title}</h1>
              <p className="text-xs text-[var(--loom-text-secondary)] max-w-3xl leading-relaxed">
                {activeCase.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isBusyOrch || !canRunPipeline}
                title={!canRunAgents ? 'Your role cannot run agents' : !canRunPipeline ? 'Pipeline is available only before execution starts' : undefined}
                onClick={() => void runOrchestratorPipeline(activeCase.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#51E0BE] text-[#071411] hover:bg-[#6ae8ca] disabled:opacity-60 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {isBusyOrch
                  ? 'Running pipeline...'
                  : `Run Orchestrator Pipeline (${executionMode === 'live' ? 'Live' : 'Simulated'})`}
              </button>
              <button
                type="button"
                disabled={isBusyOrch || !canRunPipeline}
                title={!canRunPipeline ? 'Pipeline is available only before execution starts' : undefined}
                onClick={() => void runOrchestratorPipeline(activeCase.id, 'live')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text)] hover:bg-[var(--loom-surface)] disabled:opacity-60 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 text-[var(--loom-info)]" />
                Run Live Nebius
              </button>
              <button
                type="button"
                disabled={isBusyDeliverable || !canGenerateReport}
                title={
                  !canTransition
                    ? 'Your role cannot publish deliverables'
                    : hasPendingDeliverable
                      ? 'A deliverable is already awaiting customer response'
                      : !canGenerateReport
                        ? 'Available from Verification, Delivered, or Awaiting Acceptance'
                        : undefined
                }
                onClick={() => void generateDeliverableReport(activeCase.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text)] hover:bg-[var(--loom-surface)] disabled:opacity-60 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                {isBusyDeliverable ? 'Publishing...' : 'Generate Final Report'}
              </button>
            </div>
          </div>

          {/* 10-step lifecycle rail */}
          <div className="overflow-x-auto pb-1">
            <ol className="flex items-center min-w-[760px] gap-1" aria-label="Case lifecycle progress">
              {CASE_STATUS_ORDER.map((st, idx) => {
                const isDone = idx < currentStepIdx || activeCase.status === 'CLOSED';
                const isCurrent = st === activeCase.status;
                return (
                  <li key={st} className="flex-1 min-w-0">
                    <div
                      className={`h-1 rounded-sm mb-1.5 ${
                        isCurrent
                          ? 'bg-[#51E0BE]'
                          : isDone
                            ? 'bg-[#51E0BE]/45'
                            : 'bg-[var(--loom-border)]'
                      }`}
                    />
                    <span
                      className={`block text-[10px] font-mono truncate ${
                        isCurrent
                          ? 'text-[var(--loom-accent)] font-semibold'
                          : isDone
                            ? 'text-[var(--loom-text-secondary)]'
                            : 'text-[var(--loom-text-muted)]'
                      }`}
                    >
                      {CASE_STATUS_LABELS[st]}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Validated transition bar */}
          {allowedNext.length > 0 && hasPermission(activeRole, 'cases.transition') && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!nextStatus) {
                  pushToast('warning', 'Select a target status');
                  return;
                }
                const ok = await transitionCase(activeCase.id, nextStatus, transitionReason);
                if (ok) {
                  setNextStatus('');
                  setTransitionReason('');
                }
              }}
              className="pt-3 border-t border-[var(--loom-border)] flex flex-wrap items-center gap-2"
            >
              <label htmlFor="case-next-status" className="text-xs text-[var(--loom-text-muted)]">
                Transition status
              </label>
              <select
                id="case-next-status"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as CaseStatus)}
                className="bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs text-[var(--loom-text)]"
              >
                <option value="">Choose next state…</option>
                {allowedNext.map((s) => (
                  <option key={s} value={s}>
                    {CASE_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label="Transition reason for audit trail"
                value={transitionReason}
                onChange={(e) => setTransitionReason(e.target.value)}
                placeholder="Required audit reason…"
                className="flex-1 min-w-[200px] bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs text-[var(--loom-text)]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium rounded bg-[var(--loom-elevated)] text-[var(--loom-text)] hover:opacity-90 whitespace-nowrap"
              >
                Apply Transition
              </button>
            </form>
          )}
        </div>

        {/* Detail sub-tabs */}
        <div
          role="tablist"
          aria-label="Case detail sections"
          className="flex items-center gap-1 border-b border-[var(--loom-border)] overflow-x-auto"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={detailTab === t.id}
              onClick={() => setDetailTab(t.id)}
              className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                detailTab === t.id
                  ? 'border-[#51E0BE] text-[var(--loom-text)]'
                  : 'border-transparent text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]'
              }`}
            >
              {t.label}
              {typeof t.count === 'number' && (
                <span className="ml-1.5 font-mono text-[11px] tabular-nums text-[var(--loom-text-muted)]">
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {detailTab === 'graph' && (
          <VerifiedWorkGraph
            caseNumber={activeCase.caseNumber}
            nodes={caseNodes}
            edges={caseEdges}
            onVerifyNode={promoteGraphNode}
            canVerify={hasPermission(activeRole, 'evidence.verify')}
          />
        )}

        {detailTab === 'overview' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 space-y-5">
              <section className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">AI Synthesis & Uncertainty</h2>
                  <EpistemicIndicator state="AI_INTERPRETATION" compact />
                </div>
                <p className="text-xs text-[var(--loom-text-secondary)] leading-relaxed">
                  {activeCase.aiSummary || 'No orchestrator run recorded yet. Click Run Orchestrator Pipeline to analyze attached evidence.'}
                </p>
                {activeCase.confidenceNote && (
                  <p className="text-xs text-[var(--loom-warn)] pt-2 border-t border-[var(--loom-border)]">
                    {activeCase.confidenceNote}
                  </p>
                )}
              </section>

              <section className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
                <div className="px-5 py-3 border-b border-[var(--loom-border)]">
                  <h2 className="text-sm font-semibold">Policy Mapping Matrix</h2>
                </div>
                {activeCase.policyChecks.length === 0 ? (
                  <p className="p-5 text-xs text-[var(--loom-text-muted)]">No policy checks evaluated yet.</p>
                ) : (
                  <div className="divide-y divide-[var(--loom-border)]">
                    {activeCase.policyChecks.map((pc) => (
                      <div key={pc.id} className="px-5 py-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[var(--loom-text)]">{pc.requirement}</span>
                          <span
                            className={`font-mono text-[11px] ${
                              pc.status === 'satisfied'
                                ? 'text-[var(--loom-accent)]'
                                : pc.status === 'missing_evidence'
                                  ? 'text-[var(--loom-danger)]'
                                  : 'text-[var(--loom-warn)]'
                            }`}
                          >
                            {pc.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--loom-text-muted)]">
                          {pc.policyRef} · {pc.sourceRef} — {pc.note}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="xl:col-span-5 space-y-5">
              <section className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5 space-y-3">
                <h2 className="text-sm font-semibold">Execution Tasks</h2>
                {activeCase.tasks.length === 0 ? (
                  <p className="text-xs text-[var(--loom-text-muted)]">Tasks will be staged by the Planning Agent.</p>
                ) : (
                  <div className="divide-y divide-[var(--loom-border)]">
                    {activeCase.tasks.map((t) => (
                      <label key={t.id} className="flex items-start gap-2.5 py-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={t.status === 'completed'}
                          onChange={() => void toggleCaseTask(activeCase.id, t.id)}
                          className="mt-0.5 accent-[#51E0BE]"
                        />
                        <span className="min-w-0">
                          <span
                            className={`block text-xs font-medium ${
                              t.status === 'completed'
                                ? 'line-through text-[var(--loom-text-muted)]'
                                : 'text-[var(--loom-text)]'
                            }`}
                          >
                            {t.title}
                          </span>
                          <span className="block text-[11px] text-[var(--loom-text-muted)]">
                            {t.assigneeName} · {t.status.replace('_', ' ')}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </section>

              <section className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5 space-y-2.5">
                <h2 className="text-sm font-semibold">Missing Information</h2>
                {activeCase.missingInformation.length === 0 ? (
                  <p className="text-xs text-[var(--loom-accent)]">All required intake artifacts supplied.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-[var(--loom-text-secondary)]">
                    {activeCase.missingInformation.map((m) => (
                      <li key={m} className="flex items-start gap-2">
                        <Clock className="w-3.5 h-3.5 text-[var(--loom-warn)] mt-0.5 shrink-0" />
                        <span>{m}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}

        {detailTab === 'evidence' && (
          <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--loom-border)] flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold">Case Evidence Artifacts</h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Evidence category"
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value as EvidenceRecord['category'])}
                  className="bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2 py-1.5 text-xs text-[var(--loom-text)]"
                >
                  <option value="supplier_profile">Supplier profile</option>
                  <option value="security_questionnaire">Security questionnaire</option>
                  <option value="iso_certificate">ISO certificate</option>
                  <option value="soc2_report">SOC 2 report</option>
                  <option value="dpa">DPA</option>
                  <option value="technical_doc">Technical doc</option>
                  <option value="screenshot">Screenshot</option>
                </select>
                {canUploadEvidence ? (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-[var(--loom-elevated)] text-[var(--loom-text)] cursor-pointer hover:opacity-90">
                    <FileUp className="w-3.5 h-3.5" />
                    {uploading ? 'Hashing...' : 'Upload & Hash File'}
                    <input
                      type="file"
                      className="sr-only"
                      disabled={uploading}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        void handleFileUpload(file, (res) => void attachEvidence(activeCase.id, res, uploadCategory));
                        e.target.value = '';
                      }}
                    />
                  </label>
                ) : (
                  <span className="text-[11px] text-[var(--loom-text-muted)]">Read-only role: upload restricted</span>
                )}
              </div>
            </div>
            <div className="divide-y divide-[var(--loom-border)]">
              {caseEvidence.length === 0 ? (
                <p className="p-5 text-xs text-[var(--loom-text-muted)]">No files attached yet.</p>
              ) : (
                caseEvidence.map((ev) => (
                  <div key={ev.id} className="px-5 py-4 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-xs font-semibold text-[var(--loom-text)]">{ev.fileName}</span>
                        <EpistemicIndicator state={ev.epistemicState} compact />
                      </div>
                      <div className="font-mono text-[11px] text-[var(--loom-text-muted)] tabular-nums">
                        SHA-256 {ev.sha256.slice(0, 24)}… · {ev.category.replace(/_/g, ' ')} · v{ev.version}
                      </div>
                      <p className="text-xs text-[var(--loom-text-secondary)]">{ev.aiInterpretation}</p>
                    </div>
                    {ev.epistemicState !== 'VERIFIED_INFORMATION' && hasPermission(activeRole, 'evidence.verify') && (
                      <button
                        type="button"
                        onClick={() => void verifyEvidenceItem(ev.id, `Verified against uploaded source by ${actorName}.`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-[#51E0BE]/50 text-[var(--loom-accent)] hover:bg-[#51E0BE]/10 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verify Evidence
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {detailTab === 'research' && (
          <div className="space-y-4">
            {canResearch ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await runResearchQuery(activeCase.id, researchQuery);
                  if (res) setResearchQuery('');
                }}
                className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-4 flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  aria-label="Tavily research query"
                  maxLength={400}
                  value={researchQuery}
                  onChange={(e) => setResearchQuery(e.target.value)}
                  placeholder={`Search public records for ${activeCase.subjectEntity || activeCase.title} via Tavily…`}
                  className="flex-1 min-w-[240px] bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-2 text-xs text-[var(--loom-text)]"
                />
                <button
                  type="submit"
                  disabled={busyAction === 'research'}
                  className="px-3.5 py-2 text-xs font-semibold rounded bg-[#51E0BE] text-[#071411] hover:bg-[#6ae8ca] disabled:opacity-60 whitespace-nowrap"
                >
                  {busyAction === 'research' ? 'Searching...' : 'Run Tavily Search'}
                </button>
              </form>
            ) : (
              <p className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-4 text-xs text-[var(--loom-text-muted)]">
                Read-only role: research execution is restricted.
              </p>
            )}
            <div className="space-y-3">
              {caseResearch.map((rec) => (
                <div key={rec.id} className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{rec.query}</h3>
                    <ExecutionModeTag mode={rec.executionMode} />
                  </div>
                  <p className="text-xs text-[var(--loom-text-secondary)] leading-relaxed">{rec.synthesizedSummary}</p>
                  <div className="divide-y divide-[var(--loom-border)] border-t border-[var(--loom-border)]">
                    {rec.citations.map((cit, i) => (
                      <div key={i} className="py-2.5 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <a
                            href={sanitizeHref(cit.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-medium text-[var(--loom-info)] hover:underline inline-flex items-center gap-1"
                          >
                            {cit.title}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <p className="text-xs text-[var(--loom-text-muted)] mt-0.5">{cit.snippet}</p>
                        </div>
                        <span className="font-mono text-[11px] tabular-nums text-[var(--loom-text-muted)] shrink-0">
                          {Math.round(cit.relevanceScore * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {detailTab === 'approvals' && (
          <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg divide-y divide-[var(--loom-border)]">
            {caseApprovals.length === 0 ? (
              <p className="p-5 text-xs text-[var(--loom-text-muted)]">No approval gates staged for this case.</p>
            ) : (
              caseApprovals.map((ap) => {
                const approvalExpired = Date.parse(ap.expiresAt) < Date.now();
                const approvalExecuted =
                  Boolean(ap.executedAt) ||
                  Boolean(ap.executionReceiptId) ||
                  state.integrations.some((i) =>
                    i.executions.some(
                      (e) => e.approvalId === ap.id && e.status !== 'failed' && e.status !== 'dead_letter',
                    ),
                  );
                const canDecideApproval =
                  ap.requiredAuthority.includes(activeRole) &&
                  hasPermission(activeRole, isProviderRole(activeRole) ? 'approvals.decide_provider' : 'approvals.decide_client') &&
                  (isProviderRole(activeRole) || activeClientOrgId === ap.clientOrgId);
                const canExecuteApproval =
                  hasPermission(activeRole, 'agents.run') &&
                  !approvalExpired &&
                  !approvalExecuted;
                return (
                <div key={ap.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-[11px] text-[var(--loom-text-muted)]">
                        {ap.category.replace(/_/g, ' ')} · Hash {ap.inputHash.slice(0, 14)}… · Expires {ap.expiresAt.slice(0, 10)}
                      </div>
                      <h3 className="text-sm font-semibold mt-0.5">{ap.title}</h3>
                      <p className="text-xs text-[var(--loom-text-secondary)] mt-1">{ap.proposedChange}</p>
                    </div>
                    <span
                      className={`font-mono text-xs capitalize ${
                        ap.status === 'approved'
                          ? 'text-[var(--loom-accent)]'
                          : ap.status === 'pending'
                            ? 'text-[var(--loom-warn)]'
                            : 'text-[var(--loom-danger)]'
                      }`}
                    >
                      {approvalExecuted ? 'executed' : approvalExpired && ap.status === 'pending' ? 'expired' : ap.status.replace('_', ' ')}
                    </span>
                  </div>
                  {ap.status === 'pending' && canDecideApproval && !approvalExpired && (
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <input
                        type="text"
                        aria-label={`Decision reason for ${ap.title}`}
                        value={approvalReasons[ap.id] ?? ''}
                        onChange={(e) => setApprovalReasons((prev) => ({ ...prev, [ap.id]: e.target.value }))}
                        placeholder="Decision note (required to reject)…"
                        className="flex-1 min-w-[200px] bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void decideApproval(ap.id, 'approved', approvalReasons[ap.id] ?? '')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded bg-[#51E0BE] text-[#071411]"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void decideApproval(ap.id, 'rejected', approvalReasons[ap.id] ?? '')}
                        className="px-3 py-1.5 text-xs font-medium rounded border border-[#F07870]/50 text-[var(--loom-danger)]"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                  {ap.status === 'pending' && !canDecideApproval && (
                    <p className="text-[11px] text-[var(--loom-text-muted)] pt-2">
                      Awaiting decision by an authorized role: {ap.requiredAuthority.join(', ')}.
                    </p>
                  )}
                  {ap.status === 'approved' && !approvalExecuted && !approvalExpired && (
                    <button
                      type="button"
                      disabled={busyAction === `exec:${ap.id}` || !canExecuteApproval}
                      title={!canExecuteApproval ? 'Your role cannot execute approved tools' : undefined}
                      onClick={() => void executeApprovedTool(ap.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#83AFFF] text-[#091220] hover:opacity-90 disabled:opacity-60"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Execute via Composio ({executionMode === 'live' ? 'Live' : 'Simulated Sandbox'})
                    </button>
                  )}
                  {ap.status === 'approved' && approvalExecuted && (
                    <p className="text-[11px] text-[var(--loom-accent)]">Execution receipt recorded; duplicate side effects are blocked.</p>
                  )}
                  {ap.status === 'approved' && !approvalExecuted && approvalExpired && (
                    <p className="text-[11px] text-[var(--loom-danger)]">Approval expired before execution; request re-approval.</p>
                  )}
                </div>
                );
              })
            )}
          </div>
        )}

        {detailTab === 'messages' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--loom-border)]">
                <h2 className="text-sm font-semibold">Case Communications</h2>
              </div>
              <div className="divide-y divide-[var(--loom-border)] max-h-[360px] overflow-y-auto">
                {activeCase.messages.map((m) => (
                  <div key={m.id} className="px-5 py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--loom-text)]">{m.authorName}</span>
                      <span
                        className={`font-mono text-[10px] ${
                          m.visibility === 'internal' ? 'text-[var(--loom-warn)]' : 'text-[var(--loom-accent)]'
                        }`}
                      >
                        {m.visibility === 'internal' ? 'Internal note (hidden from client)' : 'Customer visible'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--loom-text-secondary)] leading-relaxed">{m.body}</p>
                  </div>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!msgBody.trim()) return;
                  await addCaseMessage(activeCase.id, msgBody, msgVisibility);
                  setMsgBody('');
                }}
                className="p-4 border-t border-[var(--loom-border)] flex flex-wrap items-center gap-2"
              >
                <select
                  aria-label="Message visibility"
                  value={msgVisibility}
                  onChange={(e) => setMsgVisibility(e.target.value as 'internal' | 'customer')}
                  className="bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2 py-1.5 text-xs"
                >
                  <option value="internal">Internal note</option>
                  <option value="customer">Customer visible</option>
                </select>
                <input
                  type="text"
                  aria-label="Message body"
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  placeholder="Add an internal note or customer update…"
                  className="flex-1 min-w-[200px] bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded bg-[#51E0BE] text-[#071411]"
                >
                  <Send className="w-3.5 h-3.5" />
                  Post
                </button>
              </form>
            </div>

            <div className="xl:col-span-5 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--loom-border)]">
                <h2 className="text-sm font-semibold">Lifecycle Transition Timeline</h2>
              </div>
              <div className="divide-y divide-[var(--loom-border)] max-h-[420px] overflow-y-auto">
                {[...activeCase.transitions].reverse().map((tr, i) => (
                  <div key={i} className="px-5 py-3 space-y-0.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[var(--loom-accent)]">
                        {tr.from ? `${tr.from} → ` : ''}
                        {tr.to}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--loom-text-muted)] tabular-nums">
                        {tr.timestamp.replace('T', ' ').slice(0, 16)}
                      </span>
                    </div>
                    <div className="text-[var(--loom-text)] font-medium">{tr.actorName}</div>
                    <div className="text-[var(--loom-text-muted)]">{tr.reason}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // CASE QUEUE VIEW
  // =========================================================================
  const viewButtons: Array<{ id: QueueView; label: string; Icon: React.FC<{ className?: string }> }> = [
    { id: 'list', label: 'List', Icon: List },
    { id: 'kanban', label: 'Kanban', Icon: Columns3 },
    { id: 'timeline', label: 'Timeline', Icon: GitCommitHorizontal },
    { id: 'calendar', label: 'Calendar', Icon: CalendarIcon },
    { id: 'workload', label: 'My Workload', Icon: UserCheck },
    { id: 'client', label: 'By Client', Icon: Users },
  ];

  const kanbanCols: Array<{ title: string; statuses: CaseStatus[] }> = [
    { title: 'Intake & Triage', statuses: ['NEW', 'TRIAGE', 'INFORMATION_REQUIRED', 'READY_FOR_PLAN', 'REOPENED'] },
    { title: 'Review & Approval', statuses: ['PLAN_REVIEW', 'AWAITING_APPROVAL'] },
    { title: 'Executing & Verify', statuses: ['EXECUTING', 'VERIFICATION'] },
    { title: 'Exceptions', statuses: ['FAILED', 'ESCALATED', 'BLOCKED'] },
    { title: 'Delivered / Closed', statuses: ['DELIVERED', 'AWAITING_CUSTOMER_ACCEPTANCE', 'CLOSED'] },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[var(--loom-text)]">Case Operations</h1>
          <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
            {filteredCases.length} of {state.cases.length} service cases · 16-state validated lifecycle
          </p>
        </div>
        {hasPermission(activeRole, 'cases.create') && (
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#51E0BE] text-[#071411] hover:bg-[#6ae8ca] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Case
          </button>
        )}
      </div>

      {/* Filters & view switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--loom-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Filter cases by keyword"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search cases…"
              className="pl-8 pr-3 py-1.5 text-xs bg-[var(--loom-foundation)] border border-[var(--loom-border)] rounded-md text-[var(--loom-text)] w-56"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[var(--loom-foundation)] border border-[var(--loom-border)] rounded-md px-2.5 py-1.5 text-xs text-[var(--loom-text)]"
          >
            <option value="all">All statuses</option>
            {(Object.keys(CASE_STATUS_LABELS) as CaseStatus[]).map((s) => (
              <option key={s} value={s}>{CASE_STATUS_LABELS[s]}</option>
            ))}
          </select>
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-[var(--loom-foundation)] border border-[var(--loom-border)] rounded-md px-2.5 py-1.5 text-xs text-[var(--loom-text)]"
          >
            <option value="all">All priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <div className="inline-flex items-center p-0.5 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-md overflow-x-auto max-w-full">
          {viewButtons.map((vb) => (
            <button
              key={vb.id}
              type="button"
              onClick={() => setQueueView(vb.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap ${
                queueView === vb.id
                  ? 'bg-[var(--loom-elevated)] text-[var(--loom-text)]'
                  : 'text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]'
              }`}
            >
              <vb.Icon className="w-3.5 h-3.5" />
              {vb.label}
            </button>
          ))}
        </div>
      </div>

      {queueView === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {kanbanCols.map((col) => {
            const colCases = filteredCases.filter((c) => col.statuses.includes(c.status));
            return (
              <div key={col.title} className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
                <div className="px-3.5 py-2.5 border-b border-[var(--loom-border)] flex items-center justify-between text-xs font-semibold">
                  <span>{col.title}</span>
                  <span className="font-mono tabular-nums text-[var(--loom-text-muted)]">{colCases.length}</span>
                </div>
                <div className="divide-y divide-[var(--loom-border)]">
                  {colCases.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCaseId(c.id)}
                      className="w-full text-left p-3.5 hover:bg-[var(--loom-surface)] transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[var(--loom-accent)]">
                        <span>{c.caseNumber}</span>
                        <span className="capitalize text-[var(--loom-text-muted)]">{c.priority}</span>
                      </div>
                      <div className="text-xs font-medium text-[var(--loom-text)] leading-snug">{c.title}</div>
                      <div className="text-[11px] text-[var(--loom-text-muted)]">
                        {state.clients.find((cl) => cl.id === c.clientOrgId)?.name}
                      </div>
                    </button>
                  ))}
                  {colCases.length === 0 && (
                    <div className="p-4 text-[11px] text-[var(--loom-text-muted)]">Empty column</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : queueView === 'client' ? (
        <div className="space-y-4">
          {state.clients.map((cl) => {
            const list = filteredCases.filter((c) => c.clientOrgId === cl.id);
            if (list.length === 0) return null;
            return (
              <div key={cl.id} className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
                <div className="px-5 py-3 border-b border-[var(--loom-border)] flex items-center justify-between">
                  <span className="text-sm font-semibold">{cl.name}</span>
                  <span className="font-mono text-xs text-[var(--loom-text-muted)]">{list.length} case(s)</span>
                </div>
                <div className="divide-y divide-[var(--loom-border)]">
                  {list.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCaseId(c.id)}
                      className="w-full text-left px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--loom-surface)]"
                    >
                      <div>
                        <span className="font-mono text-xs text-[var(--loom-accent)] mr-2">{c.caseNumber}</span>
                        <span className="text-xs font-medium text-[var(--loom-text)]">{c.title}</span>
                      </div>
                      <CaseStatusIndicator status={c.status} />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : queueView === 'timeline' || queueView === 'calendar' ? (
        <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg divide-y divide-[var(--loom-border)]">
          {[...filteredCases]
            .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
            .map((c) => {
              const cli = state.clients.find((cl) => cl.id === c.clientOrgId);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCaseId(c.id)}
                  className="w-full text-left px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[var(--loom-surface)]"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="font-mono text-xs tabular-nums text-[var(--loom-info)] w-24 shrink-0">
                      {c.dueAt.slice(0, 10)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--loom-text)] truncate">
                        <span className="font-mono text-[var(--loom-accent)] mr-2">{c.caseNumber}</span>
                        {c.title}
                      </div>
                      <div className="text-[11px] text-[var(--loom-text-muted)]">
                        {cli?.name} · Opened {c.createdAt.slice(0, 10)} · {c.assigneeName}
                      </div>
                    </div>
                  </div>
                  <CaseStatusIndicator status={c.status} />
                </button>
              );
            })}
        </div>
      ) : (
        <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--loom-border)] text-[var(--loom-text-muted)] font-mono">
                  <th className="py-2.5 px-4 font-medium">Case</th>
                  <th className="py-2.5 px-4 font-medium">Client</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium">Assignee</th>
                  <th className="py-2.5 px-4 font-medium">SLA</th>
                  <th className="py-2.5 px-4 font-medium text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--loom-border)]">
                {filteredCases.map((c) => {
                  const cli = state.clients.find((cl) => cl.id === c.clientOrgId);
                  const pol = resolveSlaPolicy(state.slaPolicies, c.slaPolicyId);
                  const sla = evaluateCaseSla({
                    createdAt: c.createdAt,
                    priority: c.priority,
                    caseStatus: c.status,
                    pausedMinutes: c.slaPausedMinutes,
                    policy: pol,
                  });
                  return (
                    <tr key={c.id} className="hover:bg-[var(--loom-surface)] transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setSelectedCaseId(c.id)}
                          className="text-left group"
                        >
                          <div className="font-mono text-[11px] text-[var(--loom-accent)] group-hover:underline">
                            {c.caseNumber}
                          </div>
                          <div className="font-medium text-[var(--loom-text)]">{c.title}</div>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-[var(--loom-text-secondary)] whitespace-nowrap">{cli?.name}</td>
                      <td className="py-3 px-4"><CaseStatusIndicator status={c.status} /></td>
                      <td className="py-3 px-4 text-[var(--loom-text-secondary)] whitespace-nowrap">{c.assigneeName}</td>
                      <td className="py-3 px-4 font-mono whitespace-nowrap">
                        <span
                          className={
                            sla.status === 'breached'
                              ? 'text-[var(--loom-danger)]'
                              : sla.status === 'at_risk'
                                ? 'text-[var(--loom-warn)]'
                                : 'text-[var(--loom-accent)]'
                          }
                        >
                          {sla.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--loom-text-muted)] whitespace-nowrap">
                        {c.dueAt.slice(0, 10)}
                      </td>
                    </tr>
                  );
                })}
                {filteredCases.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[var(--loom-text-muted)]">
                      No cases match your active filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Case Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65" role="dialog" aria-modal="true" aria-label="Create new service case">
          <div className="w-full max-w-lg border border-[var(--loom-border-strong)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--loom-border)] flex items-center justify-between">
              <h2 className="text-sm font-semibold">New Service Case</h2>
              <button type="button" onClick={() => setShowNewModal(false)} aria-label="Close new case dialog" className="p-1 text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCase} className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
              {ncError && (
                <div role="alert" className="flex items-center gap-2 text-xs text-[var(--loom-danger)]">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{ncError}</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="nc-client" className="block text-xs text-[var(--loom-text-muted)] mb-1">Client organization</label>
                  <select id="nc-client" value={effectiveNcClientId} onChange={(e) => setNcClientId(e.target.value)} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs">
                    {state.clients.map((cl) => <option key={cl.id} value={cl.id}>{cl.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="nc-service" className="block text-xs text-[var(--loom-text-muted)] mb-1">Service offering</label>
                  <select id="nc-service" value={effectiveNcServiceId} onChange={(e) => setNcServiceId(e.target.value)} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs">
                    {state.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="nc-title" className="block text-xs text-[var(--loom-text-muted)] mb-1">Case title</label>
                <input id="nc-title" type="text" value={ncTitle} onChange={(e) => setNcTitle(e.target.value)} placeholder="e.g. Onboard Vektor Data Systems AG" className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="nc-subj" className="block text-xs text-[var(--loom-text-muted)] mb-1">Subject entity</label>
                  <input id="nc-subj" type="text" value={ncSubject} onChange={(e) => setNcSubject(e.target.value)} placeholder="Vendor / system" className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs" />
                </div>
                <div>
                  <label htmlFor="nc-prio" className="block text-xs text-[var(--loom-text-muted)] mb-1">Priority</label>
                  <select id="nc-prio" value={ncPriority} onChange={(e) => setNcPriority(e.target.value as CasePriority)} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs">
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="nc-imp" className="block text-xs text-[var(--loom-text-muted)] mb-1">Business impact</label>
                  <select id="nc-imp" value={ncImpact} onChange={(e) => setNcImpact(e.target.value as 'high' | 'medium' | 'low')} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs">
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="nc-desc" className="block text-xs text-[var(--loom-text-muted)] mb-1">Description</label>
                <textarea id="nc-desc" rows={3} value={ncDescription} onChange={(e) => setNcDescription(e.target.value)} placeholder="Scope, deadline, and context…" className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs" />
              </div>
              <div>
                <label htmlFor="nc-out" className="block text-xs text-[var(--loom-text-muted)] mb-1">Requested outcome</label>
                <input id="nc-out" type="text" value={ncOutcome} onChange={(e) => setNcOutcome(e.target.value)} placeholder="Deliver readiness dossier and Jira tracker" className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs" />
              </div>
              <div>
                <label className="block text-xs text-[var(--loom-text-muted)] mb-1">Optional initial attachment</label>
                <input
                  type="file"
                  aria-label="Upload initial attachment"
                  onChange={(e) => void handleFileUpload(e.target.files?.[0], setNcUploaded)}
                  className="text-xs text-[var(--loom-text-secondary)]"
                />
                {ncUploaded && (
                  <p className="font-mono text-[11px] text-[var(--loom-accent)] mt-1">
                    Hashed: {ncUploaded.fileName} ({ncUploaded.sha256.slice(0, 14)}…)
                  </p>
                )}
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowNewModal(false)} className="px-3 py-1.5 text-xs rounded border border-[var(--loom-border)]">Cancel</button>
                <button type="submit" disabled={uploading || busyAction === 'case:create'} className="px-4 py-1.5 text-xs font-semibold rounded bg-[#51E0BE] text-[#071411] disabled:opacity-60">
                  {uploading ? 'Hashing...' : 'Create Case'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
