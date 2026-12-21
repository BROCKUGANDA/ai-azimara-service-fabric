import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Cpu,
  DollarSign,
  ExternalLink,
  FileArchive,
  FolderKanban,
  GitBranch,
  Globe,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Plug,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  UserCog,
  X,
} from 'lucide-react';
import { useWorkspace, type ProviderRoute } from '../context/WorkspaceContext';
import { useAdaptive } from '../context/AdaptiveContext';
import { SignalLoomLogo } from './SignalLoomLogo';
import { RuntimeErrorBanner } from './CommandPalette';
import { CommandCenterView } from './CommandCenterView';
import { CaseOperationsView } from './CaseOperationsView';
import { ApprovalCenterView, AuditAndSecurityView, EvidenceVaultView } from './GovernanceViews';
import { AgentWorkforceView, IntegrationsView, ResearchIntelligenceView } from './IntelligenceAndOpsViews';
import { WorkflowStudioView } from './WorkflowStudioView';
import {
  AdminAndSettingsView,
  ClientsView,
  EngagementsView,
  KnowledgeCenterView,
  ServiceAnalyticsView,
  ServiceCatalogView,
  ServiceEconomicsView,
} from './CommerceViews';
import { ROLE_LABELS } from '../domain/governance';
import type { UserRole } from '../domain/types';

interface NavGroup {
  label: string;
  items: Array<{ id: ProviderRoute; label: string; Icon: React.FC<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { id: 'command', label: 'Command Center', Icon: Activity },
      { id: 'cases', label: 'Case Operations', Icon: FolderKanban },
      { id: 'approvals', label: 'Approval Center', Icon: ShieldCheck },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { id: 'agents', label: 'Agent Workforce', Icon: Cpu },
      { id: 'workflows', label: 'Workflow Studio', Icon: GitBranch },
      { id: 'research', label: 'Research Intel', Icon: Globe },
      { id: 'evidence', label: 'Evidence Vault', Icon: FileArchive },
    ],
  },
  {
    label: 'Commerce',
    items: [
      { id: 'clients', label: 'Clients', Icon: Building2 },
      { id: 'catalog', label: 'Service Catalog', Icon: Briefcase },
      { id: 'engagements', label: 'Engagements', Icon: SlidersHorizontal },
      { id: 'integrations', label: 'Integrations', Icon: Plug },
    ],
  },
  {
    label: 'Assurance',
    items: [
      { id: 'analytics', label: 'Service Analytics', Icon: BarChart3 },
      { id: 'economics', label: 'Service Economics', Icon: DollarSign },
      { id: 'knowledge', label: 'Knowledge Center', Icon: BookOpen },
      { id: 'audit', label: 'Security & Audit', Icon: ShieldCheck },
      { id: 'admin', label: 'Administration', Icon: UserCog },
      { id: 'settings', label: 'Settings', Icon: Settings },
    ],
  },
];

export const ProviderShell: React.FC = () => {
  const {
    state,
    user,
    isDemoSession,
    activeRole,
    setDemoRole,
    executionMode,
    setExecutionMode,
    consoleTheme,
    setConsoleTheme,
    providerRoute,
    setProviderRoute,
    setSurface,
    setSelectedCaseId,
    setCommandOpen,
    handleGoogleSignIn,
    handleSignOut,
  } = useWorkspace();

  const {
    meta: adaptiveMeta,
    posture,
    lockedPosture,
    signalCount,
    setDrawerOpen,
  } = useAdaptive();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const pendingApprovals = state?.approvals.filter((a) => a.status === 'pending').length ?? 0;
  const allNavItems = NAV_GROUPS.flatMap((g) => g.items);
  const showQuickFocus = posture !== 'executive_brief' || lockedPosture !== null || signalCount >= 3;
  const quickFocusItems = adaptiveMeta.priorityRoutes
    .map((id) => allNavItems.find((item) => item.id === id))
    .filter((item): item is NavGroup['items'][number] => Boolean(item));

  const navigate = (route: ProviderRoute) => {
    if (route !== 'cases') {
      // Keep selectedCaseId only when navigating explicitly
    } else {
      setSelectedCaseId(null);
    }
    setProviderRoute(route);
    setMobileNavOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 border-b border-[var(--loom-border)] flex items-center justify-between">
        <button
          type="button"
          onClick={() => setSurface('public')}
          aria-label="Return to AI Azimara public site"
        >
          <SignalLoomLogo variant="primary" tone={consoleTheme} size={24} />
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1 text-[var(--loom-text-muted)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Provider console navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {showQuickFocus && quickFocusItems.length > 0 && (
          <div className="space-y-0.5 pb-4 border-b border-[var(--loom-border)]">
            <div className="px-2.5 pb-1 flex items-center justify-between text-[10px] font-mono text-[var(--loom-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-1.5 h-1.5 rounded-xs shrink-0"
                  style={{ backgroundColor: adaptiveMeta.accentHex }}
                />
                Quick Focus
              </span>
              <span className="truncate max-w-[90px]" style={{ color: adaptiveMeta.accentHex }}>
                {adaptiveMeta.shortLabel}
              </span>
            </div>
            {quickFocusItems.map(({ id, label, Icon }) => {
              const active = providerRoute === id;
              return (
                <button
                  key={`qf-${id}`}
                  type="button"
                  onClick={() => navigate(id)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--loom-elevated)] text-[var(--loom-text)]'
                      : 'text-[var(--loom-text)]/90 hover:bg-[var(--loom-surface)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0 text-[var(--loom-posture-accent)]" />
                    <span className="truncate">{label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-0.5">
            <div className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-wider text-[var(--loom-text-muted)]">
              {group.label}
            </div>
            {group.items.map(({ id, label, Icon }) => {
              const active = providerRoute === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--loom-elevated)] text-[var(--loom-text)]'
                      : 'text-[var(--loom-text-secondary)] hover:bg-[var(--loom-surface)] hover:text-[var(--loom-text)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--loom-accent)]' : 'text-[var(--loom-text-muted)]'}`} />
                    <span className="truncate">{label}</span>
                  </span>
                  {id === 'approvals' && pendingApprovals > 0 && (
                    <span className="font-mono text-[10px] tabular-nums text-[var(--loom-warn)]">
                      {pendingApprovals}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[var(--loom-border)] space-y-2">
        <button
          type="button"
          onClick={() => {
            if (isDemoSession) {
              setDemoRole('client_admin');
            } else {
              setSurface('portal');
            }
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text)] hover:bg-[var(--loom-surface)] whitespace-nowrap"
        >
          <ExternalLink className="w-3.5 h-3.5 text-[var(--loom-info)]" />
          Customer Portal
        </button>
      </div>
    </div>
  );

  const renderMainView = () => {
    switch (providerRoute) {
      case 'command':
        return <CommandCenterView />;
      case 'cases':
        return <CaseOperationsView />;
      case 'approvals':
        return <ApprovalCenterView />;
      case 'evidence':
        return <EvidenceVaultView />;
      case 'audit':
        return <AuditAndSecurityView />;
      case 'agents':
        return <AgentWorkforceView />;
      case 'workflows':
        return <WorkflowStudioView />;
      case 'research':
        return <ResearchIntelligenceView />;
      case 'integrations':
        return <IntegrationsView />;
      case 'clients':
        return <ClientsView />;
      case 'catalog':
        return <ServiceCatalogView />;
      case 'engagements':
        return <EngagementsView />;
      case 'analytics':
        return <ServiceAnalyticsView />;
      case 'economics':
        return <ServiceEconomicsView />;
      case 'knowledge':
        return <KnowledgeCenterView />;
      case 'admin':
        return <AdminAndSettingsView mode="admin" />;
      case 'settings':
        return <AdminAndSettingsView mode="settings" />;
      default:
        return <CommandCenterView />;
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-[var(--loom-text)] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[240px] shrink-0 border-r border-[var(--loom-border)] glass-sidebar adaptive-dim-chrome sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] glass-drawer border-r border-[var(--loom-border)] h-full shadow-2xl">
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            aria-label="Close navigation drawer"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-black/60"
          />
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-14 glass-header px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs text-[var(--loom-text-muted)] bg-[var(--loom-surface)]/70 border border-[var(--loom-border)] rounded-md hover:border-[var(--loom-border-strong)] whitespace-nowrap"
              aria-label="Open command palette"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search workspace…</span>
              <kbd className="hidden md:inline font-mono text-[10px] text-[var(--loom-text-muted)] ml-2">⌘K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={`Adaptive posture: ${adaptiveMeta.label}. Open controls`}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--loom-border)] bg-[var(--loom-surface)]/70 hover:border-[var(--loom-border-strong)] hover:bg-[var(--loom-elevated)]/80 text-[var(--loom-text)] transition-colors whitespace-nowrap shrink-0"
            >
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${adaptiveMeta.accentHex}, ${adaptiveMeta.secondaryHex})`,
                }}
              />
              <span className="hidden sm:inline">{adaptiveMeta.label}</span>
              <span className="sm:hidden">{adaptiveMeta.shortLabel}</span>
              {lockedPosture && <Lock className="w-3 h-3 text-[var(--loom-warn)] shrink-0" />}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Execution mode toggle */}
            <button
              type="button"
              onClick={() => setExecutionMode(executionMode === 'live' ? 'simulated_demo' : 'live')}
              className="px-2.5 py-1.5 text-[11px] font-mono rounded-md border border-[var(--loom-border)] bg-[var(--loom-bg)] hover:bg-[var(--loom-surface)] whitespace-nowrap"
              title="Toggle between Simulated Demo Mode and Live API calls"
            >
              <span className={executionMode === 'live' ? 'text-[var(--loom-accent)]' : 'text-[var(--loom-warn)]'}>
                {executionMode === 'live' ? 'Live API' : 'Simulated'}
              </span>
            </button>

            {/* Demo role switcher */}
            {isDemoSession && (
              <select
                aria-label="Active demo role"
                value={activeRole}
                onChange={(e) => setDemoRole(e.target.value as UserRole)}
                className="hidden md:block bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded-md px-2 py-1.5 text-xs text-[var(--loom-text)]"
              >
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setConsoleTheme(consoleTheme === 'dark' ? 'light' : 'dark')}
              aria-label={consoleTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]"
            >
              {consoleTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--loom-border)] hover:bg-[var(--loom-surface)] whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--loom-border)] hover:bg-[var(--loom-surface)] whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign in</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 lg:px-7 py-6 max-w-[1440px] w-full mx-auto">
          <RuntimeErrorBanner />
          {renderMainView()}
        </main>
      </div>
    </div>
  );
};
