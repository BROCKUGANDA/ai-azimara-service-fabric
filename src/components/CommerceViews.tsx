import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpen, CheckCircle2, Plus, Volume2, VolumeX, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { calculateServicePrice, deriveCaseEconomics, formatCurrency } from '../domain/graphAndPricing';
import { evaluateCaseSla, formatDurationMinutes, resolveSlaPolicy } from '../domain/sla';
import { ROLE_LABELS, hasPermission, isProviderRole } from '../domain/governance';
import type { ClientOrg, PricingModel } from '../domain/types';

// ============================================================================
// CLIENTS
// ============================================================================
export const ClientsView: React.FC = () => {
  const { state, activeRole, isDemoSession, createClientOrg, openCase } = useWorkspace();
  const [selectedId, setSelectedId] = useState<string | null>(state?.clients[0]?.id ?? null);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [region, setRegion] = useState('EU / EMEA');
  const [acv, setAcv] = useState(120000);
  const [err, setErr] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!showAdd) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !creating) setShowAdd(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAdd, creating]);

  if (!state) return null;
  const selected = state.clients.find((c) => c.id === selectedId) ?? state.clients[0] ?? null;
  const canWrite = hasPermission(activeRole, 'clients.write');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    if (name.trim().length < 2 || industry.trim().length < 2) {
      setErr('Enter organization name and industry.');
      return;
    }
    if (!Number.isFinite(acv) || acv < 0) {
      setErr('Annual contract value must be a non-negative number.');
      return;
    }
    setErr('');
    setCreating(true);
    try {
      const payload: Omit<ClientOrg, 'id'> = {
        name: name.trim().slice(0, 120),
        industry: industry.trim().slice(0, 80),
        region: region.trim().slice(0, 80) || 'Global',
        health: 'healthy',
        healthNote: 'Newly onboarded client workspace.',
        renewalDate: '2027-12-31',
        annualContractValue: Math.max(0, acv),
        currency: 'USD',
        subscribedServiceIds: state.services[0] ? [state.services[0].id] : [],
        contacts: [{ name: 'Primary Sponsor', role: 'Client Admin', department: 'Operations', isPrimary: true }],
        policies: [],
        activeUsersCount: 2,
        isIllustrative: isDemoSession,
      };
      await createClientOrg(payload);
      setShowAdd(false);
      setName('');
      setIndustry('');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Clients</h1>
          <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
            {state.clients.length} enterprise client organization(s) · Isolated data boundaries per tenant.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#51E0BE] text-[#071411]"
          >
            <Plus className="w-4 h-4" />
            Add Client
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg divide-y divide-[var(--loom-border)] overflow-hidden">
          {state.clients.map((cl) => (
            <button
              key={cl.id}
              type="button"
              onClick={() => setSelectedId(cl.id)}
              className={`w-full text-left p-4 space-y-1 transition-colors ${
                selected?.id === cl.id ? 'bg-[var(--loom-elevated)]' : 'hover:bg-[var(--loom-surface)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold truncate">{cl.name}</span>
                <span
                  className={`font-mono text-[10px] capitalize ${
                    cl.health === 'healthy'
                      ? 'text-[var(--loom-accent)]'
                      : cl.health === 'attention'
                        ? 'text-[var(--loom-warn)]'
                        : 'text-[var(--loom-danger)]'
                  }`}
                >
                  {cl.health.replace('_', ' ')}
                </span>
              </div>
              <div className="text-xs text-[var(--loom-text-muted)]">{cl.industry} · {cl.region}</div>
              <div className="font-mono text-[11px] tabular-nums text-[var(--loom-text-secondary)]">
                ACV {formatCurrency(cl.annualContractValue, cl.currency)}
              </div>
            </button>
          ))}
        </div>

        <div className="xl:col-span-8 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5 space-y-5">
          {selected && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--loom-border)]">
                <div>
                  <h2 className="text-lg font-semibold">{selected.name}</h2>
                  <p className="text-xs text-[var(--loom-text-muted)] mt-0.5">
                    {selected.industry} · {selected.region} · Renewal {selected.renewalDate}
                  </p>
                  <p className="text-xs text-[var(--loom-text-secondary)] mt-2">{selected.healthNote}</p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-lg font-semibold tabular-nums">
                    {formatCurrency(selected.annualContractValue, selected.currency)}
                  </div>
                  <div className="text-[11px] text-[var(--loom-text-muted)]">Annual contract value</div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <h3 className="text-xs font-mono text-[var(--loom-text-muted)]">Contacts</h3>
                  {selected.contacts.map((ct, i) => (
                    <div key={i} className="py-1.5 border-b border-[var(--loom-border)] last:border-b-0 text-xs">
                      <div className="font-medium">{ct.name} {ct.isPrimary ? '· Primary' : ''}</div>
                      <div className="text-[var(--loom-text-muted)]">{ct.role} · {ct.department}</div>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <h3 className="text-xs font-mono text-[var(--loom-text-muted)]">Linked Policies ({selected.policies.length})</h3>
                  {selected.policies.length === 0 ? (
                    <p className="text-xs text-[var(--loom-text-muted)]">No client-specific policies uploaded yet.</p>
                  ) : (
                    selected.policies.map((pol) => (
                      <div key={pol.id} className="py-1.5 border-b border-[var(--loom-border)] last:border-b-0 text-xs">
                        <div className="font-medium">{pol.title} (v{pol.version})</div>
                        <div className="text-[var(--loom-text-muted)]">{pol.requirements.length} requirements</div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--loom-border)]">
                <h3 className="text-xs font-mono text-[var(--loom-text-muted)]">Active Cases</h3>
                {state.cases
                  .filter((c) => c.clientOrgId === selected.id)
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => openCase(c.id, 'provider')}
                      className="w-full text-left flex items-center justify-between gap-3 py-2 hover:text-[var(--loom-accent)] text-xs"
                    >
                      <span>
                        <span className="font-mono text-[var(--loom-accent)] mr-2">{c.caseNumber}</span>
                        {c.title}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--loom-text-muted)]">{c.status.replace(/_/g, ' ')}</span>
                    </button>
                  ))}
              </div>
            </>
          )}
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65" role="dialog" aria-modal="true" aria-label="Add client organization">
          <div className="w-full max-w-md border border-[var(--loom-border-strong)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--loom-border)] flex items-center justify-between">
              <h2 className="text-sm font-semibold">Add Client Organization</h2>
              <button type="button" onClick={() => setShowAdd(false)} aria-label="Close add client dialog"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleAdd} className="p-5 space-y-3">
              {err && <p role="alert" className="text-xs text-[var(--loom-danger)]">{err}</p>}
              <div>
                <label htmlFor="cli-name" className="block text-xs text-[var(--loom-text-muted)] mb-1">Organization name</label>
                <input id="cli-name" type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs" />
              </div>
              <div>
                <label htmlFor="cli-ind" className="block text-xs text-[var(--loom-text-muted)] mb-1">Industry</label>
                <input id="cli-ind" type="text" value={industry} onChange={(e) => setIndustry(e.target.value)} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cli-reg" className="block text-xs text-[var(--loom-text-muted)] mb-1">Region</label>
                  <input id="cli-reg" type="text" value={region} onChange={(e) => setRegion(e.target.value)} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs" />
                </div>
                <div>
                  <label htmlFor="cli-acv" className="block text-xs text-[var(--loom-text-muted)] mb-1">Annual value (USD)</label>
                  <input id="cli-acv" type="number" min={0} value={acv} onChange={(e) => setAcv(Number(e.target.value))} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs font-mono" />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs rounded border border-[var(--loom-border)]">Cancel</button>
                <button type="submit" disabled={creating} className="px-4 py-1.5 text-xs font-semibold rounded bg-[#51E0BE] text-[#071411] disabled:opacity-60">{creating ? 'Creating…' : 'Create Client'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// SERVICE CATALOG
// ============================================================================
export const ServiceCatalogView: React.FC = () => {
  const { state, activeRole, createServiceOffering } = useWorkspace();
  const [selectedId, setSelectedId] = useState<string>(state?.services[0]?.id ?? '');
  const [qty, setQty] = useState(4);
  const [discount, setDiscount] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [svcName, setSvcName] = useState('');
  const [svcCat, setSvcCat] = useState('Assurance & Risk');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcPrice, setSvcPrice] = useState(2500);
  const [svcModel, setSvcModel] = useState<PricingModel>('fixed_price');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!showCreate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !creating) setShowCreate(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCreate, creating]);

  if (!state) return null;
  const selected = state.services.find((s) => s.id === selectedId) ?? state.services[0];
  const canWrite = hasPermission(activeRole, 'catalog.write');
  const quote = selected
    ? calculateServicePrice({
        model: selected.pricingModel,
        unitPrice: selected.unitPrice,
        quantity: qty,
        discountPercent: discount,
        currency: selected.currency,
      })
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Service Catalog</h1>
          <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
            {state.services.length} configurable service blueprint(s) · 6 pricing models.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#51E0BE] text-[#071411]"
          >
            <Plus className="w-4 h-4" />
            Create Service Offering
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg divide-y divide-[var(--loom-border)] overflow-hidden">
          {state.services.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSelectedId(s.id);
                setDiscount(s.discountPercent);
              }}
              className={`w-full text-left p-4 space-y-1 transition-colors ${
                selected?.id === s.id ? 'bg-[var(--loom-elevated)]' : 'hover:bg-[var(--loom-surface)]'
              }`}
            >
              <div className="font-mono text-[10px] text-[var(--loom-info)]">{s.category}</div>
              <div className="text-sm font-semibold">{s.name}</div>
              <div className="flex items-center justify-between text-xs font-mono text-[var(--loom-text-muted)]">
                <span>{s.pricingModel.replace(/_/g, ' ')}</span>
                <span className="tabular-nums text-[var(--loom-text)]">{formatCurrency(s.unitPrice, s.currency)}</span>
              </div>
            </button>
          ))}
        </div>

        <div className="xl:col-span-7 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5 space-y-5">
          {selected && quote && (
            <>
              <div>
                <div className="font-mono text-[11px] text-[var(--loom-info)]">{selected.category}</div>
                <h2 className="text-lg font-semibold mt-0.5">{selected.name}</h2>
                <p className="text-xs text-[var(--loom-text-secondary)] mt-2 leading-relaxed">{selected.description}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-3 border-t border-[var(--loom-border)]">
                <div>
                  <div className="font-mono text-[11px] text-[var(--loom-text-muted)] mb-1">Required documents</div>
                  {selected.requiredDocuments.map((d) => <div key={d} className="py-0.5">· {d}</div>)}
                </div>
                <div>
                  <div className="font-mono text-[11px] text-[var(--loom-text-muted)] mb-1">Deliverables</div>
                  {selected.deliverables.map((d) => <div key={d} className="py-0.5">· {d}</div>)}
                </div>
              </div>
              <div className="pt-4 border-t border-[var(--loom-border)] space-y-3">
                <h3 className="text-xs font-mono text-[var(--loom-accent)]">Live Quote Estimator</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cat-qty" className="block text-xs text-[var(--loom-text-muted)] mb-1">Quantity</label>
                    <input id="cat-qty" type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs font-mono" />
                  </div>
                  <div>
                    <label htmlFor="cat-disc" className="block text-xs text-[var(--loom-text-muted)] mb-1">Discount (%)</label>
                    <input id="cat-disc" type="number" min={0} max={90} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs font-mono" />
                  </div>
                </div>
                <div className="flex items-baseline justify-between pt-2">
                  <span className="font-mono text-xs text-[var(--loom-text-muted)]">{quote.formulaNote}</span>
                  <span className="font-display text-2xl font-semibold tabular-nums">{formatCurrency(quote.total, quote.currency)}</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65" role="dialog" aria-modal="true" aria-label="Create service offering">
          <div className="w-full max-w-md border border-[var(--loom-border-strong)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--loom-border)] flex items-center justify-between">
              <h2 className="text-sm font-semibold">Create Service Offering</h2>
              <button type="button" onClick={() => setShowCreate(false)} aria-label="Close dialog"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (creating) return;
                if (!svcName.trim()) return;
                if (!Number.isFinite(svcPrice) || svcPrice < 0) return;
                setCreating(true);
                try {
                  await createServiceOffering({
                    name: svcName.trim().slice(0, 120),
                    category: svcCat.trim().slice(0, 80) || 'General',
                    description: svcDesc.trim().slice(0, 2000) || 'Custom managed AI service offering.',
                    outcomes: ['Evidence-backed delivery dossier'],
                    scopeInclusions: ['Standard intake and policy mapping'],
                    scopeExclusions: ['Legal counsel'],
                    requiredInfo: ['Subject entity', 'Target deadline'],
                    requiredDocuments: ['Primary scope document'],
                    requiredRoles: ['ops_manager', 'analyst'],
                    agentIds: ['intake', 'document_intelligence', 'planning', 'communication'],
                    workflowId: state.workflows[0]?.id ?? '',
                    slaFirstResponseMinutes: 60,
                    slaResolutionMinutes: 960,
                    approvalRequired: true,
                    deliverables: ['Final Service Dossier'],
                    pricingModel: svcModel,
                    unitPrice: svcPrice,
                    currency: 'USD',
                    billingPeriod: 'one_time',
                    discountPercent: 0,
                    estimatedHours: 8,
                    published: true,
                  });
                  setShowCreate(false);
                  setSvcName('');
                  setSvcDesc('');
                } finally {
                  setCreating(false);
                }
              }}
              className="p-5 space-y-3"
            >
              <div>
                <label htmlFor="ns-name" className="block text-xs text-[var(--loom-text-muted)] mb-1">Service name</label>
                <input id="ns-name" required type="text" value={svcName} onChange={(e) => setSvcName(e.target.value)} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ns-cat" className="block text-xs text-[var(--loom-text-muted)] mb-1">Category</label>
                  <input id="ns-cat" type="text" value={svcCat} onChange={(e) => setSvcCat(e.target.value)} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs" />
                </div>
                <div>
                  <label htmlFor="ns-price" className="block text-xs text-[var(--loom-text-muted)] mb-1">Unit price (USD)</label>
                  <input id="ns-price" type="number" min={0} value={svcPrice} onChange={(e) => setSvcPrice(Number(e.target.value))} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs font-mono" />
                </div>
              </div>
              <div>
                <label htmlFor="ns-model" className="block text-xs text-[var(--loom-text-muted)] mb-1">Pricing model</label>
                <select id="ns-model" value={svcModel} onChange={(e) => setSvcModel(e.target.value as PricingModel)} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs">
                  <option value="fixed_price">Fixed price</option>
                  <option value="monthly_retainer">Monthly retainer</option>
                  <option value="per_request">Per request</option>
                  <option value="tiered">Tiered volume</option>
                  <option value="usage_based">Usage based</option>
                  <option value="custom_enterprise">Custom enterprise</option>
                </select>
              </div>
              <div>
                <label htmlFor="ns-desc" className="block text-xs text-[var(--loom-text-muted)] mb-1">Description</label>
                <textarea id="ns-desc" rows={3} value={svcDesc} onChange={(e) => setSvcDesc(e.target.value)} className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-3 py-1.5 text-xs" />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 text-xs rounded border border-[var(--loom-border)]">Cancel</button>
                <button type="submit" disabled={creating} className="px-4 py-1.5 text-xs font-semibold rounded bg-[#51E0BE] text-[#071411] disabled:opacity-60">{creating ? 'Saving…' : 'Save Service'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// ENGAGEMENTS
// ============================================================================
export const EngagementsView: React.FC = () => {
  const { state } = useWorkspace();
  if (!state) return null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Engagements</h1>
        <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">Active service contracts, monthly value, and SLA attainment.</p>
      </div>
      <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--loom-border)] text-[var(--loom-text-muted)] font-mono">
                <th className="py-2.5 px-4 font-medium">Contract</th>
                <th className="py-2.5 px-4 font-medium">Client</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Monthly Value</th>
                <th className="py-2.5 px-4 font-medium text-right">SLA Attainment</th>
                <th className="py-2.5 px-4 font-medium text-right">Term End</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--loom-border)]">
              {state.engagements.map((eng) => {
                const cli = state.clients.find((c) => c.id === eng.clientOrgId);
                return (
                  <tr key={eng.id} className="hover:bg-[var(--loom-surface)]">
                    <td className="py-3 px-4">
                      <div className="font-mono text-[11px] text-[var(--loom-accent)]">{eng.contractRef}</div>
                      <div className="font-medium">{eng.title}</div>
                    </td>
                    <td className="py-3 px-4 text-[var(--loom-text-secondary)]">{cli?.name}</td>
                    <td className="py-3 px-4 font-mono capitalize text-[var(--loom-text-secondary)]">{eng.status.replace('_', ' ')}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatCurrency(eng.monthlyValue, eng.currency)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--loom-accent)]">{eng.slaAttainmentPercent}%</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--loom-text-muted)]">{eng.endDate}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SERVICE ANALYTICS & SLA ENGINE
// ============================================================================
export const ServiceAnalyticsView: React.FC = () => {
  const { state } = useWorkspace();
  if (!state) return null;

  const rows = state.cases.map((c) => {
    const pol = resolveSlaPolicy(state.slaPolicies, c.slaPolicyId);
    const evalRes = evaluateCaseSla({
      createdAt: c.createdAt,
      priority: c.priority,
      caseStatus: c.status,
      pausedMinutes: c.slaPausedMinutes,
      policy: pol,
    });
    return { c, pol, evalRes };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Service Analytics & SLA Engine</h1>
        <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
          Timezone, business-hour, holiday, and pause-aware SLA calculations derived directly from workspace records.
        </p>
      </div>
      <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--loom-border)] text-[var(--loom-text-muted)] font-mono">
                <th className="py-2.5 px-4 font-medium">Case</th>
                <th className="py-2.5 px-4 font-medium">Policy</th>
                <th className="py-2.5 px-4 font-medium">SLA Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Elapsed</th>
                <th className="py-2.5 px-4 font-medium text-right">Target</th>
                <th className="py-2.5 px-4 font-medium text-right">Consumed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--loom-border)]">
              {rows.map(({ c, pol, evalRes }) => (
                <tr key={c.id} className="hover:bg-[var(--loom-surface)]">
                  <td className="py-3 px-4">
                    <span className="font-mono text-[11px] text-[var(--loom-accent)] mr-2">{c.caseNumber}</span>
                    <span className="font-medium">{c.title}</span>
                  </td>
                  <td className="py-3 px-4 text-[var(--loom-text-muted)]">{pol.name}</td>
                  <td className="py-3 px-4 font-mono">
                    <span
                      className={
                        evalRes.status === 'breached'
                          ? 'text-[var(--loom-danger)]'
                          : evalRes.status === 'at_risk'
                            ? 'text-[var(--loom-warn)]'
                            : 'text-[var(--loom-accent)]'
                      }
                    >
                      {evalRes.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{formatDurationMinutes(evalRes.elapsedBusinessMinutes)}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{formatDurationMinutes(evalRes.targetBusinessMinutes)}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{evalRes.percentConsumed}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SERVICE ECONOMICS
// ============================================================================
export const ServiceEconomicsView: React.FC = () => {
  const { state, activeRole, updateUnitCosts } = useWorkspace();
  const canEdit =
    isProviderRole(activeRole) &&
    hasPermission(activeRole, 'economics.read') &&
    (activeRole === 'provider_owner' || activeRole === 'delivery_director');

  const breakdown = useMemo(() => {
    if (!state) return [];
    return state.cases.map((c) => {
      const svc = state.services.find((s) => s.id === c.serviceId);
      const runs = state.agentRuns.filter((r) => r.caseId === c.id);
      const resCount = state.research.filter((r) => r.caseId === c.id).length;
      const toolCount = state.integrations.reduce(
        (sum, i) => sum + i.executions.filter((e) => e.caseId === c.id).length,
        0,
      );
      const econ = deriveCaseEconomics({
        serviceCase: c,
        agentRuns: runs,
        researchCount: resCount,
        connectorExecutionsCount: toolCount,
        allocatedRevenue: svc?.unitPrice ?? 0,
        unitCosts: state.unitCosts,
      });
      return { c, econ };
    });
  }, [state]);

  if (!state) return null;
  const uc = state.unitCosts;
  const chartData = breakdown.map(({ c, econ }) => ({
    case: c.caseNumber.replace('CS-2026-', '#'),
    Labor: econ.specialistLaborCost,
    AI: Math.round((econ.aiInferenceCost + econ.researchCost + econ.connectorCost) * 100) / 100,
    Overhead: econ.infraOverhead,
    Revenue: econ.estimatedRevenue,
  }));

  const setNum = (key: keyof typeof uc, val: string) => {
    const n = Math.max(0, Number(val) || 0);
    updateUnitCosts({ ...uc, [key]: n });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Service Economics</h1>
        <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
          All figures below are <strong>estimated operational derivations</strong> (not confirmed financial accounting). Edit any unit rate to recalculate live.
        </p>
      </div>

      <section className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5">
        <h2 className="text-xs font-mono text-[var(--loom-accent)] mb-3">Configurable Unit Cost Assumptions ({uc.currency})</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { id: 'uc-in', label: 'Nebius in / 1k tok', key: 'nebiusInputPer1kTokens' as const, step: '0.0001' },
            { id: 'uc-out', label: 'Nebius out / 1k tok', key: 'nebiusOutputPer1kTokens' as const, step: '0.0001' },
            { id: 'uc-tav', label: 'Tavily / query', key: 'tavilyQueryCost' as const, step: '0.005' },
            { id: 'uc-comp', label: 'Composio / call', key: 'composioExecutionCost' as const, step: '0.005' },
            { id: 'uc-lab', label: 'Specialist / hour', key: 'specialistHourlyRate' as const, step: '5' },
            { id: 'uc-inf', label: 'Infra / case', key: 'infraOverheadPerCase' as const, step: '1' },
          ].map((f) => (
            <div key={f.id}>
              <label htmlFor={f.id} className="block text-[11px] text-[var(--loom-text-muted)] mb-1">{f.label}</label>
              <input
                id={f.id}
                type="number"
                step={f.step}
                min={0}
                disabled={!canEdit}
                value={uc[f.key]}
                onChange={(e) => setNum(f.key, e.target.value)}
                className="w-full bg-[var(--loom-bg)] border border-[var(--loom-border)] rounded px-2.5 py-1.5 text-xs font-mono tabular-nums disabled:opacity-60"
              />
            </div>
          ))}
        </div>
      </section>

      <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-4 h-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(154,173,176,0.14)" />
            <XAxis dataKey="case" tick={{ fontSize: 11, fill: '#8FA3A7' }} />
            <YAxis tick={{ fontSize: 11, fill: '#8FA3A7' }} />
            <Tooltip contentStyle={{ background: '#101A22', border: '1px solid rgba(154,173,176,0.25)', fontSize: 12, color: '#EFF2ED' }} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="Labor" stackId="a" fill="#F0B965" />
            <Bar dataKey="AI" stackId="a" fill="#83AFFF" />
            <Bar dataKey="Overhead" stackId="a" fill="#6E8287" />
            <Bar dataKey="Revenue" fill="#51E0BE" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg divide-y divide-[var(--loom-border)]">
        {breakdown.map(({ c, econ }) => (
          <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="min-w-0">
              <div className="font-semibold">
                <span className="font-mono text-[var(--loom-accent)] mr-2">{c.caseNumber}</span>
                {c.title}
              </div>
              <div className="font-mono text-[11px] text-[var(--loom-text-muted)] mt-0.5">{econ.derivation}</div>
            </div>
            <div className="flex items-center gap-6 font-mono tabular-nums shrink-0">
              <div><span className="text-[var(--loom-text-muted)]">Cost </span>{formatCurrency(econ.totalEstimatedCost, uc.currency)}</div>
              <div><span className="text-[var(--loom-text-muted)]">Rev </span>{formatCurrency(econ.estimatedRevenue, uc.currency)}</div>
              <div className="text-[var(--loom-accent)] font-semibold">
                {econ.estimatedMarginPercent !== null ? `${econ.estimatedMarginPercent}%` : '—'}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// KNOWLEDGE CENTER
// ============================================================================
export const KnowledgeCenterView: React.FC = () => {
  const { state } = useWorkspace();
  const [selectedId, setSelectedId] = useState(state?.knowledgeDocs[0]?.id ?? '');
  if (!state) return null;
  const doc = state.knowledgeDocs.find((k) => k.id === selectedId) ?? state.knowledgeDocs[0];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Knowledge Center</h1>
        <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">Standard operating procedures and agent grounding playbooks.</p>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg divide-y divide-[var(--loom-border)]">
          {state.knowledgeDocs.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setSelectedId(k.id)}
              className={`w-full text-left p-4 space-y-1 ${doc?.id === k.id ? 'bg-[var(--loom-elevated)]' : 'hover:bg-[var(--loom-surface)]'}`}
            >
              <div className="font-mono text-[10px] text-[var(--loom-info)]">{k.category}</div>
              <div className="text-sm font-semibold">{k.title}</div>
              <div className="text-xs text-[var(--loom-text-muted)]">{k.summary}</div>
            </button>
          ))}
        </div>
        <div className="xl:col-span-8 border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-6 space-y-3">
          {doc ? (
            <>
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--loom-text-muted)]">
                <BookOpen className="w-4 h-4 text-[var(--loom-accent)]" />
                <span>{doc.category} · Updated {doc.updatedAt}</span>
              </div>
              <h2 className="text-lg font-semibold">{doc.title}</h2>
              <p className="text-sm text-[var(--loom-text-secondary)] leading-relaxed whitespace-pre-wrap">{doc.content}</p>
            </>
          ) : (
            <p className="text-xs text-[var(--loom-text-muted)]">No knowledge documents yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// ADMIN & SETTINGS
// ============================================================================
export const AdminAndSettingsView: React.FC<{ mode: 'admin' | 'settings' }> = ({ mode }) => {
  const {
    state,
    runtime,
    consoleTheme,
    setConsoleTheme,
    soundEnabled,
    setSoundEnabled,
    executionMode,
    setExecutionMode,
    isDemoSession,
  } = useWorkspace();
  if (!state) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">{mode === 'admin' ? 'Administration' : 'Settings'}</h1>
        <p className="text-sm text-[var(--loom-text-muted)] mt-0.5">
          Workspace: {state.workspace.name} ({isDemoSession ? 'Illustrative demo session' : 'Authenticated Firestore workspace'})
        </p>
      </div>

      {mode === 'admin' ? (
        <div className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--loom-border)]">
            <h2 className="text-sm font-semibold">Workspace Members ({state.members.length})</h2>
          </div>
          <div className="divide-y divide-[var(--loom-border)]">
            {state.members.map((m) => (
              <div key={m.userId} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold">{m.displayName}</div>
                  <div className="text-[var(--loom-text-muted)]">{m.title || ROLE_LABELS[m.role]}</div>
                </div>
                <div className="font-mono text-[11px] text-[var(--loom-info)]">
                  {ROLE_LABELS[m.role]} · {m.status}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold">Console Preferences</h2>
            <div className="flex items-center justify-between text-xs">
              <span>Provider console theme</span>
              <button
                type="button"
                onClick={() => setConsoleTheme(consoleTheme === 'dark' ? 'light' : 'dark')}
                className="px-3 py-1.5 rounded border border-[var(--loom-border)] capitalize"
              >
                {consoleTheme}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span>Default execution mode</span>
              <button
                type="button"
                onClick={() => setExecutionMode(executionMode === 'live' ? 'simulated_demo' : 'live')}
                className="px-3 py-1.5 rounded border border-[var(--loom-border)] font-mono"
              >
                {executionMode === 'live' ? 'Live API' : 'Simulated demo'}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span>Subtle notification tones</span>
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[var(--loom-border)]"
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {soundEnabled ? 'Enabled' : 'Muted'}
              </button>
            </div>
          </section>

          <section className="border border-[var(--loom-border)] bg-[var(--loom-foundation)] rounded-lg p-5 space-y-3">
            <h2 className="text-sm font-semibold">Server-Side Partner Runtime Status</h2>
            <p className="text-xs text-[var(--loom-text-muted)]">
              API keys are stored exclusively in server environment variables (Settings → Secrets) and never exposed to the browser.
            </p>
            <dl className="divide-y divide-[var(--loom-border)] text-xs">
              {[
                { label: 'Nebius Token Factory', ok: runtime.nebiusConfigured, meta: runtime.nebiusModelId },
                { label: 'Tavily Search API', ok: runtime.tavilyConfigured, meta: 'TAVILY_API_KEY' },
                { label: 'Composio Execution API', ok: runtime.composioConfigured, meta: 'COMPOSIO_API_KEY' },
                { label: 'Firebase Auth & Firestore', ok: runtime.firebaseConfigured, meta: 'Provisioned' },
              ].map((item) => (
                <div key={item.label} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <dt className="font-medium">{item.label}</dt>
                    <dd className="font-mono text-[10px] text-[var(--loom-text-muted)]">{item.meta}</dd>
                  </div>
                  <span className={`font-mono text-[11px] inline-flex items-center gap-1 ${item.ok ? 'text-[var(--loom-accent)]' : 'text-[var(--loom-warn)]'}`}>
                    {item.ok && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {item.ok ? 'Configured' : 'Not configured'}
                  </span>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </div>
  );
};
