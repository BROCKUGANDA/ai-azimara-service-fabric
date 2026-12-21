import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  GitBranch,
  Info,
  Layers,
  Search,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace, type ProviderRoute } from '../context/WorkspaceContext';
import { isProviderRole } from '../domain/governance';

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  meta: string;
  icon: 'nav' | 'case' | 'client' | 'service' | 'workflow';
  run: () => void;
}

const NAV_ITEMS: Array<{ route: ProviderRoute; label: string; meta: string }> = [
  { route: 'command', label: 'Command Center', meta: 'Executive & operational overview' },
  { route: 'cases', label: 'Case Operations', meta: 'Active service requests & work graph' },
  { route: 'approvals', label: 'Approval Center', meta: 'Hash-locked human authorization queue' },
  { route: 'agents', label: 'Agent Workforce', meta: '9 specialist agents & run logs' },
  { route: 'workflows', label: 'Workflow Studio', meta: 'Visual DAG builder & versioning' },
  { route: 'research', label: 'Research Intelligence', meta: 'Tavily web research & citations' },
  { route: 'evidence', label: 'Evidence Vault', meta: 'Artifacts & 5-layer extraction diff' },
  { route: 'clients', label: 'Clients', meta: 'Enterprise client workspaces' },
  { route: 'catalog', label: 'Service Catalog', meta: 'Templates & pricing estimator' },
  { route: 'engagements', label: 'Engagements', meta: 'Contracts & SLA attainment' },
  { route: 'integrations', label: 'Integrations', meta: 'Composio connectors & recovery' },
  { route: 'analytics', label: 'Service Analytics', meta: 'SLA, volume & throughput' },
  { route: 'economics', label: 'Service Economics', meta: 'Derived cost & margin model' },
  { route: 'knowledge', label: 'Knowledge Center', meta: 'SOPs & operational playbooks' },
  { route: 'audit', label: 'Security & Audit', meta: 'Hash-chained ledger & RBAC matrix' },
  { route: 'admin', label: 'Administration', meta: 'Members & workspace governance' },
  { route: 'settings', label: 'Settings', meta: 'Runtime health & preferences' },
];

export const CommandPalette: React.FC = () => {
  const {
    commandOpen,
    setCommandOpen,
    state,
    activeRole,
    isDemoSession,
    setSurface,
    setProviderRoute,
    openCase,
  } = useWorkspace();
  const canUseProviderConsole = isDemoSession || isProviderRole(activeRole);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [];
    if (canUseProviderConsole) {
      for (const n of NAV_ITEMS) {
        list.push({
          id: `nav-${n.route}`,
          group: 'Navigation',
          label: n.label,
          meta: n.meta,
          icon: 'nav',
          run: () => {
            setSurface('provider');
            setProviderRoute(n.route);
          },
        });
      }
      list.push({
        id: 'nav-portal',
        group: 'Navigation',
        label: 'Enterprise Customer Portal',
        meta: 'Switch to client-scoped porcelain interface',
        icon: 'nav',
        run: () => setSurface('portal'),
      });
    } else {
      list.push({
        id: 'nav-portal-requests',
        group: 'Navigation',
        label: 'My Requests',
        meta: 'Open customer portal requests',
        icon: 'case',
        run: () => setSurface('portal'),
      });
    }
    if (state && canUseProviderConsole) {
      for (const c of state.cases) {
        list.push({
          id: `case-${c.id}`,
          group: 'Cases',
          label: `${c.caseNumber} · ${c.title}`,
          meta: c.status.replace(/_/g, ' '),
          icon: 'case',
          run: () => openCase(c.id, 'provider'),
        });
      }
      for (const cl of state.clients) {
        list.push({
          id: `cli-${cl.id}`,
          group: 'Clients',
          label: cl.name,
          meta: `${cl.industry} · ${cl.region}`,
          icon: 'client',
          run: () => {
            setSurface('provider');
            setProviderRoute('clients');
          },
        });
      }
      for (const s of state.services) {
        list.push({
          id: `svc-${s.id}`,
          group: 'Service Catalog',
          label: s.name,
          meta: s.category,
          icon: 'service',
          run: () => {
            setSurface('provider');
            setProviderRoute('catalog');
          },
        });
      }
      for (const w of state.workflows) {
        list.push({
          id: `wf-${w.id}`,
          group: 'Workflows',
          label: `${w.name} v${w.version}`,
          meta: `${w.nodes.length} nodes · ${w.status}`,
          icon: 'workflow',
          run: () => {
            setSurface('provider');
            setProviderRoute('workflows');
          },
        });
      }
    }
    const q = query.trim().toLowerCase();
    if (!q) return list.slice(0, 14);
    return list
      .filter((it) => it.label.toLowerCase().includes(q) || it.meta.toLowerCase().includes(q) || it.group.toLowerCase().includes(q))
      .slice(0, 16);
  }, [state, query, setSurface, setProviderRoute, openCase, canUseProviderConsole]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!commandOpen) return null;

  const renderIcon = (kind: PaletteItem['icon']) => {
    const cls = 'w-4 h-4 shrink-0 text-[var(--loom-text-muted)]';
    if (kind === 'case') return <FileText className={cls} />;
    if (kind === 'client') return <Users className={cls} />;
    if (kind === 'workflow') return <GitBranch className={cls} />;
    return <Layers className={cls} />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label="Global command palette"
    >
      <button
        type="button"
        aria-label="Close command palette backdrop"
        onClick={() => setCommandOpen(false)}
        className="fixed inset-0 cursor-default"
        tabIndex={-1}
      />
      <div className="relative z-10 w-full max-w-xl border border-[var(--loom-border-strong)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden shadow-2xl">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--loom-border)]">
          <Search className="w-4 h-4 text-[var(--loom-text-muted)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(items.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && items[activeIndex]) {
                e.preventDefault();
                items[activeIndex].run();
                setCommandOpen(false);
              }
            }}
            placeholder="Jump to a case, client, service, workflow, or console module..."
            aria-label="Search workspace commands and records"
            className="w-full bg-transparent text-sm text-[var(--loom-text)] placeholder:text-[var(--loom-text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            aria-label="Close command palette"
            className="p-1 text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto py-1">
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-[var(--loom-text-muted)]">
              No matching cases, modules, or records for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  item.run();
                  setCommandOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                  idx === activeIndex
                    ? 'bg-[var(--loom-elevated)] text-[var(--loom-text)]'
                    : 'text-[var(--loom-text-secondary)] hover:bg-[var(--loom-surface)]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  {renderIcon(item.icon)}
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-[var(--loom-text)] truncate">
                      {item.label}
                    </span>
                    <span className="block text-xs text-[var(--loom-text-muted)] truncate">
                      {item.group} · {item.meta}
                    </span>
                  </span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--loom-text-muted)] shrink-0" />
              </button>
            ))
          )}
        </div>
        <div className="px-4 py-2 border-t border-[var(--loom-border)] bg-[var(--loom-bg)] flex items-center justify-between text-[11px] font-mono text-[var(--loom-text-muted)]">
          <span>Use ↑ ↓ and Enter to navigate</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
};

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useWorkspace();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed top-16 right-4 z-50 flex flex-col gap-2 w-[340px] max-w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.slice(-2).map((t) => {
        const border =
          t.tone === 'success'
            ? 'border-[#51E0BE]/50'
            : t.tone === 'warning'
              ? 'border-[#F0B965]/60'
              : t.tone === 'error'
                ? 'border-[#F07870]/60'
                : 'border-[var(--loom-border-strong)]';
        const iconColor =
          t.tone === 'success'
            ? 'text-[var(--loom-accent)]'
            : t.tone === 'warning'
              ? 'text-[var(--loom-warn)]'
              : t.tone === 'error'
                ? 'text-[var(--loom-danger)]'
                : 'text-[var(--loom-info)]';
        return (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-3 p-3 rounded-md border bg-[var(--loom-foundation)] text-[var(--loom-text)] shadow-lg ${border}`}
          >
            {t.tone === 'success' && <CheckCircle2 className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />}
            {t.tone === 'warning' && <AlertTriangle className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />}
            {t.tone === 'error' && <ShieldAlert className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />}
            {t.tone === 'info' && <Info className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold leading-snug">{t.title}</div>
              {t.detail && (
                <p className="text-xs text-[var(--loom-text-secondary)] mt-0.5 leading-snug break-words">
                  {t.detail}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label={`Dismiss ${t.title}`}
              className="p-0.5 text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const RuntimeErrorBanner: React.FC = () => {
  const { lastError, clearLastError, setExecutionMode } = useWorkspace();
  if (!lastError) return null;

  return (
    <div
      role="alert"
      className="mb-5 flex flex-wrap items-start justify-between gap-3 px-4 py-3 rounded-md border border-[#F07870]/50 bg-[#F07870]/10 text-[var(--loom-text)]"
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <ShieldAlert className="w-4 h-4 text-[var(--loom-danger)] mt-0.5 shrink-0" />
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[var(--loom-danger)]">
            {lastError.title} {lastError.code ? `(${lastError.code})` : ''}
          </div>
          <p className="text-xs text-[var(--loom-text-secondary)] mt-0.5 leading-relaxed break-words">
            {lastError.detail}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            setExecutionMode('simulated_demo');
            clearLastError();
          }}
          className="px-2.5 py-1 text-xs font-medium rounded border border-[var(--loom-border-strong)] text-[var(--loom-text)] hover:bg-[var(--loom-surface)] whitespace-nowrap"
        >
          Use Simulated Demo Mode
        </button>
        <button
          type="button"
          onClick={clearLastError}
          aria-label="Dismiss error banner"
          className="p-1 text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
