import { getFreshIdToken } from './firebase';
import type { PartnerRuntimeStatus } from '../domain/types';

export interface ApiErrorShape {
  code: string;
  message: string;
  recoverable?: boolean;
  correlationId?: string;
}

export class ApiRequestError extends Error {
  status: number;
  code: string;
  recoverable: boolean;
  correlationId?: string;

  constructor(status: number, body: ApiErrorShape) {
    super(body.message || `Request failed (${status})`);
    this.status = status;
    this.code = body.code || 'API_ERROR';
    this.recoverable = Boolean(body.recoverable);
    this.correlationId = body.correlationId;
  }
}

async function apiFetch<T>(url: string, init: RequestInit = {}, retryOnUnauthorized = true): Promise<T> {
  let token = await getFreshIdToken();
  const perform = async (authToken: string | null): Promise<Response> => {
    const headers = new Headers(init.headers);
    headers.set('X-Requested-With', 'XMLHttpRequest');
    if (authToken) {
      headers.set('Authorization', `Bearer ${authToken}`);
    }
    if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    try {
      return await fetch(url, { ...init, headers });
    } catch {
      throw new ApiRequestError(0, {
        code: 'NETWORK_ERROR',
        message: 'Network request failed. Check your connection and retry.',
        recoverable: true,
      });
    }
  };

  let response = await perform(token);
  if (response.status === 401 && token && retryOnUnauthorized) {
    // Token may have expired or been revoked; force a refresh and retry once.
    const refreshed = await getFreshIdToken(true).catch(() => null);
    if (refreshed) {
      token = refreshed;
      response = await perform(token);
    }
  }
  const payload = await response.json().catch(() => ({ code: 'BAD_RESPONSE', message: response.statusText }));
  if (!response.ok) {
    const errorShape: ApiErrorShape =
      payload && typeof payload === 'object' && !Array.isArray(payload)
        ? (payload as ApiErrorShape)
        : { code: 'BAD_RESPONSE', message: response.statusText };
    throw new ApiRequestError(response.status, errorShape);
  }
  return payload as T;
}

export async function fetchRuntimeHealth(): Promise<PartnerRuntimeStatus> {
  try {
    const res = await apiFetch<{ runtime: PartnerRuntimeStatus }>('/api/v1/health');
    return res.runtime;
  } catch {
    return {
      nebiusConfigured: false,
      nebiusBaseUrl: 'https://api.tokenfactory.nebius.com/v1/',
      nebiusModelId: 'nvidia/Nemotron-3.5-Super-VL',
      tavilyConfigured: false,
      composioConfigured: false,
      firebaseConfigured: false,
    };
  }
}

export interface UploadedEvidenceHash {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  extractedText: string;
  dataUrlPreview?: string;
  flaggedInjectionPatterns: string[];
  correlationId: string;
}

export async function uploadAndHashEvidence(file: File): Promise<UploadedEvidenceHash> {
  const form = new FormData();
  form.append('file', file);
  return apiFetch<UploadedEvidenceHash>('/api/v1/evidence/hash', {
    method: 'POST',
    body: form,
  });
}

export interface LiveAnalysisResponse {
  executionMode: 'live';
  modelId: string;
  endpoint: string;
  latencyMs: number;
  usage: { promptTokens: number; completionTokens: number };
  injectionFlagsDetected: string[];
  correlationId: string;
  result: {
    classification: string;
    summary: string;
    entities: string[];
    findings: Array<{
      title: string;
      detail: string;
      sourceRef: string;
      severity: 'info' | 'attention' | 'high';
      confidence: number;
    }>;
    missingInformation: string[];
    policyChecks: Array<{
      requirement: string;
      status: 'satisfied' | 'missing_evidence' | 'needs_specialist_review';
      sourceRef: string;
      note: string;
    }>;
    recommendedActions: string[];
    uncertaintyNote: string;
  };
}

export async function runLiveNebiusAnalysis(payload: {
  caseTitle: string;
  description: string;
  subjectEntity?: string;
  policyRequirements: string[];
  documents: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    textContent: string;
    imageDataUrl?: string;
  }>;
  researchSnippets: string[];
}): Promise<LiveAnalysisResponse> {
  return apiFetch<LiveAnalysisResponse>('/api/v1/intelligence/analyze', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface LiveResearchResponse {
  executionMode: 'live';
  provider: 'tavily';
  query: string;
  synthesizedSummary: string;
  untrustedBoundaryNote: string;
  citations: Array<{
    title: string;
    url: string;
    snippet: string;
    relevanceScore: number;
    publishedDate?: string;
    retrievedAt: string;
  }>;
  retrievedAt: string;
  correlationId: string;
}

export async function runLiveTavilySearch(query: string): Promise<LiveResearchResponse> {
  return apiFetch<LiveResearchResponse>('/api/v1/research/search', {
    method: 'POST',
    body: JSON.stringify({ query, searchDepth: 'advanced', maxResults: 5 }),
  });
}

export async function executeLiveComposioTool(payload: {
  workspaceId: string;
  toolSlug: string;
  connectedAccountId?: string;
  arguments: Record<string, unknown>;
  approvalId: string;
  approvalExpiresAt: string;
  approvalInputHash: string;
  serializedActionKey: string;
}) {
  return apiFetch<{
    executionMode: 'live';
    toolSlug: string;
    result: unknown;
    executedAt: string;
    correlationId: string;
  }>('/api/v1/integrations/composio/execute', {
    method: 'POST',
    body: JSON.stringify({ ...payload, approvalStatus: 'approved' }),
  });
}

export async function fetchLiveComposioAccounts() {
  return apiFetch<{ executionMode: 'live'; data: unknown; correlationId: string }>(
    '/api/v1/integrations/composio/accounts',
  );
}

export interface LiveAdaptiveSynthesisResponse {
  executionMode: 'live';
  modelId: string;
  latencyMs: number;
  correlationId: string;
  synthesis: {
    posture:
      | 'executive_brief'
      | 'triage_sprint'
      | 'governance_audit'
      | 'deep_investigation'
      | 'workflow_architect';
    headline: string;
    rationale: string;
    uiRecommendation: string;
    proposedNode: {
      kind: import('../domain/types').WorkflowNodeKind;
      label: string;
      configSummary: string;
      afterNodeKind: import('../domain/types').WorkflowNodeKind;
    } | null;
  };
}

export async function runLiveAdaptiveSynthesis(payload: {
  currentPosture: string;
  signalCount: number;
  eventsPerMinute: number;
  routeSwitches: number;
  routeCounts: Record<string, number>;
  eventCounts: Record<string, number>;
  activeCaseStatus: string;
  pendingApprovalsCount: number;
  failedCasesCount: number;
  workflowNodeKinds: string[];
}): Promise<LiveAdaptiveSynthesisResponse> {
  return apiFetch<LiveAdaptiveSynthesisResponse>('/api/v1/adaptive/analyze', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
