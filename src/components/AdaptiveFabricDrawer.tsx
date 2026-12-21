import React, { useEffect } from 'react';
import {
  Activity,
  AlertCircle,
  Check,
  Cpu,
  GitBranch,
  Lock,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Unlock,
  Undo2,
  X,
} from 'lucide-react';
import { useAdaptive } from '../context/AdaptiveContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { POSTURE_META, POSTURE_ORDER, type DemoPatternPreset } from '../domain/adaptiveBehavior';

const DEMO_PATTERNS: Array<{ id: DemoPatternPreset; label: string; hint: string }> = [
  { id: 'triage_spike', label: 'Triage spike', hint: 'Failed case + rapid switching' },
  { id: 'audit_review', label: 'Audit review', hint: 'Approvals + evidence + guard' },
  { id: 'deep_case', label: 'Deep case study', hint: 'Graph + research dwell' },
  { id: 'workflow_design', label: 'Workflow design', hint: 'Studio + agent editing' },
];

export const AdaptiveFabricDrawer: React.FC = () => {
  const {
    posture,
    meta,
    autoAdapt,
    setAutoAdapt,
    ambientWebgl,
    setAmbientWebgl,
    lockedPosture,
    lockPosture,
    events,
    signalCount,
    eventsPerMinute,
    reasons,
    proposal,
    appliedProposal,
    proposalBusy,
    applyWorkflowProposal,
    undoWorkflowProposal,
    dismissProposal,
    drawerOpen,
    setDrawerOpen,
    replayPattern,
    resetAdaptation,
    nebiusSynthesis,
    synthesizing,
    synthesisError,
    runNebiusSynthesis,
  } = useAdaptive();

  const { setProviderRoute, setSurface, runtime } = useWorkspace();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, setDrawerOpen]);

  if (!drawerOpen) return null;

  const recentEvents = [...events].reverse().slice(0, 6);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Adaptive Loom controls"
    >
      <button
        type="button"
        aria-label="Close Adaptive Loom panel"
        onClick={() => setDrawerOpen(false)}
        className="flex-1 bg-black/50 transition-opacity"
      />

      <aside className="w-full max-w-[440px] h-full glass-drawer border-l border-[var(--loom-border-strong)] flex flex-col overflow-hidden text-[var(--loom-text)]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--loom-border)] flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-[var(--loom-text-muted)]">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--loom-posture-accent)]" />
              <span>Adaptive Loom</span>
              <span aria-hidden="true">·</span>
              <span>{nebiusSynthesis ? 'Nebius live' : 'Local engine'}</span>
            </div>
            <h2 className="text-base font-semibold mt-1">{meta.label}</h2>
            <p className="text-xs text-[var(--loom-text-secondary)] mt-0.5 leading-relaxed">
              {nebiusSynthesis ? nebiusSynthesis.uiRecommendation : meta.tagline}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close panel"
            className="p-1.5 rounded-md text-[var(--loom-text-muted)] hover:text-[var(--loom-text)] hover:bg-[var(--loom-elevated)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Controls row */}
          <section className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-md border border-[var(--loom-border)] bg-[var(--loom-bg)]/70">
              <button
                type="button"
                onClick={() => {
                  setAutoAdapt(true);
                  if (lockedPosture) lockPosture(null);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  autoAdapt && !lockedPosture
                    ? 'bg-[var(--loom-elevated)] text-[var(--loom-text)]'
                    : 'text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]'
                }`}
              >
                Auto-adapt on
              </button>
              <button
                type="button"
                onClick={() => setAutoAdapt(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  !autoAdapt
                    ? 'bg-[var(--loom-elevated)] text-[var(--loom-text)]'
                    : 'text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]'
                }`}
              >
                Paused
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAmbientWebgl(!ambientWebgl)}
                className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text-secondary)] hover:text-[var(--loom-text)] hover:bg-[var(--loom-elevated)]/60 transition-colors whitespace-nowrap"
              >
                {ambientWebgl ? '3D backdrop: On' : '3D backdrop: Off'}
              </button>
              <button
                type="button"
                onClick={resetAdaptation}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text-secondary)] hover:text-[var(--loom-text)] hover:bg-[var(--loom-elevated)]/60 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </section>

          {/* Session metrics (strictly observed counts, tabular-nums) */}
          <section className="grid grid-cols-3 border border-[var(--loom-border)] rounded-lg divide-x divide-[var(--loom-border)] bg-[var(--loom-surface)]/55">
            <div className="px-3 py-2.5">
              <div className="text-[11px] text-[var(--loom-text-muted)]">Signals (5m)</div>
              <div className="font-mono text-base font-semibold tabular-nums mt-0.5">{signalCount}</div>
            </div>
            <div className="px-3 py-2.5">
              <div className="text-[11px] text-[var(--loom-text-muted)]">Pace / min</div>
              <div className="font-mono text-base font-semibold tabular-nums mt-0.5">{eventsPerMinute}</div>
            </div>
            <div className="px-3 py-2.5">
              <div className="text-[11px] text-[var(--loom-text-muted)]">Density</div>
              <div className="font-mono text-sm font-semibold capitalize mt-1">{meta.density}</div>
            </div>
          </section>

          {/* Observed rationale */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-[var(--loom-text)]">Why this posture is active</h3>
            {lockedPosture ? (
              <div className="flex items-center justify-between gap-3 py-2 text-xs text-[var(--loom-text-secondary)] border-y border-[var(--loom-border)]">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[var(--loom-warn)]" />
                  Manually locked to {meta.label}.
                </span>
                <button
                  type="button"
                  onClick={() => lockPosture(null)}
                  className="inline-flex items-center gap-1 text-[var(--loom-accent)] hover:underline whitespace-nowrap"
                >
                  <Unlock className="w-3 h-3" />
                  Unlock
                </button>
              </div>
            ) : reasons.length === 0 ? (
              <p className="text-xs text-[var(--loom-text-muted)] leading-relaxed">
                Navigate between cases, approvals, workflows, or economics—or replay a sample behavior pattern below—to watch the interface and workflow adapt in real time.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-[var(--loom-text-secondary)]">
                {reasons.map((r) => (
                  <li key={r.signal} className="flex items-center gap-2">
                    <span
                      className="w-1.5 h-1.5 rounded-sm shrink-0"
                      style={{ backgroundColor: meta.accentHex }}
                    />
                    <span>{r.summary}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-2 space-y-1">
              <div className="text-[11px] font-medium text-[var(--loom-text-muted)]">Active interface changes</div>
              <ul className="space-y-1 text-xs text-[var(--loom-text-secondary)]">
                {meta.adaptations.map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-[var(--loom-accent)] shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Posture selector / lock */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[var(--loom-text)]">Switch or lock posture</h3>
              <span className="text-[11px] text-[var(--loom-text-muted)]">Instant preview</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {POSTURE_ORDER.map((id) => {
                const item = POSTURE_META[id];
                const isActive = posture === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => lockPosture(lockedPosture === id ? null : id)}
                    className={`w-full text-left px-3 py-2.5 rounded-md border transition-colors flex items-center justify-between gap-3 ${
                      isActive
                        ? 'border-[var(--loom-border-strong)] bg-[var(--loom-elevated)]/80 text-[var(--loom-text)]'
                        : 'border-[var(--loom-border)] bg-[var(--loom-surface)]/40 text-[var(--loom-text-secondary)] hover:bg-[var(--loom-surface)]/80 hover:text-[var(--loom-text)]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${item.accentHex}, ${item.secondaryHex})`,
                        }}
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold truncate">{item.label}</span>
                        <span className="block text-[11px] text-[var(--loom-text-muted)] truncate">
                          {item.density === 'compact' ? 'Compact queue-first' : item.focusChrome ? 'Low-distraction focus' : 'Balanced workspace'}
                        </span>
                      </span>
                    </span>
                    <span className="text-[11px] font-mono text-[var(--loom-text-muted)] whitespace-nowrap">
                      {lockedPosture === id ? 'Locked' : isActive ? 'Active' : 'Preview'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Demo signal replay */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[var(--loom-text)]">Demo signal replay</h3>
              <span className="text-[11px] font-mono text-[var(--loom-warn)]">Simulated demo</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_PATTERNS.map((pat) => (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() => replayPattern(pat.id)}
                  className="text-left px-3 py-2 rounded-md border border-[var(--loom-border)] bg-[var(--loom-surface)]/45 hover:bg-[var(--loom-elevated)]/70 hover:border-[var(--loom-border-strong)] transition-colors"
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--loom-text)]">
                    <Play className="w-3 h-3 text-[var(--loom-posture-accent)] shrink-0" />
                    <span className="truncate">{pat.label}</span>
                  </div>
                  <div className="text-[11px] text-[var(--loom-text-muted)] truncate mt-0.5">{pat.hint}</div>
                </button>
              ))}
            </div>
          </section>

          {/* Dynamic Workflow Adaptation Proposal */}
          <section className="space-y-2.5 pt-2 border-t border-[var(--loom-border)]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[var(--loom-text)] inline-flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-[var(--loom-accent)]" />
                Workflow adaptation
              </h3>
              <span className="text-[11px] font-mono text-[var(--loom-text-muted)]">
                {proposal?.source === 'nebius_live' ? 'Nebius VL' : 'Reversible draft'}
              </span>
            </div>

            {appliedProposal ? (
              <div className="p-3.5 rounded-lg border border-[var(--loom-border-strong)] bg-[var(--loom-surface)]/65 space-y-2.5">
                <div className="text-xs font-semibold text-[var(--loom-accent)]">
                  Applied to workflow draft: {appliedProposal.label}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSurface('provider');
                      setProviderRoute('workflows');
                      setDrawerOpen(false);
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-md bg-[var(--loom-elevated)] text-[var(--loom-text)] hover:opacity-90 whitespace-nowrap"
                  >
                    Inspect in Workflow Studio
                  </button>
                  <button
                    type="button"
                    disabled={proposalBusy}
                    onClick={() => void undoWorkflowProposal()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text-secondary)] hover:text-[var(--loom-text)] whitespace-nowrap disabled:opacity-60"
                  >
                    <Undo2 className="w-3 h-3" />
                    {proposalBusy ? 'Working…' : 'Undo'}
                  </button>
                </div>
              </div>
            ) : proposal ? (
              <div className="p-3.5 rounded-lg border border-[var(--loom-border)] bg-[var(--loom-surface)]/65 space-y-2.5">
                <div className="text-xs font-semibold text-[var(--loom-text)]">{proposal.title}</div>
                <p className="text-xs text-[var(--loom-text-secondary)] leading-relaxed">{proposal.rationale}</p>
                <div className="text-[11px] font-mono text-[var(--loom-text-muted)]">
                  Insert: <span className="text-[var(--loom-text)]">{proposal.nodeLabel}</span> ({proposal.nodeKind.replace(/_/g, ' ')})
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={proposalBusy}
                    onClick={() => void applyWorkflowProposal()}
                    className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[var(--loom-accent)] text-[var(--loom-accent-ink)] hover:opacity-95 transition-opacity whitespace-nowrap disabled:opacity-60"
                  >
                    {proposalBusy ? 'Applying…' : 'Apply to Workflow'}
                  </button>
                  <button
                    type="button"
                    onClick={dismissProposal}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text-secondary)] hover:text-[var(--loom-text)] whitespace-nowrap"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--loom-text-muted)]">
                The current workflow already contains this posture’s recommended checkpoint.
              </p>
            )}

            {/* Live Nebius VL synthesis button */}
            <div className="pt-1 space-y-2">
              <button
                type="button"
                disabled={synthesizing}
                onClick={() => void runNebiusSynthesis()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md border border-[var(--loom-border-strong)] bg-[var(--loom-surface)]/55 hover:bg-[var(--loom-elevated)]/80 text-[var(--loom-text)] disabled:opacity-60 transition-colors"
              >
                <Cpu className="w-3.5 h-3.5 text-[var(--loom-info)]" />
                {synthesizing
                  ? 'Synthesizing via Nebius VL…'
                  : 'Deepen proposal with Nebius VL'}
              </button>
              <div className="text-[11px] text-[var(--loom-text-muted)] font-mono">
                {runtime.nebiusConfigured
                  ? `Model: ${runtime.nebiusModelId}`
                  : 'Requires sign-in & NEBIUS_API_KEY for live synthesis (no fallback).'}
              </div>
              {synthesisError && (
                <div className="p-2.5 rounded-md border border-[var(--loom-warn)]/40 bg-[var(--loom-warn)]/10 text-xs text-[var(--loom-text)] flex items-start gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-[var(--loom-warn)] shrink-0 mt-0.5" />
                  <span>{synthesisError}</span>
                </div>
              )}
            </div>
          </section>

          {/* Recent in-memory events */}
          <section className="space-y-2 pt-2 border-t border-[var(--loom-border)]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[var(--loom-text)] inline-flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[var(--loom-text-muted)]" />
                Recent session signals
              </h3>
              <span className="text-[11px] text-[var(--loom-text-muted)]">In-memory only</span>
            </div>
            {recentEvents.length === 0 ? (
              <p className="text-xs text-[var(--loom-text-muted)]">No interactions recorded yet in this session.</p>
            ) : (
              <ul className="divide-y divide-[var(--loom-border)] text-xs">
                {recentEvents.map((ev) => (
                  <li key={ev.id} className="py-1.5 flex items-center justify-between gap-3">
                    <span className="text-[var(--loom-text-secondary)] truncate">{ev.label}</span>
                    <span className="font-mono text-[10px] tabular-nums text-[var(--loom-text-muted)] shrink-0">
                      {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[11px] text-[var(--loom-text-muted)] leading-relaxed pt-1">
              Privacy note: only route visits, interaction rhythm, and workflow actions are analyzed in browser memory. Keystrokes and form text are never captured.
            </p>
          </section>
        </div>
      </aside>
    </div>
  );
};
