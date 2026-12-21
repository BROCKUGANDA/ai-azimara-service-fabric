import React, { useMemo, useState } from 'react';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { CheckCircle2, Lock, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import type { EpistemicState, WorkGraphEdge, WorkGraphNode } from '../domain/types';
import { EPISTEMIC_LABELS, EPISTEMIC_RANK } from '../domain/graphAndPricing';
import { EpistemicIndicator } from './EpistemicBadge';

const TIER_BORDER: Record<EpistemicState, string> = {
  INFORMATION_RECEIVED: 'border-[#6E8287]/60',
  INFORMATION_EXTRACTED: 'border-[#83AFFF]/65',
  AI_INTERPRETATION: 'border-[#F0B965]/75',
  VERIFIED_INFORMATION: 'border-[#51E0BE]/80',
  HUMAN_APPROVED_DECISION: 'border-[#51E0BE]',
  EXECUTED_OPERATION: 'border-[#83AFFF]',
  INDEPENDENTLY_VERIFIED_OUTCOME: 'border-[#51E0BE]',
};

type WorkFlowNodeData = {
  record: WorkGraphNode;
  selectedId: string | null;
};

const WorkGraphCardNode: React.FC<NodeProps<Node<WorkFlowNodeData>>> = ({ data }) => {
  const { record, selectedId } = data;
  const isSelected = selectedId === record.id;
  return (
    <div
      className={`w-[224px] rounded-md border bg-[#14212B] text-[#EFF2ED] px-3 py-2.5 transition-colors ${
        TIER_BORDER[record.epistemicState]
      } ${isSelected ? 'ring-2 ring-[#51E0BE] bg-[#1D2F3B]' : 'hover:bg-[#1A2A36]'}`}
    >
      <Handle type="target" position={Position.Left} className="!w-2 !h-2 !bg-[#83AFFF] !border-none" />
      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#8FA3A7] mb-1">
        <span className="truncate">{record.nodeType.replace(/_/g, ' ')}</span>
        <span className="tabular-nums">T{EPISTEMIC_RANK[record.epistemicState]}/7</span>
      </div>
      <div className="text-xs font-semibold text-[#EFF2ED] truncate mb-1">{record.label}</div>
      <p className="text-[11px] text-[#B4C4C7] line-clamp-2 leading-snug mb-2">{record.summary}</p>
      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
        <EpistemicIndicator state={record.epistemicState} compact />
      </div>
      <Handle type="source" position={Position.Right} className="!w-2 !h-2 !bg-[#51E0BE] !border-none" />
    </div>
  );
};

const nodeTypes = { workNode: WorkGraphCardNode };

interface Props {
  caseNumber: string;
  nodes: WorkGraphNode[];
  edges: WorkGraphEdge[];
  onVerifyNode: (nodeId: string, actorKind?: 'human' | 'agent') => Promise<boolean>;
  canVerify: boolean;
}

export const VerifiedWorkGraph: React.FC<Props> = ({
  caseNumber,
  nodes,
  edges,
  onVerifyNode,
  canVerify,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(nodes.find((n) => n.epistemicState === 'AI_INTERPRETATION')?.id ?? nodes[0]?.id ?? null);
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [verifying, setVerifying] = useState(false);

  const filteredNodes = useMemo(() => {
    if (tierFilter === 'all') return nodes;
    return nodes.filter((n) => n.epistemicState === tierFilter);
  }, [nodes, tierFilter]);

  const rfNodes: Node<WorkFlowNodeData>[] = useMemo(
    () =>
      filteredNodes.map((n) => ({
        id: n.id,
        type: 'workNode',
        position: n.position,
        data: { record: n, selectedId },
      })),
    [filteredNodes, selectedId],
  );

  const visibleIds = new Set(filteredNodes.map((n) => n.id));
  const rfEdges: Edge[] = useMemo(
    () =>
      edges
        .filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target))
        .map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.relation.replace(/_/g, ' '),
          type: 'smoothstep',
          style: {
            stroke:
              e.relation === 'requires_approval'
                ? '#F0B965'
                : e.relation === 'verified_by' || e.relation === 'authorized'
                  ? '#51E0BE'
                  : '#6E8287',
            strokeWidth: 1.5,
          },
          labelStyle: { fill: '#9AADB0', fontSize: 10, fontFamily: 'IBM Plex Mono, monospace' },
          labelBgStyle: { fill: '#090F14', fillOpacity: 0.85 },
          markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: '#8FA3A7' },
        })),
    [edges, visibleIds],
  );

  const selectedNode = nodes.find((n) => n.id === selectedId) ?? null;

  return (
    <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--loom-border)]">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[var(--loom-text)]">
            Verified Service Work Graph · {caseNumber}
          </h3>
          <p className="text-xs text-[var(--loom-text-muted)]">
            Every node separates raw intake and AI interpretation (T1–T3) from human-verified facts and outcomes (T4–T7).
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-[var(--loom-text-muted)]">
          <span>Trust tier</span>
          <select
            aria-label="Filter work graph by epistemic trust tier"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1 text-xs text-[var(--loom-text)]"
          >
            <option value="all">All tiers ({nodes.length})</option>
            {(Object.keys(EPISTEMIC_LABELS) as EpistemicState[]).map((tier) => (
              <option key={tier} value={tier}>
                T{EPISTEMIC_RANK[tier]} · {EPISTEMIC_LABELS[tier]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Main split: Graph canvas + Node inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px]">
        <div className="h-[480px] bg-[#090F14] relative" data-testid="verified-work-graph">
          {nodes.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-[#8FA3A7]">
              No work graph nodes recorded for this case yet.
            </div>
          ) : (
            <ReactFlow
              nodes={rfNodes}
              edges={rfEdges}
              nodeTypes={nodeTypes}
              onNodeClick={(_e, node) => setSelectedId(node.id)}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              minZoom={0.35}
              maxZoom={1.5}
              proOptions={{ hideAttribution: true }}
            >
              <Background color="rgba(154,173,176,0.12)" gap={24} />
              <Controls showInteractive={false} />
              <MiniMap
                nodeColor={(n) => {
                  const rec = (n.data as WorkFlowNodeData).record;
                  if (EPISTEMIC_RANK[rec.epistemicState] >= 4) return '#51E0BE';
                  if (rec.epistemicState === 'AI_INTERPRETATION') return '#F0B965';
                  return '#83AFFF';
                }}
                maskColor="rgba(9,15,20,0.75)"
              />
            </ReactFlow>
          )}
        </div>

        <aside
          aria-label="Selected graph node inspector"
          className="border-t xl:border-t-0 xl:border-l border-[var(--loom-border)] bg-[var(--loom-foundation)] p-4 flex flex-col justify-between gap-4"
        >
          {selectedNode ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[var(--loom-text-muted)]">
                    Tier {EPISTEMIC_RANK[selectedNode.epistemicState]} of 7 · {selectedNode.nodeType.replace(/_/g, ' ')}
                  </div>
                  <h4 className="text-sm font-semibold text-[var(--loom-text)] mt-0.5">{selectedNode.label}</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Close node inspector"
                  className="p-1 text-[var(--loom-text-muted)] hover:text-[var(--loom-text)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="py-2 border-y border-[var(--loom-border)]">
                <EpistemicIndicator state={selectedNode.epistemicState} />
              </div>

              <p className="text-xs text-[var(--loom-text-secondary)] leading-relaxed">{selectedNode.summary}</p>

              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--loom-text-muted)]">Owner</dt>
                  <dd className="text-[var(--loom-text)] font-medium text-right">
                    {selectedNode.owner} ({selectedNode.ownerKind})
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--loom-text-muted)]">Source ref</dt>
                  <dd className="font-mono text-[11px] text-[var(--loom-info)] text-right truncate max-w-[175px]">
                    {selectedNode.sourceRef}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--loom-text-muted)]">Recorded</dt>
                  <dd className="font-mono text-[11px] tabular-nums text-[var(--loom-text-secondary)]">
                    {selectedNode.timestamp.replace('T', ' ').slice(0, 16)} UTC
                  </dd>
                </div>
                {typeof selectedNode.confidence === 'number' && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--loom-text-muted)]">Model confidence</dt>
                    <dd className="font-mono text-[11px] tabular-nums text-[var(--loom-warn)]">
                      {Math.round(selectedNode.confidence * 100)}%
                    </dd>
                  </div>
                )}
                {selectedNode.verifiedBy && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--loom-text-muted)]">Verified by</dt>
                    <dd className="text-[var(--loom-accent)] font-medium text-right">{selectedNode.verifiedBy}</dd>
                  </div>
                )}
              </dl>
            </div>
          ) : (
            <div className="text-xs text-[var(--loom-text-muted)] py-12 text-center">
              Select any node on the canvas to inspect its provenance, owner, source reference, and trust state.
            </div>
          )}

          {selectedNode && EPISTEMIC_RANK[selectedNode.epistemicState] < 4 && (
            <div className="pt-3 border-t border-[var(--loom-border)] space-y-2">
              <button
                type="button"
                disabled={!canVerify || verifying}
                onClick={async () => {
                  if (!canVerify || verifying) return;
                  setVerifying(true);
                  try {
                    await onVerifyNode(selectedNode.id, 'human');
                  } finally {
                    setVerifying(false);
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-md bg-[#51E0BE] text-[#071411] hover:bg-[#66e7c8] disabled:opacity-50 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                {verifying ? 'Verifying…' : 'Verify as Human Fact'}
              </button>
              <button
                type="button"
                onClick={() => void onVerifyNode(selectedNode.id, 'agent')}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text-muted)] hover:text-[var(--loom-warn)] transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Test AI Self-Verify Guard
              </button>
            </div>
          )}
          {selectedNode && EPISTEMIC_RANK[selectedNode.epistemicState] >= 4 && (
            <div className="pt-3 border-t border-[var(--loom-border)] flex items-center gap-2 text-xs text-[var(--loom-accent)]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Verified provenance locked in audit trail.</span>
            </div>
          )}
          {!selectedNode && (
            <div className="flex items-center gap-2 text-[11px] text-[var(--loom-text-muted)]">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>AI assertions cannot self-promote.</span>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
