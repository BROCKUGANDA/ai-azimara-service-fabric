import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Database, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAdaptive } from '../context/AdaptiveContext';
import { ServiceOperationsLoom } from './ServiceOperationsLoom';
import { CaseStatusIndicator, ExecutionModeTag } from './EpistemicBadge';
import { deriveCaseEconomics, formatCurrency } from '../domain/graphAndPricing';

type Perspective = 'executive' | 'delivery' | 'ai_ops' | 'customer' | 'economics';

export const CommandCenterView: React.FC = () => {
  const {
    state,
    openCase,
    setProviderRoute,
    executionMode,
    isDemoSession,
    user,
    isFirestoreSeeded,
    seedDemoToFirestore,
    busyAction,
  } = useWorkspace();
  const { posture, meta: adaptiveMeta, reasons, proposal, proposalBusy, setDrawerOpen, applyWorkflowProposal } = useAdaptive();
  const [perspective, setPerspective] = useState<Perspective>(adaptiveMeta.defaultPerspective);
  const lastPostureRef = useRef(posture);

  useEffect(() => {
    if (lastPostureRef.current !== posture) {
      lastPostureRef.current = posture;
      setPerspective(adaptiveMeta.defaultPerspective);
    }
  }, [posture, adaptiveMeta.defaultPerspective]);

  const metrics = useMemo(() => {
    if (!state) return null;
    const activeCases = state.cases.filter((c) => c.status !== 'CLOSED' && c.status !== 'CANCELLED');
    const awaitingTriage = state.cases.filter((c) => c.status === 'NEW' || c.status === 'TRIAGE');
    const awaitingApproval = state.approvals.filter((a) => a.status === 'pending');
    const atRiskOrFailed = state.cases.filter((c) => c.status === 'FAILED' || c.status === 'ESCALATED' || c.status === 'BLOCKED');
    const completed = state.cases.filter((c) => c.status === 'CLOSED' || c.status === 'DELIVERED');
    const totalTokens = state.agentRuns.reduce((s, r) => s + r.promptTokens + r.completionTokens, 0);
    const rated = state.cases.filter((c) => typeof c.customerSatisfaction === 'number');
    const avgCsat =
      rated.length > 0
        ? (rated.reduce((s, c) => s + (c.customerSatisfaction ?? 0), 0) / rated.length).toFixed(1)
        : '—';

    let totalRev = 0;
    let totalCost = 0;
    const econByClient = new Map<string, { name: string; revenue: number; cost: number }>();

    for (const c of state.cases) {
      const svc = state.services.find((s) => s.id === c.serviceId);
      const runs = state.agentRuns.filter((r) => r.caseId === c.id);
      const resCount = state.research.filter((r) => r.caseId === c.id).length;
      const toolCount = state.integrations.reduce(
        (sum, i) => sum + i.executions.filter((e) => e.caseId === c.id).length,
        0,
      );
      const econ = deriveCaseEconomics({
        serviceCase: c,
        agentRuns: runs,
        researchCount: resCount,
        connectorExecutionsCount: toolCount,
        allocatedRevenue: svc?.unitPrice ?? 0,
        unitCosts: state.unitCosts,
      });
      totalRev += econ.estimatedRevenue;
      totalCost += econ.totalEstimatedCost;
      const cli = state.clients.find((cl) => cl.id === c.clientOrgId);
      const key = cli?.id ?? 'other';
      const existing = econByClient.get(key) ?? {
        name: (cli?.name ?? 'Other').split(' ')[0],
        revenue: 0,
        cost: 0,
      };
      existing.revenue += econ.estimatedRevenue;
      existing.cost += Math.round(econ.totalEstimatedCost);
      econByClient.set(key, existing);
    }

    const marginPct = totalRev > 0 ? Math.round(((totalRev - totalCost) / totalRev) * 100) : 0;

    // Stage distribution chart
    const stageCounts = new Map<string, number>();
    for (const c of state.cases) {
      const label = c.status.replace(/_/g, ' ').slice(0, 14);
      stageCounts.set(label, (stageCounts.get(label) ?? 0) + 1);
    }
    const stageData = Array.from(stageCounts.entries()).map(([stage, count]) => ({ stage, count }));

    // Token usage by agent
    const agentTokens = new Map<string, number>();
    for (const r of state.agentRuns) {
      const short = r.agentName.replace(' Agent', '').replace('Intelligence', 'Intel');
      agentTokens.set(short, (agentTokens.get(short) ?? 0) + r.promptTokens + r.completionTokens);
    }
    const tokenData = Array.from(agentTokens.entries()).map(([agent, tokens]) => ({ agent, tokens }));

    return {
      activeEngagements: state.engagements.filter((e) => e.status === 'active' || e.status === 'renewal_upcoming').length,
      activeCasesCount: activeCases.length,
      awaitingTriageCount: awaitingTriage.length,
      awaitingApprovalCount: awaitingApproval.length,
      atRiskCount: atRiskOrFailed.length,
      completedCount: completed.length,
      agentRunsCount: state.agentRuns.length,
      totalTokens,
      avgCsat,
      totalRev,
      totalCost,
      marginPct,
      stageData,
      tokenData,
      econData: Array.from(econByClient.values()),
    };
  }, [state]);

  if (!state || !metrics) return null;

  const perspectives: Array<{ id: Perspective; label: string }> = [
    { id: 'executive', label: 'Executive' },
    { id: 'delivery', label: 'Delivery' },
    { id: 'ai_ops', label: 'AI Ops' },
    { id: 'customer', label: 'Customer' },
    { id: 'economics', label: 'Economics' },
  ];

  const kpis =
    perspective === 'ai_ops'
      ? [
          { label: 'Agent runs', value: String(metrics.agentRunsCount), note: 'Recorded across cases' },
          { label: 'Total tokens', value: metrics.totalTokens.toLocaleString(), note: 'Prompt + completion' },
          { label: 'Pending approvals', value: String(metrics.awaitingApprovalCount), note: 'Human gate active', tone: 'text-[var(--loom-warn)]' },
          { label: 'Research records', value: String(state.research.length), note: 'Tavily indexed' },
          { label: 'Evidence artifacts', value: String(state.evidence.length), note: 'SHA-256 hashed' },
        ]
      : perspective === 'economics'
        ? [
            { label: 'Allocated revenue', value: formatCurrency(metrics.totalRev, state.unitCosts.currency), note: 'Estimated from catalog' },
            { label: 'Derived cost', value: formatCurrency(metrics.totalCost, state.unitCosts.currency), note: 'AI + labor + overhead' },
            { label: 'Est. gross margin', value: `${metrics.marginPct}%`, note: 'Not confirmed accounting', tone: 'text-[var(--loom-accent)]' },
            { label: 'Active engagements', value: String(metrics.activeEngagements), note: `${state.clients.length} client orgs` },
            { label: 'Specialist rate', value: `${state.unitCosts.currency} ${state.unitCosts.specialistHourlyRate}/h`, note: 'Editable in Economics' },
          ]
        : [
            { label: 'Active cases', value: String(metrics.activeCasesCount), note: `${metrics.awaitingTriageCount} awaiting triage` },
            { label: 'Awaiting approval', value: String(metrics.awaitingApprovalCount), note: 'Hash-locked queue', tone: 'text-[var(--loom-warn)]' },
            { label: 'At risk / failed', value: String(metrics.atRiskCount), note: 'Needs intervention', tone: metrics.atRiskCount > 0 ? 'text-[var(--loom-danger)]' : 'text-[var(--loom-accent)]' },
            { label: 'Active engagements', value: String(metrics.activeEngagements), note: `${metrics.completedCount} completed cases` },
            { label: 'Est. margin', value: `${metrics.marginPct}%`, note: `CSAT ${metrics.avgCsat}`, tone: 'text-[var(--loom-accent)]' },
          ];

  const pendingApprovals = state.approvals.filter((a) => a.status === 'pending');
  const failedCase = state.cases.find((c) => c.status === 'FAILED' || c.status === 'ESCALATED' || c.status === 'BLOCKED');
  const orderedCases =
    posture === 'triage_sprint'
      ? [...state.cases].sort((a, b) => {
          const rank = (s: string) => (s === 'FAILED' ? 0 : s === 'ESCALATED' || s === 'BLOCKED' ? 1 : s === 'AWAITING_APPROVAL' ? 2 : 3);
          return rank(a.status) - rank(b.status);
        })
      : state.cases;

  const loomSection = (
    <ServiceOperationsLoom
      state={state}
      onSelectCase={(id) => openCase(id, 'provider')}
      onNavigate={(route) => setProviderRoute(route)}
    />
  );

  const queueAndChartSection = (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <section className="xl:col-span-7 glass-panel border border-[var(--loom-border)] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--loom-border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="text-sm font-semibold text-[var(--loom-text)]">Active Service Cases</h2>
            {posture === 'triage_sprint' && (
              <span className="font-mono text-[11px] text-[var(--loom-warn)] whitespace-nowrap">
                Prioritized for triage
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setProviderRoute('cases')}
            className="text-xs text-[var(--loom-accent)] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            Open queue
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--loom-border)] text-[var(--loom-text-muted)] font-mono">
                <th className="py-2.5 px-4 font-medium">Case</th>
                <th className="py-2.5 px-4 font-medium">Client</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--loom-border)]">
              {orderedCases.map((c) => {
                const cli = state.clients.find((cl) => cl.id === c.clientOrgId);
                return (
                  <tr key={c.id} className="hover:bg-[var(--loom-surface)]/80 transition-colors">
                    <td className="adaptive-row-cell px-4">
                      <button
                        type="button"
                        onClick={() => openCase(c.id, 'provider')}
                        className="text-left group"
                      >
                        <div className="font-mono text-[11px] text-[var(--loom-accent)] group-hover:underline">
                          {c.caseNumber}
                        </div>
                        <div className="font-medium text-[var(--loom-text)] truncate max-w-[260px]">
                          {c.title}
                        </div>
                      </button>
                    </td>
                    <td className="adaptive-row-cell px-4 text-[var(--loom-text-secondary)] whitespace-nowrap">
                      {cli?.name.split(' ')[0]}
                    </td>
                    <td className="adaptive-row-cell px-4">
                      <CaseStatusIndicator status={c.status} />
                    </td>
                    <td className="adaptive-row-cell px-4 text-right font-mono capitalize text-[var(--loom-text-secondary)]">
                      {c.priority}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="xl:col-span-5 glass-panel border border-[var(--loom-border)] rounded-xl overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 border-b border-[var(--loom-border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--loom-text)]">
            {perspective === 'ai_ops'
              ? 'Token Usage by Agent'
              : perspective === 'economics'
                ? 'Estimated Revenue vs Cost'
                : 'Case Distribution by Stage'}
          </h2>
          <span className="font-mono text-[11px] text-[var(--loom-text-muted)]">Calculated live</span>
        </div>
        <div className="p-4 h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            {perspective === 'ai_ops' ? (
              <BarChart data={metrics.tokenData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(176,214,220,0.14)" />
                <XAxis dataKey="agent" tick={{ fontSize: 10, fill: '#8BA4AA' }} />
                <YAxis tick={{ fontSize: 10, fill: '#8BA4AA' }} />
                <Tooltip contentStyle={{ background: '#0B151D', border: '1px solid rgba(176,214,220,0.25)', fontSize: 12, color: '#F0F5F3' }} />
                <Bar dataKey="tokens" fill="#6EB0FF" radius={[3, 3, 0, 0]} />
              </BarChart>
            ) : perspective === 'economics' ? (
              <BarChart data={metrics.econData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(176,214,220,0.14)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#8BA4AA' }} />
                <YAxis tick={{ fontSize: 10, fill: '#8BA4AA' }} />
                <Tooltip contentStyle={{ background: '#0B151D', border: '1px solid rgba(176,214,220,0.25)', fontSize: 12, color: '#F0F5F3' }} />
                <Bar dataKey="revenue" name="Est. Revenue" fill="#4BE8C4" radius={[3, 3, 0, 0]} />
                <Bar dataKey="cost" name="Est. Cost" fill="#F4C16D" radius={[3, 3, 0, 0]} />
              </BarChart>
            ) : (
              <BarChart data={metrics.stageData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(176,214,220,0.14)" />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#8BA4AA' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#8BA4AA' }} />
                <Tooltip contentStyle={{ background: '#0B151D', border: '1px solid rgba(176,214,220,0.25)', fontSize: 12, color: '#F0F5F3' }} />
                <Bar dataKey="count" fill="#4BE8C4" radius={[3, 3, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        <div className="border-t border-[var(--loom-border)] px-5 py-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--loom-text)]">
              Pending Approvals ({pendingApprovals.length})
            </span>
            <button
              type="button"
              onClick={() => setProviderRoute('approvals')}
              className="text-xs text-[var(--loom-accent)] hover:underline"
            >
              Review all
            </button>
          </div>
          {pendingApprovals.length === 0 ? (
            <p className="text-xs text-[var(--loom-text-muted)]">No pending approval gates.</p>
          ) : (
            pendingApprovals.slice(0, 2).map((ap) => (
              <button
                key={ap.id}
                type="button"
                onClick={() => setProviderRoute('approvals')}
                className="w-full text-left flex items-start justify-between gap-3 py-1.5 hover:text-[var(--loom-accent)] transition-colors"
              >
                <span className="flex items-start gap-2 min-w-0">
                  <ShieldAlert className="w-3.5 h-3.5 text-[var(--loom-warn)] mt-0.5 shrink-0" />
                  <span className="text-xs truncate">{ap.title}</span>
                </span>
                <span className="font-mono text-[10px] text-[var(--loom-text-muted)] whitespace-nowrap">
                  {ap.inputHash.slice(0, 8)}
                </span>
              </button>
            ))
          )}
        </div>
      </section>
    </div>
  );

  return (
    <div className="adaptive-stack">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 text-xs text-[var(--loom-text-muted)] font-mono">
            <span>{state.workspace.name}</span>
            <span>·</span>
            <ExecutionModeTag mode={executionMode} />
            {isDemoSession && (
              <>
                <span>·</span>
                <span>Illustrative demo data</span>
              </>
            )}
          </div>
          <h1 className="text-xl lg:text-2xl font-semibold text-[var(--loom-text)] mt-1">
            Command Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user && !isDemoSession && !isFirestoreSeeded && (
            <button
              type="button"
              disabled={busyAction === 'seed'}
              onClick={() => void seedDemoToFirestore()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text)] hover:bg-[var(--loom-surface)] whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5 text-[var(--loom-accent)]" />
              {busyAction === 'seed' ? 'Saving...' : 'Save Demo to Firestore'}
            </button>
          )}
          <div
            role="tablist"
            aria-label="Command Center perspective"
            className="inline-flex items-center p-0.5 border border-[var(--loom-border)] glass-panel rounded-md overflow-x-auto max-w-full"
          >
            {perspectives.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={perspective === p.id}
                onClick={() => setPerspective(p.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  perspective === p.id
                    ? 'bg-[var(--loom-elevated)] text-[var(--loom-text)]'
                    : 'text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Contextual Adaptive Posture ribbon when workspace shifts from baseline */}
      {posture !== 'executive_brief' && (
        <section
          aria-label="Active workspace adaptation"
          className="glass-panel border border-[var(--loom-border-strong)] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-xs mt-1 shrink-0"
              style={{
                background: `linear-gradient(135deg, ${adaptiveMeta.accentHex}, ${adaptiveMeta.secondaryHex})`,
              }}
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--loom-text)]">
                Adapted for {adaptiveMeta.label}
                {reasons[0] ? (
                  <span className="font-normal text-[var(--loom-text-muted)]"> · {reasons[0].summary}</span>
                ) : null}
              </div>
              <div className="text-xs text-[var(--loom-text-secondary)] truncate">
                {adaptiveMeta.adaptations[0]} — {adaptiveMeta.adaptations[1].toLowerCase()}.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {posture === 'triage_sprint' && failedCase && (
              <button
                type="button"
                onClick={() => openCase(failedCase.id, 'provider')}
                className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[var(--loom-warn)] text-[#1A1204] hover:opacity-95 whitespace-nowrap"
              >
                Open {failedCase.caseNumber}
              </button>
            )}
            {posture === 'governance_audit' && (
              <button
                type="button"
                onClick={() => setProviderRoute('approvals')}
                className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[var(--loom-info)] text-[#041022] hover:opacity-95 whitespace-nowrap"
              >
                Review approvals ({pendingApprovals.length})
              </button>
            )}
            {posture === 'workflow_architect' && proposal && (
              <button
                type="button"
                disabled={proposalBusy}
                onClick={() => void applyWorkflowProposal()}
                className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[var(--loom-accent)] text-[var(--loom-accent-ink)] hover:opacity-95 whitespace-nowrap disabled:opacity-60"
              >
                {proposalBusy ? 'Applying…' : 'Apply suggested node'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text-secondary)] hover:text-[var(--loom-text)] hover:bg-[var(--loom-elevated)]/70 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Adjust
            </button>
          </div>
        </section>
      )}

      {/* Hairline-divided KPI strip (zero card-in-card) */}
      <section
        aria-label="Key operational metrics"
        className="grid grid-cols-2 lg:grid-cols-5 glass-panel border border-[var(--loom-border)] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[var(--loom-border)]"
      >
        {kpis.map((k) => (
          <div key={k.label} className="adaptive-kpi-cell">
            <div className="text-xs text-[var(--loom-text-muted)]">{k.label}</div>
            <div className={`font-display text-2xl font-semibold tabular-nums mt-1 ${k.tone ?? 'text-[var(--loom-text)]'}`}>
              {k.value}
            </div>
            <div className="text-[11px] text-[var(--loom-text-muted)] mt-1">{k.note}</div>
          </div>
        ))}
      </section>

      {/* Dynamically ordered sections: queue climbs above Loom during Incident Triage */}
      {adaptiveMeta.promoteQueueFirst ? (
        <>
          {queueAndChartSection}
          {loomSection}
        </>
      ) : (
        <>
          {loomSection}
          {queueAndChartSection}
        </>
      )}
    </div>
  );
};
