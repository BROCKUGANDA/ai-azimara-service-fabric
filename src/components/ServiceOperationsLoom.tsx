import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Layers, Table2 } from 'lucide-react';
import type { FullWorkspaceState } from '../data/seedData';
import type { ProviderRoute } from '../context/WorkspaceContext';

interface Props {
  state: FullWorkspaceState;
  onSelectCase: (caseId: string) => void;
  onNavigate: (route: ProviderRoute) => void;
}

interface LoomNode {
  id: string;
  col: number;
  label: string;
  sublabel: string;
  tone: 'mint' | 'blue' | 'amber' | 'coral' | 'mist';
  action: () => void;
}

/**
 * Interactive 2.5D Isometric Service Operations Loom (with accessible 2D Matrix toggle).
 * Visualizes live connections across Clients -> Services -> Active Cases -> AI Agents -> Integrations.
 * Pure SVG geometry: sharp on Retina, GPU-lightweight, zero WebGL stall, keyboard-accessible.
 */
export const ServiceOperationsLoom: React.FC<Props> = ({ state, onSelectCase, onNavigate }) => {
  const [viewMode, setViewMode] = useState<'loom' | 'matrix'>('loom');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const columns = [
    { idx: 0, title: 'Clients', x: 110, yOffset: 30 },
    { idx: 1, title: 'Services', x: 325, yOffset: 10 },
    { idx: 2, title: 'Active Cases', x: 545, yOffset: 24 },
    { idx: 3, title: 'Agent Workforce', x: 765, yOffset: 8 },
    { idx: 4, title: 'Integrations', x: 970, yOffset: 26 },
  ];

  const { nodes, links } = useMemo(() => {
    const list: LoomNode[] = [];
    const edgeList: Array<{ from: string; to: string; tone: LoomNode['tone'] }> = [];

    const topClients = state.clients.slice(0, 3);
    topClients.forEach((c) => {
      list.push({
        id: `cli:${c.id}`,
        col: 0,
        label: c.name.replace(' Global Logistics', '').replace(' BioDiagnostics', '').replace(' Grid Systems', ''),
        sublabel: `${c.region.split(',')[0]}`,
        tone: c.health === 'healthy' ? 'mint' : c.health === 'attention' ? 'amber' : 'coral',
        action: () => onNavigate('clients'),
      });
    });

    const topServices = state.services.slice(0, 4);
    const shortSvc = (name: string) =>
      name
        .split(' & ')[0]
        .replace('Enterprise ', '')
        .replace(' Infrastructure', '')
        .replace('Service Management', 'Service Mgmt')
        .replace('Security Assessment', 'Security Audit')
        .replace(/^Security Audit.+/, 'Security Audit');
    topServices.forEach((s) => {
      list.push({
        id: `svc:${s.id}`,
        col: 1,
        label: shortSvc(s.name),
        sublabel: s.category.split(' ')[0],
        tone: 'blue',
        action: () => onNavigate('catalog'),
      });
    });

    const activeCases = state.cases.filter((c) => c.status !== 'CLOSED').slice(0, 4);
    const shortStatus = (st: string) =>
      st
        .replace('INFORMATION_REQUIRED', 'info required')
        .replace('AWAITING_CUSTOMER_ACCEPTANCE', 'awaiting sign-off')
        .replace('AWAITING_APPROVAL', 'awaiting approval')
        .replace(/_/g, ' ')
        .toLowerCase();
    activeCases.forEach((c) => {
      list.push({
        id: `case:${c.id}`,
        col: 2,
        label: c.caseNumber,
        sublabel: shortStatus(c.status),
        tone:
          c.status === 'FAILED' || c.status === 'ESCALATED'
            ? 'coral'
            : c.status === 'AWAITING_APPROVAL' || c.status === 'INFORMATION_REQUIRED'
              ? 'amber'
              : 'mint',
        action: () => onSelectCase(c.id),
      });
    });

    const keyAgents = [
      { id: 'document_intelligence', label: 'Doc Intelligence', sub: 'Nemotron VL', tone: 'blue' as const },
      { id: 'research', label: 'Research Agent', sub: 'Tavily web', tone: 'blue' as const },
      { id: 'policy_analyst', label: 'Policy Analyst', sub: 'SOP mapping', tone: 'mint' as const },
      { id: 'execution', label: 'Execution Agent', sub: 'Approval-gated', tone: 'amber' as const },
    ];
    keyAgents.forEach((a) => {
      list.push({
        id: `ag:${a.id}`,
        col: 3,
        label: a.label,
        sublabel: a.sub,
        tone: a.tone,
        action: () => onNavigate('agents'),
      });
    });

    const keyInts = state.integrations.slice(0, 3);
    keyInts.forEach((i) => {
      list.push({
        id: `int:${i.id}`,
        col: 4,
        label: i.name,
        sublabel: i.connectionStatus === 'sandbox_simulated' ? 'sandbox' : i.connectionStatus.replace('_', ' '),
        tone:
          i.connectionStatus === 'connected' || i.connectionStatus === 'sandbox_simulated'
            ? 'mint'
            : i.connectionStatus === 'expired' || i.connectionStatus === 'error'
              ? 'coral'
              : 'mist',
        action: () => onNavigate('integrations'),
      });
    });

    // Build relational weave links
    const idSet = new Set(list.map((n) => n.id));
    topClients.forEach((c) => {
      c.subscribedServiceIds.forEach((sid) => {
        if (idSet.has(`svc:${sid}`)) {
          edgeList.push({ from: `cli:${c.id}`, to: `svc:${sid}`, tone: 'blue' });
        }
      });
    });
    activeCases.forEach((c) => {
      if (idSet.has(`svc:${c.serviceId}`)) {
        edgeList.push({
          from: `svc:${c.serviceId}`,
          to: `case:${c.id}`,
          tone: c.status === 'FAILED' ? 'coral' : c.status === 'AWAITING_APPROVAL' ? 'amber' : 'mint',
        });
      }
      if (c.id === 'case-nordgrid') {
        edgeList.push({ from: `case:${c.id}`, to: 'ag:document_intelligence', tone: 'blue' });
        edgeList.push({ from: `case:${c.id}`, to: 'ag:research', tone: 'blue' });
        edgeList.push({ from: `case:${c.id}`, to: 'ag:policy_analyst', tone: 'mint' });
      } else if (c.id === 'case-kestrel-iam') {
        edgeList.push({ from: `case:${c.id}`, to: 'ag:execution', tone: 'coral' });
      } else {
        edgeList.push({ from: `case:${c.id}`, to: 'ag:document_intelligence', tone: 'mist' });
      }
    });
    edgeList.push({ from: 'ag:execution', to: 'int:int-jira', tone: 'amber' });
    edgeList.push({ from: 'ag:execution', to: 'int:int-slack', tone: 'mist' });
    edgeList.push({ from: 'ag:execution', to: 'int:int-pagerduty', tone: 'coral' });

    return { nodes: list, links: edgeList };
  }, [state, onNavigate, onSelectCase]);

  const coords = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    columns.forEach((col) => {
      const colNodes = nodes.filter((n) => n.col === col.idx);
      const spacing = 260 / Math.max(1, colNodes.length);
      colNodes.forEach((n, i) => {
        map.set(n.id, {
          x: col.x,
          y: 70 + col.yOffset + i * spacing,
        });
      });
    });
    return map;
  }, [nodes]);

  const strokeColor = (tone: LoomNode['tone']) => {
    if (tone === 'mint') return '#51E0BE';
    if (tone === 'blue') return '#83AFFF';
    if (tone === 'amber') return '#F0B965';
    if (tone === 'coral') return '#F07870';
    return '#6E8287';
  };

  const isConnected = (id: string) => {
    if (!hoveredId) return true;
    if (hoveredId === id) return true;
    return links.some((l) => (l.from === hoveredId && l.to === id) || (l.to === hoveredId && l.from === id));
  };

  return (
    <section
      aria-label="Service Operations Map"
      className="glass-panel border border-[var(--loom-border)] rounded-xl overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-[var(--loom-border)]">
        <div>
          <h2 className="text-sm font-semibold text-[var(--loom-text)]">Service Operations Loom</h2>
          <p className="text-xs text-[var(--loom-text-muted)]">
            Live topology from client organizations through services, active cases, specialist agents, and connectors. Click any node to drill down.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-0.5 border border-[var(--loom-border)] rounded-md bg-[var(--loom-bg)]">
          <button
            type="button"
            onClick={() => setViewMode('loom')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              viewMode === 'loom'
                ? 'bg-[var(--loom-elevated)] text-[var(--loom-text)]'
                : 'text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Topology
          </button>
          <button
            type="button"
            onClick={() => setViewMode('matrix')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              viewMode === 'matrix'
                ? 'bg-[var(--loom-elevated)] text-[var(--loom-text)]'
                : 'text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            Matrix
          </button>
        </div>
      </div>

      {viewMode === 'loom' ? (
        <div className="relative w-full overflow-x-auto loom-grid-bg bg-[#050C12]/72">
          <svg
            viewBox="0 0 1080 390"
            className="w-full min-w-[760px] h-[340px] block select-none"
            role="img"
            aria-label="Interactive network connecting clients, services, active cases, agents, and integrations"
          >
            <defs>
              <linearGradient id="loomPlaneGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#172630" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#090F14" stopOpacity="0.08" />
              </linearGradient>
            </defs>

            {/* 2.5D isometric architectural lane planes */}
            {columns.map((col) => (
              <g key={col.idx}>
                <polygon
                  points={`${col.x - 74},${36 + col.yOffset * 0.4} ${col.x + 88},${28 + col.yOffset * 0.4} ${col.x + 76},364 ${col.x - 86},372`}
                  fill="url(#loomPlaneGrad)"
                  stroke="rgba(154,173,176,0.12)"
                  strokeWidth="1"
                />
                <text
                  x={col.x - 62}
                  y={22}
                  fill="#8FA3A7"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="500"
                >
                  {col.title}
                </text>
              </g>
            ))}

            {/* Woven bezier flow lines */}
            {links.map((l, idx) => {
              const a = coords.get(l.from);
              const b = coords.get(l.to);
              if (!a || !b) return null;
              const active = !hoveredId || hoveredId === l.from || hoveredId === l.to;
              const midX = (a.x + b.x) / 2;
              return (
                <path
                  key={`${l.from}-${l.to}-${idx}`}
                  d={`M ${a.x + 68} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x - 70} ${b.y}`}
                  fill="none"
                  stroke={strokeColor(l.tone)}
                  strokeWidth={active && hoveredId ? 2 : 1.25}
                  strokeOpacity={active ? (hoveredId ? 0.92 : 0.42) : 0.08}
                  style={{ transition: 'stroke-opacity 180ms ease, stroke-width 180ms ease' }}
                />
              );
            })}

            {/* Interactive nodes */}
            {nodes.map((n) => {
              const pos = coords.get(n.id);
              if (!pos) return null;
              const lit = isConnected(n.id);
              const accent = strokeColor(n.tone);
              return (
                <g
                  key={n.id}
                  transform={`translate(${pos.x - 70}, ${pos.y - 22})`}
                  onMouseEnter={() => setHoveredId(n.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={n.action}
                  role="button"
                  tabIndex={0}
                  aria-label={`${n.label}: ${n.sublabel}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      n.action();
                    }
                  }}
                  style={{ cursor: 'pointer', opacity: lit ? 1 : 0.28, transition: 'opacity 180ms ease' }}
                >
                  {/* Subtle 2.5D bevel base */}
                  <rect x="2" y="4" width="138" height="44" rx="4" fill="#090F14" fillOpacity="0.65" />
                  <rect
                    x="0"
                    y="0"
                    width="138"
                    height="44"
                    rx="4"
                    fill="#14212B"
                    stroke={hoveredId === n.id ? accent : 'rgba(154,173,176,0.28)'}
                    strokeWidth={hoveredId === n.id ? 1.5 : 1}
                  />
                  {/* Anchor pins */}
                  <rect x="-2" y="19" width="4" height="6" fill={accent} />
                  <rect x="136" y="19" width="4" height="6" fill={accent} />
                  <text
                    x="12"
                    y="19"
                    fill="#EFF2ED"
                    fontSize="11.5"
                    fontWeight="600"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {n.label.slice(0, 17)}
                  </text>
                  <text
                    x="12"
                    y="34"
                    fill={accent}
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {n.sublabel.slice(0, 19)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--loom-border)] text-[var(--loom-text-muted)] font-mono">
                <th className="py-2.5 px-4 font-medium">Case</th>
                <th className="py-2.5 px-4 font-medium">Client</th>
                <th className="py-2.5 px-4 font-medium">Service</th>
                <th className="py-2.5 px-4 font-medium">Stage</th>
                <th className="py-2.5 px-4 font-medium text-right">Workflow</th>
              </tr>
            </thead>
            <tbody>
              {state.cases.map((c) => {
                const cli = state.clients.find((cl) => cl.id === c.clientOrgId);
                const svc = state.services.find((s) => s.id === c.serviceId);
                return (
                  <tr
                    key={c.id}
                    className="border-b border-[var(--loom-border)] last:border-b-0 hover:bg-[var(--loom-surface)] transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectCase(c.id)}
                        className="inline-flex items-center gap-1 font-mono text-[var(--loom-accent)] hover:underline"
                      >
                        {c.caseNumber}
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-[var(--loom-text)]">{cli?.name}</td>
                    <td className="py-2.5 px-4 text-[var(--loom-text-secondary)]">{svc?.name}</td>
                    <td className="py-2.5 px-4 text-[var(--loom-text-secondary)]">{c.status.replace(/_/g, ' ')}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[var(--loom-text-muted)]">
                      v{c.workflowVersion}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
