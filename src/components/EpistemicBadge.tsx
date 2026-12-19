import React from 'react';
import {
  CheckCircle2,
  CircleDashed,
  Clock,
  Eye,
  FileInput,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  Play,
  XCircle,
  PauseCircle,
} from 'lucide-react';
import type { CaseStatus, EpistemicState, ExecutionMode } from '../domain/types';
import { CASE_STATUS_LABELS } from '../domain/caseStateMachine';
import { EPISTEMIC_LABELS } from '../domain/graphAndPricing';

/**
 * Unboxed, accessible status & provenance indicators.
 * Zero-pill discipline: crisp text + subtle icon (never hue-only, never candy pill capsules).
 */

export const EpistemicIndicator: React.FC<{
  state: EpistemicState;
  compact?: boolean;
  tone?: 'dark' | 'light';
}> = ({ state, compact = false, tone = 'dark' }) => {
  const darkMap: Record<EpistemicState, { color: string; Icon: React.FC<{ className?: string }> }> = {
    INFORMATION_RECEIVED: { color: 'text-[#9AADB0]', Icon: FileInput },
    INFORMATION_EXTRACTED: { color: 'text-[#83AFFF]', Icon: Eye },
    AI_INTERPRETATION: { color: 'text-[#F0B965]', Icon: Sparkles },
    VERIFIED_INFORMATION: { color: 'text-[#51E0BE]', Icon: CheckCircle2 },
    HUMAN_APPROVED_DECISION: { color: 'text-[#51E0BE]', Icon: ShieldCheck },
    EXECUTED_OPERATION: { color: 'text-[#83AFFF]', Icon: Play },
    INDEPENDENTLY_VERIFIED_OUTCOME: { color: 'text-[#51E0BE]', Icon: ShieldCheck },
  };
  const lightMap: Record<EpistemicState, { color: string; Icon: React.FC<{ className?: string }> }> = {
    INFORMATION_RECEIVED: { color: 'text-[#4C616B]', Icon: FileInput },
    INFORMATION_EXTRACTED: { color: 'text-[#1D4ED8]', Icon: Eye },
    AI_INTERPRETATION: { color: 'text-[#A86407]', Icon: Sparkles },
    VERIFIED_INFORMATION: { color: 'text-[#0E7A61]', Icon: CheckCircle2 },
    HUMAN_APPROVED_DECISION: { color: 'text-[#0E7A61]', Icon: ShieldCheck },
    EXECUTED_OPERATION: { color: 'text-[#1D4ED8]', Icon: Play },
    INDEPENDENTLY_VERIFIED_OUTCOME: { color: 'text-[#0E7A61]', Icon: ShieldCheck },
  };
  const { color, Icon } = tone === 'dark' ? darkMap[state] : lightMap[state];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? EPISTEMIC_LABELS[state].replace('Independently ', '') : EPISTEMIC_LABELS[state]}</span>
    </span>
  );
};

export const CaseStatusIndicator: React.FC<{
  status: CaseStatus;
  tone?: 'dark' | 'light';
}> = ({ status, tone = 'dark' }) => {
  const isDark = tone === 'dark';
  let color = isDark ? 'text-[#9AADB0]' : 'text-[#4C616B]';
  let Icon: React.FC<{ className?: string }> = CircleDashed;

  if (status === 'CLOSED' || status === 'DELIVERED') {
    color = isDark ? 'text-[#51E0BE]' : 'text-[#0E7A61]';
    Icon = CheckCircle2;
  } else if (status === 'AWAITING_APPROVAL' || status === 'PLAN_REVIEW' || status === 'AWAITING_CUSTOMER_ACCEPTANCE') {
    color = isDark ? 'text-[#F0B965]' : 'text-[#A86407]';
    Icon = Clock;
  } else if (status === 'EXECUTING' || status === 'VERIFICATION' || status === 'TRIAGE' || status === 'READY_FOR_PLAN') {
    color = isDark ? 'text-[#83AFFF]' : 'text-[#1D4ED8]';
    Icon = Play;
  } else if (status === 'INFORMATION_REQUIRED' || status === 'BLOCKED') {
    color = isDark ? 'text-[#F0B965]' : 'text-[#A86407]';
    Icon = PauseCircle;
  } else if (status === 'FAILED' || status === 'ESCALATED') {
    color = isDark ? 'text-[#F07870]' : 'text-[#C5382F]';
    Icon = AlertTriangle;
  } else if (status === 'CANCELLED') {
    color = isDark ? 'text-[#8FA3A7]' : 'text-[#5B717C]';
    Icon = XCircle;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{CASE_STATUS_LABELS[status]}</span>
    </span>
  );
};

export const ExecutionModeTag: React.FC<{
  mode: ExecutionMode;
  tone?: 'dark' | 'light';
}> = ({ mode, tone = 'dark' }) => {
  const isDark = tone === 'dark';
  if (mode === 'live') {
    return (
      <span
        className={`font-mono text-[11px] font-medium whitespace-nowrap ${
          isDark ? 'text-[#51E0BE]' : 'text-[#0E7A61]'
        }`}
      >
        Live API
      </span>
    );
  }
  return (
    <span
      className={`font-mono text-[11px] font-medium whitespace-nowrap ${
        isDark ? 'text-[#F0B965]' : 'text-[#A86407]'
      }`}
    >
      Simulated demo
    </span>
  );
};
