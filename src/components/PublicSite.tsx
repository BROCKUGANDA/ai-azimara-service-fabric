import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Globe,
  Layers,
  Lock,
  Menu,
  ShieldCheck,
  Workflow,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useAdaptive } from '../context/AdaptiveContext';
import { POSTURE_META, POSTURE_ORDER } from '../domain/adaptiveBehavior';
import { SignalLoomLogo } from './SignalLoomLogo';
import { EPISTEMIC_LABELS, EPISTEMIC_RANK, calculateServicePrice, formatCurrency } from '../domain/graphAndPricing';
import type { EpistemicState, PricingModel } from '../domain/types';

type PublicTab = 'home' | 'platform' | 'services' | 'security' | 'pricing' | 'auth';

const PARTNER_STACK = [
  {
    name: 'Nebius Token Factory',
    role: 'Direct Inference Runtime',
    detail: 'All live model requests route straight to api.tokenfactory.nebius.com/v1/ with zero proxy aggregators or silent third-party fallbacks.',
  },
  {
    name: 'NVIDIA Nemotron 3.5 Super VL',
    role: 'Multimodal Document Intelligence',
    detail: 'Extracts structured fields, page citations, policy checks, and uncertainty notes from uploaded contracts, certificates, and diagrams.',
  },
  {
    name: 'Tavily',
    role: 'External Web Research',
    detail: 'Runs scoped live searches and page extractions with relevance scores, retrieval timestamps, and untrusted-input isolation.',
  },
  {
    name: 'Composio',
    role: 'Approval-Gated Execution',
    detail: 'Connects Jira, Slack, PagerDuty, Linear, GitHub, and Notion with runtime approval-hash and expiry validation prior to invocation.',
  },
];

const HERO_TRACE_STEPS = [
  { id: '01', label: 'Client request received', actor: 'Meridian Global Logistics', tier: 'T1 · Received', tone: '#9AADB0' },
  { id: '02', label: 'ISO & DPA extracted', actor: 'Nemotron 3.5 Super VL', tier: 'T2 · Extracted', tone: '#83AFFF' },
  { id: '03', label: 'Public trust profile indexed', actor: 'Tavily Research Agent', tier: 'T2 · Extracted', tone: '#83AFFF' },
  { id: '04', label: 'Policy gap flagged for review', actor: 'Policy Analyst Agent', tier: 'T3 · AI Interpretation', tone: '#F0B965' },
  { id: '05', label: 'Human specialist verification', actor: 'Elena Rostova · SHA-256 locked', tier: 'T5 · Approved Decision', tone: '#51E0BE' },
  { id: '06', label: 'Jira tracker created & verified', actor: 'Composio · Verification Agent', tier: 'T7 · Verified Outcome', tone: '#51E0BE' },
];

export const PublicSite: React.FC = () => {
  const { state, enterDemoWorkspace, handleGoogleSignIn, busyAction } = useWorkspace();
  const { posture, meta: postureMeta, lockPosture } = useAdaptive();
  const [tab, setTab] = useState<PublicTab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState('');

  // Interactive pricing estimator state (Pricing tab)
  const [estModel, setEstModel] = useState<PricingModel>('tiered');
  const [estUnitPrice, setEstUnitPrice] = useState(4200);
  const [estQty, setEstQty] = useState(6);
  const [estDiscount, setEstDiscount] = useState(10);
  const [estCurrency, setEstCurrency] = useState('USD');

  const quote = calculateServicePrice({
    model: estModel,
    unitPrice: estUnitPrice,
    quantity: estQty,
    discountPercent: estDiscount,
    currency: estCurrency,
  });

  const navLinks: Array<{ id: PublicTab; label: string }> = [
    { id: 'platform', label: 'Platform' },
    { id: 'services', label: 'Services' },
    { id: 'security', label: 'Security' },
    { id: 'pricing', label: 'Pricing' },
  ];

  const selectTab = (next: PublicTab) => {
    setTab(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-transparent text-[#F0F5F3] flex flex-col">
      {/* Strict 3-zone single-row top bar */}
      <header className="sticky top-0 z-30 h-16 glass-header">
        <div className="max-w-7xl mx-auto h-full px-5 lg:px-8 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => selectTab('home')}
            className="text-left focus-visible:outline-2"
            aria-label="AI Azimara Service Fabric home"
          >
            <SignalLoomLogo variant="primary" tone="dark" size={28} />
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => selectTab(link.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === link.id ? 'text-[#51E0BE]' : 'text-[#B4C4C7] hover:text-[#EFF2ED]'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => enterDemoWorkspace('provider')}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-md glass-btn-primary whitespace-nowrap shrink-0"
            >
              Enter Demo
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 text-[#B4C4C7] hover:text-[#EFF2ED]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-b border-white/10 bg-[#101A22] px-5 py-4 space-y-2">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => selectTab(link.id)}
                className={`block w-full text-left py-2 text-sm font-medium ${
                  tab === link.id ? 'text-[#51E0BE]' : 'text-[#EFF2ED]'
                }`}
              >
                {link.label}
              </button>
            ))}
            <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => enterDemoWorkspace('provider')}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-md bg-[#51E0BE] text-[#071411] text-center"
              >
                Enter Demo Workspace
              </button>
              <button
                type="button"
                onClick={() => selectTab('auth')}
                className="w-full py-2.5 px-4 text-sm font-medium rounded-md border border-white/15 text-[#EFF2ED] text-center"
              >
                Sign in or create workspace
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {tab === 'home' && (
          <>
            {/* Above-the-fold split hero over live Three.js Optical Signal Loom */}
            <section className="loom-grid-bg border-b border-white/10">
              <div className="max-w-7xl mx-auto px-5 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-between gap-8">
                  <div className="space-y-6">
                    <p
                      className="font-mono text-xs tracking-wide transition-colors duration-300"
                      style={{ color: postureMeta.accentHex }}
                    >
                      AI Azimara Service Fabric · Nebius AI Builder Hackathon
                    </p>
                    <h1 className="font-display font-semibold text-[#F0F5F3] leading-[1.06] tracking-tight text-[clamp(2.25rem,4.1vw,3.7rem)]">
                      From service request to verified resolution.
                    </h1>
                    <p className="text-base lg:text-[17px] text-[#BDD0D4] leading-relaxed max-w-xl">
                      An adaptive, AI-native service delivery and execution control plane. Every intake packet, extracted citation, human approval, and external tool action is linked inside a single Verified Service Work Graph.
                    </p>
                  </div>

                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => enterDemoWorkspace('provider')}
                        className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-md glass-btn-primary whitespace-nowrap"
                      >
                        Enter Demo Workspace
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => selectTab('auth')}
                        className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-md border border-white/20 bg-white/[0.045] text-[#F0F5F3] hover:bg-white/[0.1] hover:border-white/30 transition-colors whitespace-nowrap"
                      >
                        Sign in / Create workspace
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#A3B9BE]">
                      <button
                        type="button"
                        onClick={() => enterDemoWorkspace('portal')}
                        className="text-[#6EB0FF] hover:underline inline-flex items-center gap-1"
                      >
                        Open Enterprise Customer Portal
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <span>Intelligence that delivers. Services that prove it.</span>
                    </div>
                  </div>
                </div>

                {/* Right: Optical smoked-glass Signal Loom execution trace panel */}
                <div className="lg:col-span-6 glass-hero-card rounded-xl flex flex-col justify-between overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-mono text-[11px] text-[#8BA4AA]">Case CS-2026-041 · Illustrative Trace</div>
                      <div className="text-sm font-semibold text-[#F0F5F3] mt-0.5">
                        Supplier Onboarding · NordGrid Cloud AG
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-[#F4C16D] whitespace-nowrap">
                      7 epistemic tiers
                    </span>
                  </div>

                  <div className="divide-y divide-white/10 px-5">
                    {HERO_TRACE_STEPS.map((step) => (
                      <div key={step.id} className="py-3 flex items-center justify-between gap-4">
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="font-mono text-xs tabular-nums text-[#8BA4AA] pt-0.5 shrink-0">
                            {step.id}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#F0F5F3] truncate">{step.label}</div>
                            <div className="text-xs text-[#9CB3B8] truncate">{step.actor}</div>
                          </div>
                        </div>
                        <span
                          className="font-mono text-[11px] whitespace-nowrap shrink-0"
                          style={{ color: step.tone }}
                        >
                          {step.tier}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="px-5 py-3 border-t border-white/10 bg-[#040A0F]/60 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-[#9CB3B8]">
                    <span>AI assertions cannot self-promote to verified fact.</span>
                    <button
                      type="button"
                      onClick={() => enterDemoWorkspace('provider')}
                      className="text-[#4BE8C4] hover:underline whitespace-nowrap"
                    >
                      Inspect work graph →
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Full-width 4-partner architecture proof strip */}
            <section aria-label="Core runtime stack" className="glass-panel border-b border-white/12">
              <div className="max-w-7xl mx-auto px-5 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
                {PARTNER_STACK.map((item) => (
                  <div key={item.name} className="py-7 sm:px-6 first:sm:pl-0 last:sm:pr-0">
                    <div className="font-mono text-[11px] text-[#4BE8C4]">{item.role}</div>
                    <h2 className="text-base font-semibold text-[#F0F5F3] mt-1">{item.name}</h2>
                    <p className="text-xs text-[#9CB3B8] leading-relaxed mt-2">{item.detail}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Interactive Adaptive Loom live posture preview */}
            <section aria-label="Adaptive Loom preview" className="border-b border-white/10">
              <div className="max-w-7xl mx-auto px-5 lg:px-8 py-12 lg:py-16">
                <div className="glass-panel border border-white/14 rounded-xl p-6 lg:p-8 space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="max-w-2xl space-y-2">
                      <p className="font-mono text-xs text-[#6EB0FF]">
                        Adaptive Loom · Real-time behavioral interface
                      </p>
                      <h2 className="font-display text-xl lg:text-2xl font-semibold text-[#F0F5F3]">
                        A workspace that reshapes itself around how your operators work.
                      </h2>
                      <p className="text-sm text-[#A8BDC2] leading-relaxed">
                        As specialists triage incidents, audit approvals, inspect work graphs, or design pipelines, Adaptive Loom adjusts density, layout order, sidebar focus, ambient 3D cadence, and reversible workflow DAG proposals—backed by optional live synthesis on Nebius Token Factory.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => enterDemoWorkspace('provider')}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4BE8C4] hover:underline whitespace-nowrap"
                    >
                      Try live in console
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Preview adaptive workspace postures">
                    {POSTURE_ORDER.map((id) => {
                      const item = POSTURE_META[id];
                      const active = posture === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => lockPosture(id)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                            active
                              ? 'border-white/35 bg-white/[0.11] text-[#F0F5F3]'
                              : 'border-white/12 bg-white/[0.03] text-[#A8BDC2] hover:bg-white/[0.07] hover:text-[#F0F5F3]'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{ backgroundColor: item.accentHex }}
                          />
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-white/10 text-xs">
                    {postureMeta.adaptations.map((line, idx) => (
                      <div key={line} className="space-y-1">
                        <div className="font-mono text-[11px] text-[#8BA4AA]">0{idx + 1}. {postureMeta.label}</div>
                        <p className="text-[#D4E2E5] leading-relaxed">{line}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Three architectural pillars */}
            <section className="max-w-7xl mx-auto px-5 lg:px-8 py-16 lg:py-20 space-y-10">
              <div className="max-w-2xl">
                <h2 className="text-2xl lg:text-3xl font-semibold text-[#EFF2ED]">
                  Built for regulated delivery teams, not black-box chatbots.
                </h2>
                <p className="text-sm lg:text-base text-[#B4C4C7] mt-3 leading-relaxed">
                  Service providers manage client commitments, evidence packs, multi-step workflows, and real external actions. AI Azimara combines all of them under explicit provenance and human authority.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 border-t border-b border-white/10 divide-y md:divide-y-0 md:divide-x divide-white/10">
                <div className="py-8 md:pr-8 space-y-3">
                  <Layers className="w-5 h-5 text-[#51E0BE]" />
                  <h3 className="text-lg font-semibold text-[#EFF2ED]">Verified Service Work Graph</h3>
                  <p className="text-sm text-[#9AADB0] leading-relaxed">
                    Every case produces a living provenance DAG linking intake requests, documents, Tavily citations, policy rules, AI interpretations, human approvals, tool receipts, and the final deliverable across 7 enforced trust tiers.
                  </p>
                </div>
                <div className="py-8 md:px-8 space-y-3">
                  <ShieldCheck className="w-5 h-5 text-[#83AFFF]" />
                  <h3 className="text-lg font-semibold text-[#EFF2ED]">Proof-Carrying AI Execution</h3>
                  <p className="text-sm text-[#9AADB0] leading-relaxed">
                    Uploaded files receive SHA-256 digests and prompt-injection framing. Approvals lock to material payload hashes and expire automatically. Every mutation appends to a SHA-256 hash-chained audit ledger.
                  </p>
                </div>
                <div className="py-8 md:pl-8 space-y-3">
                  <Workflow className="w-5 h-5 text-[#F0B965]" />
                  <h3 className="text-lg font-semibold text-[#EFF2ED]">Dual-Surface Delivery</h3>
                  <p className="text-sm text-[#9AADB0] leading-relaxed">
                    Providers operate inside a focused dark command plane with 17 operational modules, Workflow Studio, and derived service economics. Clients interact in a calm, separate porcelain portal scoped strictly to their organization.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        {tab === 'platform' && (
          <section className="max-w-7xl mx-auto px-5 lg:px-8 py-14 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-xs text-[#51E0BE]">Platform Architecture</p>
              <h1 className="text-3xl font-semibold">Five connected layers. Seven trust tiers.</h1>
              <p className="text-sm text-[#B4C4C7] leading-relaxed">
                Every capability runs from a deterministic domain model (16-state case lifecycle, business-hour SLA engine, 8-role RBAC matrix, DAG validator, and pricing/economics calculator) backed by server-side partner integrations.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-white/10">
              {[
                { icon: FileSearch, title: 'Multimodal Intake & Vault', body: 'Accepts portal submissions, files, API payloads, and HMAC-verified webhooks. Computes SHA-256 digests and preserves a 5-layer extraction diff.' },
                { icon: Globe, title: 'Grounded External Research', body: 'Tavily searches store citations, relevance scores, and retrieval timestamps while isolating external webpages as untrusted data.' },
                { icon: Workflow, title: 'Versioned Workflow Studio', body: '16 node kinds, drag-and-connect DAG editor, Kahn cycle detection, unreachable-node diagnostics, dry-run simulation, and pinned active runs.' },
                { icon: Lock, title: 'Approval-Gated Execution', body: 'Composio tool calls require a valid, unexpired human approval matching the SHA-256 action payload hash. Dead-letter queues support recovery.' },
                { icon: CheckCircle2, title: 'Independent Verification', body: 'Separate verification pass validates external receipts before a dossier is released to the customer portal for formal acceptance.' },
                { icon: Layers, title: 'Derived Service Economics', body: 'Editable unit cost rates compute per-case inference, research, connector, labor, and overhead estimates with transparent formulas.' },
              ].map((cap) => (
                <div key={cap.title} className="py-7 pr-6 border-b border-white/10 space-y-2.5">
                  <cap.icon className="w-5 h-5 text-[#51E0BE]" />
                  <h2 className="text-base font-semibold">{cap.title}</h2>
                  <p className="text-xs text-[#9AADB0] leading-relaxed">{cap.body}</p>
                </div>
              ))}
            </div>

            <div className="border border-white/10 bg-[#101A22] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/10">
                <h2 className="text-sm font-semibold">Epistemic Trust Tier Enforcement</h2>
                <p className="text-xs text-[#9AADB0]">Agents are blocked at the domain layer from self-promoting T1–T3 claims to T4 or T5.</p>
              </div>
              <div className="divide-y divide-white/10">
                {(Object.keys(EPISTEMIC_LABELS) as EpistemicState[]).map((tier) => {
                  const rank = EPISTEMIC_RANK[tier];
                  return (
                    <div key={tier} className="px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div className="flex items-center gap-4">
                        <span className="font-mono tabular-nums text-[#8FA3A7] w-10">T{rank}/7</span>
                        <span className="font-medium text-[#EFF2ED]">{EPISTEMIC_LABELS[tier]}</span>
                      </div>
                      <span className={`font-mono ${rank >= 4 ? 'text-[#51E0BE]' : rank === 3 ? 'text-[#F0B965]' : 'text-[#83AFFF]'}`}>
                        {rank <= 2 ? 'Automated intake / extraction' : rank === 3 ? 'Unverified model output' : rank <= 5 ? 'Human authority required' : 'Receipt & verification backed'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {tab === 'services' && (
          <section className="max-w-7xl mx-auto px-5 lg:px-8 py-14 space-y-8">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-xs text-[#51E0BE]">Customizable Service Catalog</p>
              <h1 className="text-3xl font-semibold">Eight enterprise delivery blueprints.</h1>
              <p className="text-sm text-[#B4C4C7] leading-relaxed">
                Every offering ships with editable scope boundaries, required document checklists, assigned specialist agents, workflow bindings, SLA targets, and configurable pricing models.
              </p>
            </div>
            <div className="border-t border-white/10 divide-y divide-white/10">
              {(state?.services ?? []).map((svc) => (
                <div key={svc.id} className="py-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-5">
                    <div className="font-mono text-[11px] text-[#83AFFF]">{svc.category}</div>
                    <h2 className="text-base font-semibold text-[#EFF2ED] mt-0.5">{svc.name}</h2>
                    <p className="text-xs text-[#9AADB0] mt-1 leading-relaxed">{svc.description}</p>
                  </div>
                  <div className="lg:col-span-4 text-xs text-[#B4C4C7] space-y-1">
                    <div className="text-[#8FA3A7] font-mono text-[11px]">Deliverables</div>
                    {svc.deliverables.slice(0, 3).map((d) => (
                      <div key={d}>· {d}</div>
                    ))}
                  </div>
                  <div className="lg:col-span-3 lg:text-right space-y-1">
                    <div className="font-mono text-sm font-semibold tabular-nums text-[#EFF2ED]">
                      {formatCurrency(svc.unitPrice, svc.currency)}
                    </div>
                    <div className="font-mono text-[11px] text-[#9AADB0]">
                      {svc.pricingModel.replace(/_/g, ' ')} · {Math.round(svc.slaResolutionMinutes / 60)}h SLA
                    </div>
                    <button
                      type="button"
                      onClick={() => enterDemoWorkspace('provider')}
                      className="text-xs text-[#51E0BE] hover:underline mt-1 inline-block"
                    >
                      Configure in console →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === 'security' && (
          <section className="max-w-7xl mx-auto px-5 lg:px-8 py-14 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-xs text-[#51E0BE]">Security & Governance Controls</p>
              <h1 className="text-3xl font-semibold">Honest engineering controls. Zero unverified claims.</h1>
              <p className="text-sm text-[#B4C4C7] leading-relaxed">
                AI Azimara is an open-source hackathon reference architecture. It does not claim external SOC 2, ISO 27001, or HIPAA certification; instead, it enforces concrete, inspectable technical controls inside its codebase and database rules.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 border-t border-white/10">
              {[
                { title: 'Server-Only Partner Credentials', body: 'NEBIUS_API_KEY, TAVILY_API_KEY, COMPOSIO_API_KEY, and WEBHOOK_SIGNING_SECRET stay exclusively in server-side process.env. Missing keys return explicit recoverable HTTP 503 responses.' },
                { title: 'Multi-Tenant Firestore Isolation', body: 'Default-deny security rules require verified authentication, workspace membership, and client-organization scoping. Client roles cannot read cross-organization cases or internal notes.' },
                { title: 'Prompt-Injection & SSRF Framing', body: 'Customer uploads and Tavily webpages are wrapped in explicit <untrusted_data> delimiters, scanned for override phrases, and never granted tool authority. External URLs block private/loopback hosts.' },
                { title: 'Hash-Locked Approvals & Audit Chain', body: 'Consequential Composio calls check approval status, expiry timestamp, and SHA-256 payload hash server-side. Every audit event stores prevHash and entryHash verifiable via Web Crypto.' },
              ].map((ctrl) => (
                <div key={ctrl.title} className="py-7 md:pr-8 border-b border-white/10 space-y-2">
                  <h2 className="text-base font-semibold text-[#EFF2ED]">{ctrl.title}</h2>
                  <p className="text-xs text-[#9AADB0] leading-relaxed">{ctrl.body}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === 'pricing' && (
          <section className="max-w-7xl mx-auto px-5 lg:px-8 py-14 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-xs text-[#51E0BE]">Configurable Commercial Engine</p>
              <h1 className="text-3xl font-semibold">Six pricing models built into every service.</h1>
              <p className="text-sm text-[#B4C4C7] leading-relaxed">
                Providers price their own services — fixed price, monthly retainer, per request, usage based, tiered volume, or custom enterprise. Preview the exact calculation engine below.
              </p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 border border-white/15 bg-[#101A22] rounded-lg p-6 lg:p-8">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pub-model" className="block text-xs text-[#9AADB0] mb-1.5">Pricing model</label>
                  <select
                    id="pub-model"
                    value={estModel}
                    onChange={(e) => setEstModel(e.target.value as PricingModel)}
                    className="w-full bg-[#090F14] border border-white/15 rounded-md px-3 py-2 text-sm text-[#EFF2ED]"
                  >
                    <option value="fixed_price">Fixed price</option>
                    <option value="monthly_retainer">Monthly retainer</option>
                    <option value="per_request">Per request</option>
                    <option value="usage_based">Usage based</option>
                    <option value="tiered">Tiered volume (100% / 88% / 75%)</option>
                    <option value="custom_enterprise">Custom enterprise</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="pub-currency" className="block text-xs text-[#9AADB0] mb-1.5">Currency</label>
                  <select
                    id="pub-currency"
                    value={estCurrency}
                    onChange={(e) => setEstCurrency(e.target.value)}
                    className="w-full bg-[#090F14] border border-white/15 rounded-md px-3 py-2 text-sm text-[#EFF2ED]"
                  >
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="CHF">CHF</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="pub-unit" className="block text-xs text-[#9AADB0] mb-1.5">Base unit price</label>
                  <input
                    id="pub-unit"
                    type="number"
                    min={0}
                    value={estUnitPrice}
                    onChange={(e) => setEstUnitPrice(Number(e.target.value))}
                    className="w-full bg-[#090F14] border border-white/15 rounded-md px-3 py-2 text-sm font-mono tabular-nums text-[#EFF2ED]"
                  />
                </div>
                <div>
                  <label htmlFor="pub-qty" className="block text-xs text-[#9AADB0] mb-1.5">Quantity / units</label>
                  <input
                    id="pub-qty"
                    type="number"
                    min={1}
                    value={estQty}
                    onChange={(e) => setEstQty(Number(e.target.value))}
                    className="w-full bg-[#090F14] border border-white/15 rounded-md px-3 py-2 text-sm font-mono tabular-nums text-[#EFF2ED]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="pub-disc" className="block text-xs text-[#9AADB0] mb-1.5">
                    Negotiated discount ({estDiscount}%)
                  </label>
                  <input
                    id="pub-disc"
                    type="range"
                    min={0}
                    max={50}
                    value={estDiscount}
                    onChange={(e) => setEstDiscount(Number(e.target.value))}
                    className="w-full accent-[#51E0BE]"
                  />
                </div>
              </div>
              <div className="lg:col-span-5 lg:border-l lg:border-white/10 lg:pl-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="font-mono text-[11px] text-[#51E0BE]">Computed Estimate</div>
                  <div className="text-4xl font-display font-semibold tabular-nums text-[#EFF2ED]">
                    {formatCurrency(quote.total, quote.currency)}
                  </div>
                  <p className="font-mono text-xs text-[#9AADB0]">{quote.formulaNote}</p>
                  <dl className="pt-3 border-t border-white/10 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-[#9AADB0]">Subtotal</dt>
                      <dd className="font-mono tabular-nums">{formatCurrency(quote.subtotal, quote.currency)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#9AADB0]">Discount</dt>
                      <dd className="font-mono tabular-nums text-[#51E0BE]">
                        −{formatCurrency(quote.discountAmount, quote.currency)}
                      </dd>
                    </div>
                  </dl>
                </div>
                <button
                  type="button"
                  onClick={() => enterDemoWorkspace('provider')}
                  className="w-full py-2.5 px-4 text-sm font-semibold rounded-md bg-[#51E0BE] text-[#071411] hover:bg-[#6ae8ca] transition-colors"
                >
                  Open Service Catalog & Economics
                </button>
              </div>
            </div>
          </section>
        )}

        {tab === 'auth' && (
          <section className="max-w-lg mx-auto px-5 py-16">
            <div className="border border-white/15 bg-[#101A22] rounded-lg p-7 space-y-6">
              <div className="space-y-2">
                <h1 className="text-2xl font-semibold">Sign in or create a workspace</h1>
                <p className="text-xs text-[#9AADB0] leading-relaxed">
                  Authenticate with Google to provision a persistent multi-tenant workspace backed by Firebase Authentication and Firestore, or launch the illustrative demo immediately without signing in.
                </p>
              </div>
              <div>
                <label htmlFor="ws-name-input" className="block text-xs text-[#B4C4C7] mb-1.5">
                  Optional new workspace name
                </label>
                <input
                  id="ws-name-input"
                  type="text"
                  maxLength={110}
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="e.g. Northwind Assurance Partners"
                  className="w-full bg-[#090F14] border border-white/15 rounded-md px-3 py-2 text-sm text-[#EFF2ED] placeholder:text-[#6E8287]"
                />
              </div>
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={busyAction === 'auth'}
                  onClick={() => void handleGoogleSignIn(workspaceName)}
                  className="w-full py-2.5 px-4 text-sm font-semibold rounded-md bg-[#51E0BE] text-[#071411] hover:bg-[#6ae8ca] disabled:opacity-60 transition-colors"
                >
                  {busyAction === 'auth' ? 'Signing in...' : 'Continue with Google'}
                </button>
                <button
                  type="button"
                  onClick={() => enterDemoWorkspace('provider')}
                  className="w-full py-2.5 px-4 text-sm font-medium rounded-md border border-white/15 text-[#EFF2ED] hover:bg-white/5 transition-colors"
                >
                  Explore Illustrative Demo Workspace
                </button>
              </div>
              <p className="text-[11px] text-[#8FA3A7] leading-relaxed">
                Live Nebius Token Factory, Tavily, and Composio API calls require server-side secrets configured in Settings → Secrets and an authenticated session.
              </p>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-white/10 bg-[#090F14] py-8">
        <div className="max-w-7xl mx-auto px-5 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#8FA3A7]">
          <div className="flex items-center gap-3">
            <SignalLoomLogo variant="glyph" tone="dark" size={20} />
            <span>AI Azimara Service Fabric · MIT Licensed</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span>Demo data uses fictional organizations (Meridian Global Logistics × NordGrid Cloud AG).</span>
            <button type="button" onClick={() => selectTab('auth')} className="text-[#B4C4C7] hover:text-[#EFF2ED]">
              Sign in
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
