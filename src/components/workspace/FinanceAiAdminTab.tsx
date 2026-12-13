import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ShieldCheck,
  Upload,
  UserPlus,
  Sparkles,
  Download,
  ExternalLink,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  AuditLogRecord,
  BusinessDirectoryRecord,
  CompanyMemberRecord,
  CompanyRecord,
  DisputeRecord,
  ExpenseRecord,
  LeadRecord,
  LeadStatus,
  PaymentRecord,
  PlanRecord,
  PlatformSettingsRecord,
  VerificationRequestRecord,
} from '../../types/trade';

export const FinanceWorkspace: React.FC = () => {
  const { company, apiFetch, notify } = useAuth();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);

  // Payment form
  const [payeeId, setPayeeId] = useState('');
  const [payType, setPayType] = useState<PaymentRecord['paymentType']>('Advance');
  const [payAmt, setPayAmt] = useState(5000);
  const [payCurr, setPayCurr] = useState('USD');
  const [payMethod, setPayMethod] = useState<PaymentRecord['method']>('Wire Transfer (Manual Record)');
  const [payStatus, setPayStatus] = useState<PaymentRecord['status']>('Pending');

  // Expense form
  const [expCat, setExpCat] = useState<ExpenseRecord['category']>('Freight');
  const [expAmt, setExpAmt] = useState(450);
  const [expDesc, setExpDesc] = useState('');

  const load = async () => {
    const [pRes, eRes] = await Promise.all([
      apiFetch<{ payments: PaymentRecord[] }>('/api/operations/finance/payments'),
      apiFetch<{ expenses: ExpenseRecord[] }>('/api/operations/finance/expenses'),
    ]);
    setPayments(pRes.payments || []);
    setExpenses(eRes.expenses || []);
  };

  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const stats = useMemo(() => {
    const inflow = payments
      .filter((p) => p.payeeCompanyId === company?.id && p.status === 'Paid')
      .reduce((s, p) => s + p.amountUsd, 0);
    const outflowPay = payments
      .filter((p) => p.payerCompanyId === company?.id && p.status === 'Paid')
      .reduce((s, p) => s + p.amountUsd, 0);
    const outstanding = payments
      .filter((p) => p.status === 'Pending' || p.status === 'Partially Paid' || p.status === 'Overdue')
      .reduce((s, p) => s + p.amountUsd, 0);
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    return {
      inflow,
      outflowPay,
      outstanding,
      totalExpenses,
      netPnl: inflow - outflowPay - totalExpenses,
      chart: [
        { name: 'Paid Inflows', Amount: inflow },
        { name: 'Paid Outflows', Amount: outflowPay },
        { name: 'Trade Expenses', Amount: totalExpenses },
        { name: 'Outstanding', Amount: outstanding },
      ],
    };
  }, [payments, expenses, company?.id]);

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/operations/finance/payments', {
        method: 'POST',
        body: JSON.stringify({
          payeeCompanyId: payeeId || company?.id || 'external',
          paymentType: payType,
          amount: Number(payAmt),
          currency: payCurr,
          method: payMethod,
          status: payStatus,
        }),
      });
      notify('Payment record saved.', 'success');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const recordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/operations/finance/expenses', {
        method: 'POST',
        body: JSON.stringify({
          category: expCat,
          amount: Number(expAmt),
          currency: 'USD',
          description: expDesc,
          incurredDate: new Date().toISOString().slice(0, 10),
        }),
      });
      notify('Expense recorded.', 'success');
      setExpDesc('');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Trade Payments, Expenses & P&L Ledger</h2>
        <p className="text-xs text-slate-500">
          Track multi-currency invoices, advance/partial settlements, freight/duty expenses, and profit & loss. TradeBridge Global does not hold escrow funds; live gateway charges require an authorized payment provider key.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Recorded Paid Inflows" value={`$${stats.inflow.toLocaleString()}`} />
        <Kpi label="Recorded Trade Expenses" value={`$${stats.totalExpenses.toLocaleString()}`} />
        <Kpi label="Outstanding Receivables/Payables" value={`$${stats.outstanding.toLocaleString()}`} />
        <Kpi label="Net Recorded P&L" value={`$${stats.netPnl.toLocaleString()}`} accent />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 h-72">
          <div className="text-xs font-semibold mb-3">Financial Summary (USD Equivalent)</div>
          <ResponsiveContainer width="100%" height="88%">
            <BarChart data={stats.chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="Amount" fill="#0d9488" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <form onSubmit={recordPayment} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="text-xs font-semibold">Record Manual / Sandbox Payment Entry</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <input placeholder="Payee Company ID" value={payeeId} onChange={(e) => setPayeeId(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <select value={payType} onChange={(e) => setPayType(e.target.value as any)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                <option value="Advance">Advance</option>
                <option value="Partial">Partial</option>
                <option value="Final">Final</option>
                <option value="Freight">Freight</option>
                <option value="Customs">Customs</option>
              </select>
              <input type="number" required placeholder="Amount" value={payAmt} onChange={(e) => setPayAmt(Number(e.target.value))} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
              <input placeholder="Currency" value={payCurr} onChange={(e) => setPayCurr(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as any)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                <option value="Wire Transfer (Manual Record)">Wire Transfer (Manual Record)</option>
                <option value="Letter of Credit (Manual Record)">Letter of Credit (Manual Record)</option>
                <option value="Sandbox Gateway">Sandbox Gateway</option>
              </select>
              <select value={payStatus} onChange={(e) => setPayStatus(e.target.value as any)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                <option value="Pending">Pending</option>
                <option value="Partially Paid">Partially Paid</option>
                <option value="Paid">Paid</option>
              </select>
            </div>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">Save Payment Record</button>
          </form>

          <form onSubmit={recordExpense} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="text-xs font-semibold">Log Trade Expense</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select value={expCat} onChange={(e) => setExpCat(e.target.value as any)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                <option value="Freight">Freight</option>
                <option value="Insurance">Insurance</option>
                <option value="Packaging">Packaging</option>
                <option value="Customs Duty">Customs Duty</option>
                <option value="Brokerage">Brokerage</option>
                <option value="Bank Charges">Bank Charges</option>
                <option value="Inspection">Inspection</option>
                <option value="Other">Other</option>
              </select>
              <input type="number" required placeholder="Amount USD" value={expAmt} onChange={(e) => setExpAmt(Number(e.target.value))} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
              <input required placeholder="Expense Description" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            </div>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0F172A] dark:bg-teal-600 rounded-lg cursor-pointer">Add Expense</button>
          </form>
        </div>
      </div>
    </div>
  );
};

export const CompanyAndTeamWorkspace: React.FC = () => {
  const { company, apiFetch, notify, refreshProfile } = useAuth();
  const [members, setMembers] = useState<CompanyMemberRecord[]>([]);
  const [plans, setPlans] = useState<PlanRecord[]>([]);

  // Verification upload
  const [taxId, setTaxId] = useState(company?.taxId || '');
  const [gstin, setGstin] = useState(company?.gstin || '');
  const [iecNumber, setIecNumber] = useState(company?.iecNumber || '');
  const [verFiles, setVerFiles] = useState<FileList | null>(null);

  // Team invite
  const [memName, setMemName] = useState('');
  const [memEmail, setMemEmail] = useState('');
  const [memPass, setMemPass] = useState('');
  const [memRole, setMemRole] = useState<'manager' | 'operator' | 'viewer'>('operator');

  useEffect(() => {
    if (company) {
      apiFetch<{ members: CompanyMemberRecord[] }>(`/api/companies/${company.id}/members`)
        .then((r) => setMembers(r.members || []))
        .catch(() => {});
    }
    apiFetch<{ plans: PlanRecord[] }>('/api/ecosystem/plans')
      .then((r) => setPlans(r.plans || []))
      .catch(() => {});
  }, [company?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const submitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;
    try {
      const form = new FormData();
      form.append('taxId', taxId);
      form.append('gstin', gstin);
      form.append('iecNumber', iecNumber);
      if (verFiles) {
        Array.from(verFiles).forEach((f) => form.append('documents', f));
      }
      await apiFetch(`/api/companies/${company.id}/verification`, {
        method: 'POST',
        body: form,
      });
      await refreshProfile();
      notify('Verification documents submitted securely for admin review.', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const addMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;
    try {
      await apiFetch(`/api/companies/${company.id}/members`, {
        method: 'POST',
        body: JSON.stringify({
          fullName: memName,
          email: memEmail,
          password: memPass,
          teamRole: memRole,
          permissions: memRole === 'manager' ? ['orders', 'rfqs', 'documents'] : ['rfqs'],
        }),
      });
      notify('Team member added.', 'success');
      setMemName('');
      setMemEmail('');
      setMemPass('');
      const r = await apiFetch<{ members: CompanyMemberRecord[] }>(`/api/companies/${company.id}/members`);
      setMembers(r.members || []);
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  if (!company) {
    return <div className="p-6 text-sm text-slate-500">No company linked to this user account.</div>;
  }

  return (
    <div className="space-y-8">
      <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">{company.registrationCountry} · {company.businessTypes.join(', ')}</div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 mt-1">
            {company.name}
            {company.verificationStatus === 'Verified' && <ShieldCheck className="w-5 h-5 text-teal-600" />}
          </h2>
          <div className="text-xs text-slate-500 mt-1">Verification Status: <span className="font-semibold text-teal-700 dark:text-teal-400">{company.verificationStatus}</span></div>
        </div>
        <div className="text-xs font-mono text-slate-500">ID: {company.id}</div>
      </div>

      {/* Private Verification Documents */}
      <form onSubmit={submitVerification} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Upload className="w-4 h-4 text-teal-600" />
          Company Compliance & Verification (Private Storage)
        </div>
        <p className="text-xs text-slate-500">
          Verified badges are granted only after administrator review. Uploaded registration certificates, Tax IDs, GSTIN, and IEC numbers are never publicly visible.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input placeholder="Tax ID / EIN / VAT" value={taxId} onChange={(e) => setTaxId(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <input placeholder="GSTIN (where applicable)" value={gstin} onChange={(e) => setGstin(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <input placeholder="IEC Number (where applicable)" value={iecNumber} onChange={(e) => setIecNumber(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
        </div>
        <input type="file" multiple onChange={(e) => setVerFiles(e.target.files)} className="text-xs" />
        <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
          Submit for Verification
        </button>
      </form>

      {/* Team Members */}
      <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <UserPlus className="w-4 h-4 text-teal-600" />
          Team Members & Permissions ({members.length})
        </div>
        <form onSubmit={addMember} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          <input required placeholder="Full Name" value={memName} onChange={(e) => setMemName(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <input required type="email" placeholder="Work Email" value={memEmail} onChange={(e) => setMemEmail(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <input required type="password" minLength={8} placeholder="Temp Password" value={memPass} onChange={(e) => setMemPass(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <select value={memRole} onChange={(e) => setMemRole(e.target.value as any)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
            <option value="manager">Manager</option>
            <option value="operator">Operator</option>
            <option value="viewer">Viewer</option>
          </select>
          <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-teal-600 rounded-lg cursor-pointer">Add Member</button>
        </form>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
          {members.map((m) => (
            <div key={m.id} className="py-2.5 flex justify-between">
              <span className="font-medium">{m.fullName} ({m.email})</span>
              <span className="font-mono text-slate-500">{m.teamRole} · {m.status}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Subscription Plan Switcher */}
      <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="text-sm font-bold text-slate-900 dark:text-white">Active Subscription Plan</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {plans.map((p) => (
            <div key={p.id} className={`p-3.5 rounded-xl border text-xs space-y-2 ${company.planId === p.id ? 'border-teal-600 bg-teal-50/40 dark:bg-teal-950/20' : 'border-slate-200 dark:border-slate-800'}`}>
              <div className="font-bold">{p.name}</div>
              <div className="font-mono text-teal-700 dark:text-teal-400">
                {p.code === 'ENTERPRISE' ? 'Custom' : p.monthlyPrice === 0 ? 'Free' : `₹${p.monthlyPrice}/mo`}
              </div>
              <button
                onClick={async () => {
                  await apiFetch('/api/ecosystem/subscriptions/subscribe', {
                    method: 'POST',
                    body: JSON.stringify({ planId: p.id }),
                  });
                  await refreshProfile();
                  notify(`Subscribed to ${p.name}.`, 'success');
                }}
                className="w-full py-1.5 font-semibold text-white bg-[#0F172A] dark:bg-teal-600 rounded cursor-pointer"
              >
                {company.planId === p.id ? 'Current Plan' : 'Activate'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AiTradeAssistant: React.FC = () => {
  const { apiFetch, notify } = useAuth();
  const [mode, setMode] = useState<'general' | 'document_analysis' | 'quotation_comparison' | 'message_draft' | 'translation' | 'order_summary' | 'checklist' | 'cost_help'>('general');
  const [prompt, setPrompt] = useState('');
  const [documentText, setDocumentText] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('Spanish');
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(false);

  const askAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ reply: string }>('/api/ecosystem/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          prompt,
          mode,
          documentText: documentText || undefined,
          targetLanguage: mode === 'translation' ? targetLanguage : undefined,
          includeWorkspaceContext: true,
        }),
      });
      setReply(res.reply);
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-teal-600" />
          AI Trade Assistant
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Uses strictly your authorized company workspace records. Compliance guidance includes official source recommendations for licensed verification.
        </p>
      </div>

      <form onSubmit={askAssistant} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Assistant Capability</label>
            <select value={mode} onChange={(e) => setMode(e.target.value as any)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
              <option value="general">Import-Export Guidance & Incoterms</option>
              <option value="document_analysis">Analyze Trade Document / Missing Fields</option>
              <option value="quotation_comparison">Compare Supplier Quotations</option>
              <option value="message_draft">Draft Professional Business Message</option>
              <option value="translation">Translate Buyer-Supplier Conversation</option>
              <option value="order_summary">Summarize Workspace Orders & Shipments</option>
              <option value="checklist">Generate Shipment Compliance Checklist</option>
              <option value="cost_help">Landed Cost & Margin Structuring</option>
            </select>
          </div>
          {mode === 'translation' && (
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Target Language</label>
              <input value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            </div>
          )}
        </div>

        {(mode === 'document_analysis' || mode === 'translation' || mode === 'quotation_comparison') && (
          <textarea
            rows={4}
            placeholder="Paste invoice text, quotation details, or conversation message to analyze..."
            value={documentText}
            onChange={(e) => setDocumentText(e.target.value)}
            className="w-full p-3 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
          />
        )}

        <textarea
          required
          rows={3}
          placeholder="Ask about export documentation, Incoterms 2020 responsibilities, missing fields in your draft, or summarize your active orders..."
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="w-full p-3 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
        />

        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 rounded-lg cursor-pointer"
        >
          {loading ? 'Analyzing...' : 'Ask Trade Assistant'}
        </button>
      </form>

      {reply && (
        <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
          {reply}
        </div>
      )}
    </div>
  );
};

export const SuperAdminConsole: React.FC = () => {
  const { accessToken, apiFetch, notify } = useAuth();
  const [tab, setTab] = useState<'overview' | 'verifications' | 'crm' | 'directory' | 'disputes' | 'audit' | 'settings'>('overview');
  const [overview, setOverview] = useState<any>(null);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [directory, setDirectory] = useState<BusinessDirectoryRecord[]>([]);

  // New Lead
  const [leadName, setLeadName] = useState('');
  const [leadCountry, setLeadCountry] = useState('');
  const [leadCat, setLeadCat] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadSource, setLeadSource] = useState('');
  const [csvText, setCsvText] = useState('');
  const [inviteLink, setInviteLink] = useState('');

  // New Directory Entry
  const [dirName, setDirName] = useState('');
  const [dirCountry, setDirCountry] = useState('');
  const [dirType, setDirType] = useState('Manufacturer');
  const [dirCat, setDirCat] = useState('');

  const loadAll = async () => {
    const [ov, lRes, dRes] = await Promise.all([
      apiFetch('/api/ecosystem/admin/overview'),
      apiFetch<{ leads: LeadRecord[] }>('/api/ecosystem/crm/leads'),
      apiFetch<{ entries: BusinessDirectoryRecord[] }>('/api/ecosystem/directory'),
    ]);
    setOverview(ov);
    setLeads(lRes.leads || []);
    setDirectory(dRes.entries || []);
  };

  useEffect(() => {
    loadAll();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const decideVerification = async (id: string, status: 'Verified' | 'Rejected' | 'Suspended') => {
    await apiFetch(`/api/ecosystem/admin/verifications/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ status, notes: `Reviewed by Super Admin (${status})` }),
    });
    notify(`Company marked as ${status}.`, 'success');
    loadAll();
  };

  const createLead = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/ecosystem/crm/leads', {
        method: 'POST',
        body: JSON.stringify({
          companyName: leadName,
          country: leadCountry,
          businessType: 'exporter',
          productCategory: leadCat,
          publicEmail: leadEmail,
          publicPhone: leadPhone,
          sourceUrl: leadSource,
        }),
      });
      notify('Lead added to Outreach CRM.', 'success');
      setLeadName('');
      setLeadCountry('');
      setLeadCat('');
      loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const importCsvLeads = async () => {
    const lines = csvText.split('\n').map((l) => l.trim()).filter(Boolean);
    const rows = lines.map((line) => {
      const [companyName, country, productCategory, publicEmail, publicPhone] = line.split(',').map((s) => s.trim());
      return { companyName, country, productCategory, publicEmail, publicPhone };
    });
    const res = await apiFetch<{ created: number; duplicates: number }>('/api/ecosystem/crm/leads/import-csv', {
      method: 'POST',
      body: JSON.stringify({ rows }),
    });
    notify(`Imported ${res.created} leads (${res.duplicates} duplicates skipped).`, 'success');
    setCsvText('');
    loadAll();
  };

  const exportLeadsCsv = () => {
    const header = 'Company Name,Country,Category,Email,Phone,Status\n';
    const body = leads
      .map((l) => `"${l.companyName}","${l.country}","${l.productCategory}","${l.publicEmail || ''}","${l.publicPhone || ''}","${l.status}"`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tradebridge-outreach-leads.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const addDirectoryEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/ecosystem/directory', {
        method: 'POST',
        body: JSON.stringify({
          companyName: dirName,
          country: dirCountry,
          businessType: dirType,
          productCategory: dirCat,
        }),
      });
      notify('Directory entry added as Unclaimed Business.', 'success');
      setDirName('');
      setDirCountry('');
      setDirCat('');
      loadAll();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Super Admin Control Center</h2>
          <p className="text-xs text-slate-500">Live database metrics, compliance approvals, Outreach CRM, Directory management, and audit logs.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['overview', 'verifications', 'crm', 'directory', 'disputes', 'audit', 'settings'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize cursor-pointer ${
                tab === t ? 'bg-[#0F172A] text-white dark:bg-teal-600' : 'bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && overview && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Kpi label="Registered Users" value={String(overview.metrics.totalUsers)} />
          <Kpi label="Companies (Verified)" value={`${overview.metrics.totalCompanies} (${overview.metrics.verifiedCompanies})`} />
          <Kpi label="Pending Verifications" value={String(overview.metrics.pendingVerifications)} accent />
          <Kpi label="Products / RFQs" value={`${overview.metrics.totalProducts} / ${overview.metrics.totalRfqs}`} />
          <Kpi label="Trade Orders" value={String(overview.metrics.totalOrders)} />
          <Kpi label="Active Shipments" value={String(overview.metrics.activeShipments)} />
          <Kpi label="Outreach Leads" value={String(overview.metrics.totalLeads)} />
          <Kpi label="Open Disputes" value={String(overview.metrics.openDisputes)} />
        </div>
      )}

      {tab === 'verifications' && overview && (
        <div className="space-y-3">
          {(overview.verifications as VerificationRequestRecord[]).length === 0 ? (
            <div className="p-8 bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500 text-center">
              No verification requests submitted yet.
            </div>
          ) : (
            (overview.verifications as VerificationRequestRecord[]).map((v) => (
              <div key={v.id} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-sm text-slate-900 dark:text-white">{v.companyName} · {v.status}</div>
                  <div className="text-slate-500 font-mono">Tax ID: {v.taxId || '-'} · GSTIN: {v.gstin || '-'} · IEC: {v.iecNumber || '-'}</div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {v.documents.map((d) => (
                      <button
                        key={d.filePath}
                        onClick={async () => {
                          const res = await fetch(`/api/companies/${v.companyId}/private-doc/${d.filePath}`, {
                            headers: { Authorization: `Bearer ${accessToken}` },
                          });
                          const blob = await res.blob();
                          const url = URL.createObjectURL(blob);
                          window.open(url, '_blank');
                        }}
                        className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 underline cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                        {d.name}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => decideVerification(v.id, 'Verified')} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button onClick={() => decideVerification(v.id, 'Rejected')} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 rounded-lg cursor-pointer">
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'crm' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={createLead} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="text-xs font-bold">Add Prospective Company Lead</div>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Company Name *" value={leadName} onChange={(e) => setLeadName(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input required placeholder="Country *" value={leadCountry} onChange={(e) => setLeadCountry(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input required placeholder="Product Category *" value={leadCat} onChange={(e) => setLeadCat(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input placeholder="Public Business Email" value={leadEmail} onChange={(e) => setLeadEmail(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input placeholder="Public Business Phone" value={leadPhone} onChange={(e) => setLeadPhone(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input placeholder="Permitted Source URL" value={leadSource} onChange={(e) => setLeadSource(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
              </div>
              <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">Save Lead</button>
            </form>

            <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex justify-between items-center">
                <div className="text-xs font-bold">CSV Bulk Lead Import (Company,Country,Category,Email,Phone)</div>
                <button onClick={exportLeadsCsv} className="inline-flex items-center gap-1 text-xs text-teal-700 dark:text-teal-400 cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
              <textarea rows={3} placeholder="Acme Textiles,India,Textiles,sales@acme.example,+91-9825000000" value={csvText} onChange={(e) => setCsvText(e.target.value)} className="w-full p-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
              <button type="button" onClick={importCsvLeads} className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0F172A] dark:bg-teal-600 rounded-lg cursor-pointer">
                Import CSV Rows
              </button>
            </div>
          </div>

          {inviteLink && (
            <div className="p-4 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-xs">
              Generated Voluntary Registration Invite Link: <span className="font-mono select-all">{inviteLink}</span>
            </div>
          )}

          <div className="overflow-x-auto bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500">
                <tr>
                  <th className="py-2.5 px-4">Company</th>
                  <th className="py-2.5 px-4">Country / Category</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Outreach Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {leads.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-4 font-semibold">{l.companyName}</td>
                    <td className="py-2.5 px-4 text-slate-500">{l.country} · {l.productCategory}</td>
                    <td className="py-2.5 px-4">
                      <select
                        value={l.status}
                        onChange={async (e) => {
                          await apiFetch(`/api/ecosystem/crm/leads/${l.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: e.target.value as LeadStatus }),
                          });
                          loadAll();
                        }}
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {['Discovered', 'Contacted', 'Replied', 'Interested', 'Invited', 'Registered', 'Verified', 'Not Interested', 'No Response', 'Do Not Contact'].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-2">
                      {l.publicEmail && (
                        <a href={`mailto:${l.publicEmail}?subject=Invitation to TradeBridge Global`} className="text-teal-700 dark:text-teal-400 underline">Email</a>
                      )}
                      <button
                        onClick={async () => {
                          const res = await apiFetch<{ inviteUrl: string }>(`/api/ecosystem/crm/leads/${l.id}/invite`, { method: 'POST' });
                          setInviteLink(res.inviteUrl);
                          notify('Invitation link generated.', 'success');
                          loadAll();
                        }}
                        className="px-2.5 py-1 bg-teal-600 text-white rounded cursor-pointer"
                      >
                        Invite Link
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'directory' && (
        <div className="space-y-4">
          <form onSubmit={addDirectoryEntry} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input required placeholder="Business Name *" value={dirName} onChange={(e) => setDirName(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input required placeholder="Country *" value={dirCountry} onChange={(e) => setDirCountry(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input required placeholder="Type (Manufacturer)" value={dirType} onChange={(e) => setDirType(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input required placeholder="Product Category *" value={dirCat} onChange={(e) => setDirCat(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded cursor-pointer">Add Directory Listing</button>
          </form>
          <div className="text-xs text-slate-500">Total Directory Records: {directory.length}</div>
        </div>
      )}

      {tab === 'disputes' && overview && (
        <div className="space-y-3">
          {(overview.disputes as DisputeRecord[]).map((d) => (
            <div key={d.id} className="p-4 bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl flex justify-between items-center text-xs">
              <div>
                <div className="font-bold">{d.targetType.toUpperCase()} · {d.reason}</div>
                <div className="text-slate-500">{d.details}</div>
              </div>
              <button
                onClick={async () => {
                  await apiFetch(`/api/ecosystem/admin/disputes/${d.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ status: 'Resolved', resolutionNotes: 'Reviewed and closed' }),
                  });
                  loadAll();
                }}
                className="px-3 py-1 bg-teal-600 text-white rounded cursor-pointer"
              >
                {d.status === 'Resolved' ? 'Resolved' : 'Mark Resolved'}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && overview && (
        <div className="overflow-x-auto bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Resource</th>
                <th className="py-2.5 px-4">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono">
              {(overview.auditLogs as AuditLogRecord[]).map((a) => (
                <tr key={a.id}>
                  <td className="py-2 px-4">{new Date(a.createdAt).toLocaleString()}</td>
                  <td className="py-2 px-4">{a.action}</td>
                  <td className="py-2 px-4">{a.resourceType} ({a.resourceId})</td>
                  <td className="py-2 px-4">{a.actorEmail || a.actorUserId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'settings' && overview?.settings && (
        <SettingsEditor settings={overview.settings} onSaved={loadAll} />
      )}
    </div>
  );
};

const SettingsEditor: React.FC<{ settings: PlatformSettingsRecord; onSaved: () => void }> = ({ settings, onSaved }) => {
  const { apiFetch, notify } = useAuth();
  const [commissionEnabled, setCommissionEnabled] = useState(settings.commissionEnabled);
  const [commissionRatePercent, setCommissionRatePercent] = useState(settings.commissionRatePercent);
  const [freeLaunchListings, setFreeLaunchListings] = useState(settings.freeLaunchListings);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/ecosystem/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({ commissionEnabled, commissionRatePercent, freeLaunchListings }),
    });
    notify('Platform settings saved.', 'success');
    onSaved();
  };

  return (
    <form onSubmit={save} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 max-w-lg text-xs">
      <div className="font-bold text-sm">Platform Commercial & Integration Settings</div>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={freeLaunchListings} onChange={(e) => setFreeLaunchListings(e.target.checked)} />
        Free initial registration & product listings
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={commissionEnabled} onChange={(e) => setCommissionEnabled(e.target.checked)} />
        Enable transaction commission fees (disabled until licensed payment partner active)
      </label>
      <div>
        <label className="block text-slate-500 mb-1">Commission Rate (%)</label>
        <input type="number" step="0.1" value={commissionRatePercent} onChange={(e) => setCommissionRatePercent(Number(e.target.value))} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
      </div>
      <div className="text-slate-500 space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div>SMTP Configured: {settings.smtpConfigured ? 'Yes' : 'No (configure SMTP_* env vars)'}</div>
        <div>S3 Storage Configured: {settings.s3Configured ? 'Yes' : 'Local Private Storage Active'}</div>
        <div>AI Model: {settings.aiModel}</div>
      </div>
      <button type="submit" className="px-4 py-2 font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">Save Platform Settings</button>
    </form>
  );
};

const Kpi: React.FC<{ label: string; value: string; accent?: boolean }> = ({ label, value, accent }) => (
  <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
    <div className="text-xs text-slate-500">{label}</div>
    <div className={`text-xl font-bold font-mono tabular-nums mt-1 ${accent ? 'text-teal-700 dark:text-teal-400' : 'text-slate-900 dark:text-white'}`}>
      {value}
    </div>
  </div>
);
