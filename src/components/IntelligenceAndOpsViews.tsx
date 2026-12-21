import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Plug,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { AGENT_DIRECTORY } from '../data/seedData';
import { ExecutionModeTag } from './EpistemicBadge';
import { sanitizeHref } from '../domain/integrity';
import { hasPermission } from '../domain/governance';
import { fetchLiveComposioAccounts } from '../lib/apiClient';

// ============================================================================
// AGENT WORKFORCE
// ============================================================================
export const AgentWorkforceView: React.FC = () => {
  const { state, runtime, openCase } = useWorkspace();
  if (!state) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-[var(--loom-text)]">Agent Workforce</h1>
        <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
          {AGENT_DIRECTORY.length} specialized agents · Model: <span className="font-mono">{runtime.nebiusModelId}</span> via Nebius Token Factory.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {AGENT_DIRECTORY.map((ag) => (
          <div key={ag.id} className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5 space-y-2.5">
            <div className="font-mono text-[11px] text-[var(--loom-info)]">{ag.roleTitle}</div>
            <h2 className="text-sm font-semibold text-[var(--loom-text)]">{ag.name}</h2>
            <p className="text-xs text-[var(--loom-text-secondary)] leading-relaxed">{ag.responsibility}</p>
            <div className="pt-2 border-t border-[var(--loom-border)] space-y-1 text-[11px] text-[var(--loom-text-muted)]">
              <div><span className="font-mono text-[var(--loom-text-secondary)]">Tools:</span> {ag.toolAllowList.join(', ')}</div>
              <div><span className="font-mono text-[var(--loom-warn)]">Gates:</span> {ag.requiresApprovalFor.join(', ')}</div>
              <div className="font-mono tabular-nums">Retries: {ag.maxRetries} · Timeout: {ag.timeoutSeconds}s</div>
            </div>
          </div>
        ))}
      </div>

      <section className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--loom-border)]">
          <h2 className="text-sm font-semibold">Recent Agent Execution Runs ({state.agentRuns.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--loom-border)] text-[var(--loom-text-muted)] font-mono">
                <th className="py-2.5 px-4 font-medium">Agent</th>
                <th className="py-2.5 px-4 font-medium">Case</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium">Mode</th>
                <th className="py-2.5 px-4 font-medium text-right">Tokens</th>
                <th className="py-2.5 px-4 font-medium text-right">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--loom-border)]">
              {state.agentRuns.map((r) => {
                const c = state.cases.find((cs) => cs.id === r.caseId);
                return (
                  <tr key={r.id} className="hover:bg-[var(--loom-surface)]">
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-[var(--loom-text)]">{r.agentName}</div>
                      <div className="text-[11px] text-[var(--loom-text-muted)] truncate max-w-[300px]">
                        {r.errorMessage || r.summary}
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      {c && (
                        <button type="button" onClick={() => openCase(c.id, 'provider')} className="font-mono text-[11px] text-[var(--loom-accent)] hover:underline">
                          {c.caseNumber}
                        </button>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px]">
                      <span
                        className={
                          r.status === 'completed'
                            ? 'text-[var(--loom-accent)]'
                            : r.status === 'dead_letter' || r.status === 'failed'
                              ? 'text-[var(--loom-danger)]'
                              : 'text-[var(--loom-warn)]'
                        }
                      >
                        {r.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-4"><ExecutionModeTag mode={r.executionMode} /></td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--loom-text-secondary)]">
                      {(r.promptTokens + r.completionTokens).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--loom-text-muted)]">
                      {r.latencyMs}ms
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// RESEARCH INTELLIGENCE (TAVILY)
// ============================================================================
export const ResearchIntelligenceView: React.FC = () => {
  const { state, activeRole, runtime, executionMode, busyAction, runResearchQuery, openCase } = useWorkspace();
  const [caseId, setCaseId] = useState(state?.cases[0]?.id ?? '');
  const [query, setQuery] = useState('');

  if (!state) return null;
  const effectiveCaseId = state.cases.some((c) => c.id === caseId) ? caseId : (state.cases[0]?.id ?? '');
  const canResearch = hasPermission(activeRole, 'research.run');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[var(--loom-text)]">Research Intelligence</h1>
          <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
            Powered by Tavily ({runtime.tavilyConfigured ? 'configured' : 'server key not configured — live mode returns 503'}). External web pages are strictly isolated as untrusted input.
          </p>
        </div>
        <ExecutionModeTag mode={executionMode} />
      </div>

      {canResearch && effectiveCaseId ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await runResearchQuery(effectiveCaseId, query);
            if (res) setQuery('');
          }}
          className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-4 flex flex-wrap items-center gap-2"
        >
          <select
            aria-label="Link research to case"
            value={effectiveCaseId}
            onChange={(e) => setCaseId(e.target.value)}
            className="bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-2 text-xs"
          >
            {state.cases.map((c) => <option key={c.id} value={c.id}>{c.caseNumber} · {c.subjectEntity || c.title.slice(0, 24)}</option>)}
          </select>
          <input
            type="text"
            aria-label="External web research query"
            maxLength={400}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. NordGrid Cloud AG ISO 27001 certification status and public incidents"
            className="flex-1 min-w-[260px] bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={busyAction === 'research'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded bg-[#51E0BE] text-[#071411] disabled:opacity-60"
          >
            <Search className="w-3.5 h-3.5" />
            {busyAction === 'research' ? 'Searching...' : 'Run Search'}
          </button>
          <button
            type="button"
            disabled={busyAction === 'research'}
            onClick={() => void runResearchQuery(effectiveCaseId, query || 'NordGrid Cloud AG security trust profile', 'live')}
            className="px-3 py-2 text-xs font-medium rounded border border-[var(--loom-border)] hover:bg-[var(--loom-surface)] disabled:opacity-60"
          >
            Test Live Tavily
          </button>
        </form>
      ) : (
        <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-4 text-xs text-[var(--loom-text-muted)]">
          {canResearch ? 'Create a case before running research.' : 'Read-only role: research execution is restricted.'}
        </div>
      )}

      <div className="space-y-4">
        {state.research.map((rec) => {
          const linked = state.cases.find((c) => c.id === rec.caseId);
          return (
            <article key={rec.id} className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  {linked && (
                    <button type="button" onClick={() => openCase(linked.id, 'provider')} className="font-mono text-[11px] text-[var(--loom-accent)] hover:underline">
                      {linked.caseNumber}
                    </button>
                  )}
                  <h2 className="text-sm font-semibold mt-0.5">{rec.query}</h2>
                </div>
                <ExecutionModeTag mode={rec.executionMode} />
              </div>
              <p className="text-xs text-[var(--loom-text-secondary)] leading-relaxed">{rec.synthesizedSummary}</p>
              <div className="flex items-center gap-2 text-[11px] text-[var(--loom-warn)]">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>{rec.untrustedBoundaryNote}</span>
              </div>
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
                    <div className="text-right font-mono text-[10px] text-[var(--loom-text-muted)] shrink-0 tabular-nums">
                      <div>{Math.round(cit.relevanceScore * 100)}% rel</div>
                      <div>{(cit.retrievedAt ?? '').slice(0, 10)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// INTEGRATIONS (COMPOSIO + DEAD-LETTER RECOVERY)
// ============================================================================
export const IntegrationsView: React.FC = () => {
  const { state, activeRole, runtime, toggleSandboxConnector, recoverFailedIntegration, pushToast, openCase } = useWorkspace();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [testingLive, setTestingLive] = useState(false);
  const [busyIntegrationId, setBusyIntegrationId] = useState<string | null>(null);
  const [recoveringReceiptId, setRecoveringReceiptId] = useState<string | null>(null);

  if (!state) return null;
  const canManage = hasPermission(activeRole, 'integrations.manage');

  const testLiveComposio = async () => {
    setTestingLive(true);
    try {
      await fetchLiveComposioAccounts();
      pushToast('success', 'Composio live connection verified', 'Connected accounts fetched from backend.composio.dev.');
    } catch (err) {
      pushToast('error', 'Composio live check failed', err instanceof Error ? err.message : 'Configure COMPOSIO_API_KEY and sign in.');
    } finally {
      setTestingLive(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[var(--loom-text)]">Integrations</h1>
          <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
            Composio connector directory ({runtime.composioConfigured ? 'API key configured' : 'no live key configured — honest status shown'}).
          </p>
        </div>
        <button
          type="button"
          disabled={testingLive}
          onClick={() => void testLiveComposio()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[var(--loom-border)] hover:bg-[var(--loom-surface)] whitespace-nowrap"
        >
          <Plug className="w-3.5 h-3.5 text-[var(--loom-info)]" />
          {testingLive ? 'Checking...' : 'Test Live Composio Connection'}
        </button>
      </div>

      <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg divide-y divide-[var(--loom-border)]">
        {state.integrations.map((intg) => {
          const isOpen = Boolean(expanded[intg.id]);
          const statusTone =
            intg.connectionStatus === 'connected' || intg.connectionStatus === 'sandbox_simulated'
              ? 'text-[var(--loom-accent)]'
              : intg.connectionStatus === 'expired' || intg.connectionStatus === 'error'
                ? 'text-[var(--loom-danger)]'
                : 'text-[var(--loom-text-muted)]';

          return (
            <div key={intg.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-base font-semibold text-[var(--loom-text)]">{intg.name}</h2>
                    <span className={`font-mono text-xs inline-flex items-center gap-1 ${statusTone}`}>
                      {intg.connectionStatus === 'expired' || intg.connectionStatus === 'error' ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : intg.connectionStatus === 'sandbox_simulated' || intg.connectionStatus === 'connected' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : null}
                      {intg.connectionStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--loom-text-secondary)]">{intg.description}</p>
                  <p className="text-xs text-[var(--loom-text-muted)]">{intg.healthNote}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!canManage || busyIntegrationId === intg.id}
                    title={!canManage ? 'Your role cannot manage integrations' : undefined}
                    onClick={async () => {
                      if (!canManage || busyIntegrationId === intg.id) return;
                      setBusyIntegrationId(intg.id);
                      try {
                        await toggleSandboxConnector(intg.id);
                      } finally {
                        setBusyIntegrationId(null);
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded border border-[var(--loom-border)] hover:bg-[var(--loom-surface)] whitespace-nowrap disabled:opacity-60"
                  >
                    {busyIntegrationId === intg.id
                      ? 'Updating…'
                      : intg.connectionStatus === 'sandbox_simulated'
                        ? 'Disable Sandbox'
                        : 'Enable Simulated Sandbox'}
                  </button>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpanded((prev) => ({ ...prev, [intg.id]: !isOpen }))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]"
                  >
                    {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    Tools ({intg.availableTools.length})
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="pt-2 border-t border-[var(--loom-border)] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {intg.availableTools.map((t) => (
                    <div key={t.slug} className="py-1">
                      <div className="font-mono text-[11px] text-[var(--loom-info)]">{t.slug}</div>
                      <div className="text-[var(--loom-text-muted)]">{t.description}</div>
                    </div>
                  ))}
                </div>
              )}

              {intg.executions.length > 0 && (
                <div className="pt-3 border-t border-[var(--loom-border)] space-y-2">
                  <div className="font-mono text-[11px] text-[var(--loom-text-muted)]">Execution Receipts</div>
                  {intg.executions.map((rec) => {
                    const linked = state.cases.find((c) => c.id === rec.caseId);
                    return (
                      <div key={rec.id} className="flex flex-wrap items-start justify-between gap-3 py-2 text-xs bg-[var(--loom-bg)]/50 px-3 rounded border border-[var(--loom-border)]">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                            <span className="text-[var(--loom-text)]">{rec.toolSlug}</span>
                            {linked && (
                              <button type="button" onClick={() => openCase(linked.id, 'provider')} className="text-[var(--loom-accent)] hover:underline">
                                {linked.caseNumber}
                              </button>
                            )}
                            <span className={rec.status === 'verified' ? 'text-[var(--loom-accent)]' : rec.status === 'dead_letter' || rec.status === 'failed' ? 'text-[var(--loom-danger)]' : 'text-[var(--loom-warn)]'}>
                              {rec.status}
                            </span>
                            {rec.externalRef && <span className="text-[var(--loom-text-muted)]">{rec.externalRef}</span>}
                          </div>
                          <p className="text-[var(--loom-text-secondary)]">{rec.errorDetail || rec.responseSummary}</p>
                        </div>
                        {(rec.status === 'dead_letter' || rec.status === 'failed') && (
                          <button
                            type="button"
                            disabled={!canManage || recoveringReceiptId === rec.id}
                            title={!canManage ? 'Your role cannot recover integrations' : undefined}
                            onClick={async () => {
                              if (!canManage || recoveringReceiptId === rec.id) return;
                              setRecoveringReceiptId(rec.id);
                              try {
                                await recoverFailedIntegration(intg.id, rec.id);
                              } finally {
                                setRecoveringReceiptId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#51E0BE] text-[#071411] hover:bg-[#6ae8ca] whitespace-nowrap shrink-0 disabled:opacity-60"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            {recoveringReceiptId === rec.id ? 'Resuming…' : 'Reconnect Sandbox & Resume'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
