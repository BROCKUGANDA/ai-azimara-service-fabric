import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { AlertTriangle, CheckCircle2, GitBranch, Play, Plus, Save, Trash2, Undo2, UploadCloud } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAdaptive } from '../context/AdaptiveContext';
import type { WorkflowNodeDef, WorkflowNodeKind } from '../domain/types';
import { validateWorkflowGraph } from '../domain/graphAndPricing';
import { hasPermission } from '../domain/governance';

const NODE_CATALOG: Array<{ kind: WorkflowNodeKind; label: string; tone: string }> = [
  { kind: 'request_trigger', label: 'Request Trigger', tone: '#51E0BE' },
  { kind: 'document_intake', label: 'Document Intake', tone: '#83AFFF' },
  { kind: 'classification', label: 'Classification', tone: '#83AFFF' },
  { kind: 'ai_analysis', label: 'AI Analysis', tone: '#83AFFF' },
  { kind: 'research', label: 'Research (Tavily)', tone: '#83AFFF' },
  { kind: 'policy_validation', label: 'Policy Validation', tone: '#51E0BE' },
  { kind: 'human_task', label: 'Human Task', tone: '#EFF2ED' },
  { kind: 'approval', label: 'Approval Gate', tone: '#F0B965' },
  { kind: 'external_integration', label: 'External Integration', tone: '#F0B965' },
  { kind: 'conditional_branch', label: 'Conditional Branch', tone: '#9AADB0' },
  { kind: 'parallel_execution', label: 'Parallel Execution', tone: '#9AADB0' },
  { kind: 'delay', label: 'Delay / Wait', tone: '#9AADB0' },
  { kind: 'notification', label: 'Notification', tone: '#83AFFF' },
  { kind: 'verification', label: 'Verification', tone: '#51E0BE' },
  { kind: 'report_generation', label: 'Report Generation', tone: '#51E0BE' },
  { kind: 'completion', label: 'Completion', tone: '#51E0BE' },
];

type StudioNodeData = { def: WorkflowNodeDef; selected: boolean };

const StudioNode: React.FC<NodeProps<Node<StudioNodeData>>> = ({ data }) => {
  const { def, selected } = data;
  const meta = NODE_CATALOG.find((c) => c.kind === def.kind);
  const accent = meta?.tone ?? '#83AFFF';
  return (
    <div
      className={`w-[196px] rounded-md border bg-[#14212B] text-[#EFF2ED] px-3 py-2 ${
        selected ? 'border-[#51E0BE] ring-2 ring-[#51E0BE]/40' : 'border-[#9AADB0]/30'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-2 !h-2 !border-none" style={{ background: accent }} />
      <div className="text-[10px] font-mono mb-0.5 truncate" style={{ color: accent }}>
        {def.kind.replace(/_/g, ' ')}
      </div>
      <div className="text-xs font-semibold truncate">{def.label}</div>
      <div className="text-[10px] text-[#9AADB0] line-clamp-2 mt-1 leading-snug">{def.configSummary || 'Configure properties'}</div>
      <Handle type="source" position={Position.Right} className="!w-2 !h-2 !border-none" style={{ background: accent }} />
    </div>
  );
};

const studioNodeTypes = { studio: StudioNode };

export const WorkflowStudioView: React.FC = () => {
  const { state, activeRole, saveWorkflow, pushToast } = useWorkspace();
  const { proposal, appliedProposal, proposalBusy, applyWorkflowProposal, undoWorkflowProposal, dismissProposal, recordEvent, meta: adaptiveMeta } = useAdaptive();
  const workflow = state?.workflows[0];
  const canEdit = hasPermission(activeRole, 'workflows.edit');
  const canPublish = hasPermission(activeRole, 'workflows.publish');

  const [selectedId, setSelectedId] = useState<string | null>(workflow?.nodes[0]?.id ?? null);
  const [newNodeKind, setNewNodeKind] = useState<WorkflowNodeKind>('human_task');
  const [testLog, setTestLog] = useState<string[]>([]);
  const [savingMode, setSavingMode] = useState<'draft' | 'publish' | null>(null);

  const initialNodes: Node<StudioNodeData>[] = useMemo(
    () =>
      (workflow?.nodes ?? []).map((def) => ({
        id: def.id,
        type: 'studio',
        position: def.position,
        data: { def, selected: false },
      })),
    [workflow?.id],
  );

  const initialEdges: Edge[] = useMemo(
    () =>
      (workflow?.edges ?? []).map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.condition,
        type: 'smoothstep',
        style: {
          stroke: e.isErrorBranch ? '#F07870' : '#8FA3A7',
          strokeDasharray: e.isErrorBranch ? '5 4' : undefined,
        },
        labelStyle: { fill: '#B4C4C7', fontSize: 10, fontFamily: 'IBM Plex Mono, monospace' },
        labelBgStyle: { fill: '#090F14', fillOpacity: 0.9 },
        markerEnd: { type: MarkerType.ArrowClosed, color: e.isErrorBranch ? '#F07870' : '#8FA3A7' },
        data: { isErrorBranch: e.isErrorBranch },
      })),
    [workflow?.id],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Sync canvas whenever workflow changes externally (e.g. Adaptive Loom apply/undo)
  const lastSyncedSigRef = useRef<string>('');
  const workflowSig = workflow ? `${workflow.id}:${workflow.version}:${workflow.nodes.map((n) => n.id).join(',')}` : '';
  useEffect(() => {
    if (!workflow || !workflowSig || workflowSig === lastSyncedSigRef.current) return;
    const isFirst = lastSyncedSigRef.current === '';
    lastSyncedSigRef.current = workflowSig;
    if (isFirst) return;
    setNodes(
      workflow.nodes.map((def) => ({
        id: def.id,
        type: 'studio',
        position: def.position,
        data: { def, selected: false },
      })),
    );
    setEdges(
      workflow.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.condition,
        type: 'smoothstep',
        style: {
          stroke: e.isErrorBranch ? '#F2746B' : e.condition === 'adaptive' ? '#4BE8C4' : '#8BA4AA',
          strokeDasharray: e.isErrorBranch ? '5 4' : undefined,
        },
        labelStyle: { fill: '#B7C9CD', fontSize: 10, fontFamily: 'IBM Plex Mono, monospace' },
        labelBgStyle: { fill: '#050A0F', fillOpacity: 0.9 },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: e.isErrorBranch ? '#F2746B' : e.condition === 'adaptive' ? '#4BE8C4' : '#8BA4AA',
        },
        data: { isErrorBranch: e.isErrorBranch },
      })),
    );
  }, [workflow, workflowSig, setNodes, setEdges]);

  if (!workflow) return null;

  const currentDefs: WorkflowNodeDef[] = nodes.map((n) => ({ ...n.data.def, position: n.position }));
  const currentEdgeDefs = edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    condition: typeof e.label === 'string' ? e.label : undefined,
    isErrorBranch: Boolean((e.data as { isErrorBranch?: boolean } | undefined)?.isErrorBranch),
  }));

  const issues = validateWorkflowGraph(currentDefs, currentEdgeDefs);
  const errorCount = issues.filter((i) => i.severity === 'error').length;

  const onConnect = (conn: Connection) => {
    if (!conn.source || !conn.target) return;
    if (conn.source === conn.target) {
      pushToast('warning', 'Self-loop blocked', 'A workflow node cannot connect to itself.');
      return;
    }
    setEdges((eds) => {
      const duplicate = eds.some((e) => e.source === conn.source && e.target === conn.target);
      if (duplicate) {
        pushToast('info', 'Edge already exists', 'This connection is already present in the workflow.');
        return eds;
      }
      return addEdge(
        {
          ...conn,
          id: `e-${conn.source}-${conn.target}-${Date.now().toString(36)}`,
          type: 'smoothstep',
          style: { stroke: '#51E0BE' },
          markerEnd: { type: MarkerType.ArrowClosed, color: '#51E0BE' },
        },
        eds,
      );
    });
  };

  const handleAddNode = () => {
    const meta = NODE_CATALOG.find((c) => c.kind === newNodeKind)!;
    const id = `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const def: WorkflowNodeDef = {
      id,
      kind: newNodeKind,
      label: meta.label,
      configSummary: 'Configured in Workflow Studio',
      position: { x: 240 + (nodes.length % 5) * 180, y: 310 },
    };
    setNodes((prev) => [...prev, { id, type: 'studio', position: def.position, data: { def, selected: false } }]);
    setSelectedId(id);
    recordEvent('workflow_edit', `Added ${meta.label} node`, 'workflows');
  };

  const handleSave = async (publish: boolean) => {
    if (savingMode) return;
    setSavingMode(publish ? 'publish' : 'draft');
    try {
      await saveWorkflow(workflow.id, currentDefs, currentEdgeDefs, publish);
    } finally {
      setSavingMode(null);
    }
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    setNodes((prev) => prev.filter((n) => n.id !== selectedId));
    setEdges((prev) => prev.filter((e) => e.source !== selectedId && e.target !== selectedId));
    setSelectedId(null);
  };

  const updateSelectedDef = (patch: Partial<WorkflowNodeDef>) => {
    if (!selectedId) return;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === selectedId ? { ...n, data: { ...n.data, def: { ...n.data.def, ...patch } } } : n,
      ),
    );
  };

  const handleTestRun = () => {
    if (errorCount > 0) {
      pushToast('error', 'Fix validation errors first', issues[0].message);
      return;
    }
    const steps = currentDefs.slice(0, 8).map(
      (n, idx) => `${String(idx + 1).padStart(2, '0')}. [${n.kind}] ${n.label} -> OK (dry run)`,
    );
    steps.push(`Dry run completed against ${currentDefs.length} nodes · ${currentEdgeDefs.length} edges.`);
    setTestLog(steps);
    pushToast('info', 'Sample input dry run finished', `Validated ${currentDefs.length} workflow steps.`);
  };

  const selectedNode = nodes.find((n) => n.id === selectedId);
  const decoratedNodes = nodes.map((n) => ({
    ...n,
    data: { ...n.data, selected: n.id === selectedId },
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-[var(--loom-text)]">Workflow Studio</h1>
          <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
            {workflow.name} · v{workflow.version} · {workflow.status} · {workflow.activeRunsCount} active case(s) pinned to starting version
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTestRun}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text)] hover:bg-[var(--loom-surface)] whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Test Sample Run
          </button>
          <button
            type="button"
            disabled={savingMode !== null || !canEdit}
            title={!canEdit ? 'Your role cannot edit workflows' : undefined}
            onClick={() => void handleSave(false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text)] hover:bg-[var(--loom-surface)] whitespace-nowrap disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {savingMode === 'draft' ? 'Saving…' : 'Save Draft'}
          </button>
          <button
            type="button"
            disabled={savingMode !== null || !canPublish}
            title={!canPublish ? 'Your role cannot publish workflows' : undefined}
            onClick={() => void handleSave(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md glass-btn-primary whitespace-nowrap disabled:opacity-60"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            {savingMode === 'publish' ? 'Publishing…' : 'Publish Version'}
          </button>
        </div>
      </div>

      {/* Inline Adaptive Loom workflow checkpoint suggestion */}
      {appliedProposal ? (
        <div className="glass-panel border border-[var(--loom-border-strong)] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[var(--loom-text)] inline-flex items-center gap-2">
            <GitBranch className="w-3.5 h-3.5 text-[var(--loom-accent)]" />
            Adaptive node added to draft: <strong>{appliedProposal.label}</strong>
          </span>
          <button
            type="button"
            disabled={proposalBusy}
            onClick={() => void undoWorkflowProposal()}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-[var(--loom-border)] text-[var(--loom-text-secondary)] hover:text-[var(--loom-text)] whitespace-nowrap disabled:opacity-60"
          >
            <Undo2 className="w-3 h-3" />
            {proposalBusy ? 'Working…' : 'Undo node'}
          </button>
        </div>
      ) : proposal ? (
        <div className="glass-panel border border-[var(--loom-border-strong)] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[var(--loom-text)] flex items-center gap-2">
              <span className="w-2 h-2 rounded-xs shrink-0" style={{ backgroundColor: adaptiveMeta.accentHex }} />
              <span>Suggested for {adaptiveMeta.label}: {proposal.nodeLabel}</span>
            </div>
            <p className="text-xs text-[var(--loom-text-secondary)] mt-0.5 truncate">{proposal.rationale}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={proposalBusy}
              onClick={() => void applyWorkflowProposal()}
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[var(--loom-accent)] text-[var(--loom-accent-ink)] hover:opacity-95 whitespace-nowrap disabled:opacity-60"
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
      ) : null}

      {/* Add-node strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 glass-panel border border-[var(--loom-border)] rounded-xl">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-[var(--loom-text-muted)]" htmlFor="wf-node-kind">
            Add node
          </label>
          <select
            id="wf-node-kind"
            value={newNodeKind}
            onChange={(e) => setNewNodeKind(e.target.value as WorkflowNodeKind)}
            className="bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs text-[var(--loom-text)]"
          >
            {NODE_CATALOG.map((c) => (
              <option key={c.kind} value={c.kind}>
                {c.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAddNode}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded bg-[var(--loom-elevated)] text-[var(--loom-text)] hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            Insert Node
          </button>
        </div>
        <div className="text-xs font-mono tabular-nums flex items-center gap-3">
          <span className="text-[var(--loom-text-muted)]">
            {nodes.length} nodes · {edges.length} edges
          </span>
          {errorCount === 0 ? (
            <span className="inline-flex items-center gap-1 text-[var(--loom-accent)]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              DAG valid
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[var(--loom-danger)]">
              <AlertTriangle className="w-3.5 h-3.5" />
              {errorCount} error(s)
            </span>
          )}
        </div>
      </div>

      {/* Canvas + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] glass-panel border border-[var(--loom-border)] rounded-xl overflow-hidden">
        <div className="h-[460px] bg-[#050C12]/80" data-testid="workflow-studio-canvas">
          <ReactFlow
            nodes={decoratedNodes}
            edges={edges}
            nodeTypes={studioNodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_e, n) => setSelectedId(n.id)}
            fitView
            fitViewOptions={{ padding: 0.22 }}
            minZoom={0.25}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="rgba(176,214,220,0.12)" gap={24} />
            <Controls />
          </ReactFlow>
        </div>

        <aside className="border-t xl:border-t-0 xl:border-l border-[var(--loom-border)] p-4 space-y-4">
          <h2 className="text-xs font-mono text-[var(--loom-text-muted)]">Node Properties</h2>
          {selectedNode ? (
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[var(--loom-text-muted)] mb-1" htmlFor="wf-label">
                  Label
                </label>
                <input
                  id="wf-label"
                  type="text"
                  maxLength={120}
                  value={selectedNode.data.def.label}
                  onChange={(e) => updateSelectedDef({ label: e.target.value })}
                  className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs text-[var(--loom-text)]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--loom-text-muted)] mb-1" htmlFor="wf-cfg">
                  Configuration summary
                </label>
                <textarea
                  id="wf-cfg"
                  rows={3}
                  maxLength={500}
                  value={selectedNode.data.def.configSummary}
                  onChange={(e) => updateSelectedDef({ configSummary: e.target.value })}
                  className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs text-[var(--loom-text)]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--loom-text-muted)] mb-1" htmlFor="wf-retry">
                  Retry policy
                </label>
                <input
                  id="wf-retry"
                  type="text"
                  placeholder="e.g. 3x exponential backoff"
                  value={selectedNode.data.def.retryPolicy ?? ''}
                  onChange={(e) => updateSelectedDef({ retryPolicy: e.target.value })}
                  className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs text-[var(--loom-text)]"
                />
              </div>
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--loom-danger)] hover:underline pt-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove node
              </button>
            </div>
          ) : (
            <p className="text-xs text-[var(--loom-text-muted)]">Click a node to edit its configuration or drag handles to connect edges.</p>
          )}

          {issues.length > 0 && (
            <div className="pt-3 border-t border-[var(--loom-border)] space-y-1.5">
              <div className="text-xs font-mono text-[var(--loom-text-muted)]">Validation diagnostics</div>
              {issues.map((iss, i) => (
                <p
                  key={i}
                  className={`text-xs ${iss.severity === 'error' ? 'text-[var(--loom-danger)]' : 'text-[var(--loom-warn)]'}`}
                >
                  {iss.message}
                </p>
              ))}
            </div>
          )}

          {testLog.length > 0 && (
            <div className="pt-3 border-t border-[var(--loom-border)] space-y-1">
              <div className="text-xs font-mono text-[var(--loom-text-muted)]">Dry-run trace</div>
              <div className="font-mono text-[10px] text-[var(--loom-text-secondary)] space-y-1 max-h-36 overflow-y-auto bg-[var(--loom-bg)] p-2 rounded border border-[var(--loom-border)]">
                {testLog.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
