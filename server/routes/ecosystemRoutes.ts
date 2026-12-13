import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { db } from '../db/store.ts';
import { optionalAuth, requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { notifyUser, recordAudit } from '../services/audit.ts';
import type {
  AuditLogRecord,
  BusinessDirectoryRecord,
  CategoryRecord,
  CompanyRecord,
  DisputeRecord,
  InvitationRecord,
  LeadRecord,
  NotificationRecord,
  OrderRecord,
  OutreachActivityRecord,
  PaymentRecord,
  PlanRecord,
  PlatformSettingsRecord,
  ProductRecord,
  RFQRecord,
  ShipmentRecord,
  SubscriptionRecord,
  UserRecord,
  VerificationRequestRecord,
} from '../../src/types/trade.ts';

const router = Router();

// --- BUSINESS DIRECTORY & CLAIM BUSINESS ---

router.get('/directory', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.toLowerCase().trim() : '';
  const country = typeof req.query.country === 'string' ? req.query.country.toLowerCase().trim() : '';
  const all = await db.findAll<BusinessDirectoryRecord>('BusinessDirectory');
  const filtered = all.filter((b) => {
    if (b.removalRequested) return false;
    if (country && b.country.toLowerCase() !== country) return false;
    if (
      q &&
      !b.companyName.toLowerCase().includes(q) &&
      !b.productCategory.toLowerCase().includes(q) &&
      !b.businessType.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });
  res.json({ entries: filtered });
});

router.post('/directory', requireAuth, requireRole('super_admin'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    companyName: z.string().min(2),
    country: z.string().min(2),
    city: z.string().optional(),
    businessType: z.string().min(2),
    productCategory: z.string().min(2),
    website: z.string().optional(),
    publicEmail: z.string().optional(),
    publicPhone: z.string().optional(),
    sourceUrl: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid directory entry' });

  const duplicate = await db.findOne<BusinessDirectoryRecord>(
    'BusinessDirectory',
    (d) => d.companyName.toLowerCase() === parsed.data.companyName.toLowerCase() && d.country.toLowerCase() === parsed.data.country.toLowerCase()
  );
  if (duplicate) return res.status(409).json({ error: 'Duplicate business detected in directory' });

  const entry = await db.insert<Omit<BusinessDirectoryRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'BusinessDirectory',
    {
      ...parsed.data,
      lastVerifiedDate: new Date().toISOString().slice(0, 10),
      status: 'Unclaimed Business',
    },
    'dir'
  );
  res.status(201).json({ entry });
});

router.post('/directory/:id/claim', requireAuth, async (req: AuthenticatedRequest, res) => {
  const entry = await db.findById<BusinessDirectoryRecord>('BusinessDirectory', req.params.id);
  if (!entry) return res.status(404).json({ error: 'Directory listing not found' });
  if (entry.status !== 'Unclaimed Business') {
    return res.status(400).json({ error: 'Business profile has already been claimed.' });
  }
  const { ownershipProofNotes } = req.body || {};
  if (!ownershipProofNotes || typeof ownershipProofNotes !== 'string') {
    return res.status(400).json({ error: 'Ownership verification details are required before claiming.' });
  }

  const updated = await db.updateById<BusinessDirectoryRecord>('BusinessDirectory', entry.id, {
    status: 'Verification Pending',
    claimedByCompanyId: req.user!.companyId || req.user!.userId,
    claimVerificationNotes: ownershipProofNotes,
  });

  await recordAudit({
    actorUserId: req.user!.userId,
    companyId: req.user!.companyId,
    action: 'DIRECTORY_CLAIM_REQUESTED',
    resourceType: 'BusinessDirectory',
    resourceId: entry.id,
  });

  res.json({ entry: updated });
});

router.post('/directory/:id/removal-request', async (req, res) => {
  const entry = await db.findById<BusinessDirectoryRecord>('BusinessDirectory', req.params.id);
  if (!entry) return res.status(404).json({ error: 'Listing not found' });
  await db.updateById<BusinessDirectoryRecord>('BusinessDirectory', entry.id, {
    removalRequested: true,
    claimVerificationNotes: `Correction/Removal Request: ${String(req.body?.reason || 'Requested by owner')}`,
  });
  res.json({ ok: true, message: 'Correction or removal request logged for admin review.' });
});

// --- OUTREACH CRM (ADMIN) ---

router.get('/crm/leads', requireAuth, requireRole('super_admin'), async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const leads = await db.findAll<LeadRecord>('Leads');
  const filtered = status ? leads.filter((l) => l.status === status) : leads;
  res.json({ leads: filtered });
});

router.post('/crm/leads', requireAuth, requireRole('super_admin'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    companyName: z.string().min(2),
    country: z.string().min(2),
    city: z.string().optional(),
    businessType: z.string().min(2),
    productCategory: z.string().min(2),
    website: z.string().optional(),
    publicEmail: z.string().optional(),
    publicPhone: z.string().optional(),
    socialProfile: z.string().optional(),
    sourceUrl: z.string().optional(),
    notes: z.string().optional(),
    followUpDate: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid lead payload' });

  const duplicate = await db.findOne<LeadRecord>(
    'Leads',
    (l) => l.companyName.toLowerCase() === parsed.data.companyName.toLowerCase() && l.country.toLowerCase() === parsed.data.country.toLowerCase()
  );
  if (duplicate) return res.status(409).json({ error: 'Lead already exists for this company and country.' });

  const lead = await db.insert<Omit<LeadRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Leads',
    {
      ...parsed.data,
      assignedUserId: req.user!.userId,
      status: 'Discovered',
    },
    'led'
  );
  res.status(201).json({ lead });
});

router.post('/crm/leads/import-csv', requireAuth, requireRole('super_admin'), async (req: AuthenticatedRequest, res) => {
  const { rows } = req.body || {};
  if (!Array.isArray(rows)) return res.status(400).json({ error: 'Rows array required' });

  let created = 0;
  let duplicates = 0;
  for (const r of rows) {
    if (!r.companyName || !r.country) continue;
    const dup = await db.findOne<LeadRecord>(
      'Leads',
      (l) => l.companyName.toLowerCase() === String(r.companyName).toLowerCase()
    );
    if (dup) {
      duplicates++;
      continue;
    }
    await db.insert<Omit<LeadRecord, 'id' | 'createdAt' | 'updatedAt'>>(
      'Leads',
      {
        companyName: String(r.companyName),
        country: String(r.country),
        city: r.city ? String(r.city) : undefined,
        businessType: String(r.businessType || 'exporter'),
        productCategory: String(r.productCategory || 'General Trade'),
        website: r.website ? String(r.website) : undefined,
        publicEmail: r.publicEmail ? String(r.publicEmail) : undefined,
        publicPhone: r.publicPhone ? String(r.publicPhone) : undefined,
        sourceUrl: r.sourceUrl ? String(r.sourceUrl) : undefined,
        assignedUserId: req.user!.userId,
        status: 'Discovered',
      },
      'led'
    );
    created++;
  }
  res.json({ created, duplicates });
});

router.patch('/crm/leads/:id', requireAuth, requireRole('super_admin'), async (req, res) => {
  const updated = await db.updateById<LeadRecord>('Leads', req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Lead not found' });
  res.json({ lead: updated });
});

router.post('/crm/leads/:id/activities', requireAuth, requireRole('super_admin'), async (req: AuthenticatedRequest, res) => {
  const lead = await db.findById<LeadRecord>('Leads', req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found' });

  const activity = await db.insert<Omit<OutreachActivityRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'OutreachActivities',
    {
      leadId: lead.id,
      actorUserId: req.user!.userId,
      channel: req.body.channel || 'Email',
      summary: String(req.body.summary || 'Outreach logged'),
    },
    'act'
  );
  await db.updateById<LeadRecord>('Leads', lead.id, {
    lastContactedDate: new Date().toISOString().slice(0, 10),
  });
  res.status(201).json({ activity });
});

router.post('/crm/leads/:id/invite', requireAuth, requireRole('super_admin'), async (req: AuthenticatedRequest, res) => {
  const lead = await db.findById<LeadRecord>('Leads', req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found' });

  const token = crypto.randomBytes(12).toString('hex');
  const invitation = await db.insert<Omit<InvitationRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Invitations',
    {
      leadId: lead.id,
      email: lead.publicEmail || '',
      companyName: lead.companyName,
      token,
      invitedByUserId: req.user!.userId,
      status: 'Pending',
      expiresAt: new Date(Date.now() + 14 * 86400 * 1000).toISOString(),
    },
    'inv'
  );
  await db.updateById<LeadRecord>('Leads', lead.id, { status: 'Invited' });

  const baseUrl = process.env.APP_URL || 'http://localhost:3000';
  res.status(201).json({
    invitation,
    inviteUrl: `${baseUrl}/?invite=${token}`,
  });
});

// --- SUBSCRIPTIONS & PLANS ---

router.get('/plans', async (_req, res) => {
  const plans = await db.findAll<PlanRecord>('Plans', (p) => p.active);
  res.json({ plans });
});

router.patch('/plans/:id', requireAuth, requireRole('super_admin'), async (req, res) => {
  const updated = await db.updateById<PlanRecord>('Plans', req.params.id, req.body);
  if (!updated) return res.status(404).json({ error: 'Plan not found' });
  res.json({ plan: updated });
});

router.post('/subscriptions/subscribe', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required' });
  const plan = await db.findById<PlanRecord>('Plans', req.body.planId);
  if (!plan) return res.status(404).json({ error: 'Plan not found' });

  const sub = await db.insert<Omit<SubscriptionRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Subscriptions',
    {
      companyId: req.user!.companyId,
      planId: plan.id,
      planName: plan.name,
      status: 'Active',
      promoCode: req.body.promoCode,
      startDate: new Date().toISOString().slice(0, 10),
      renewalDate: new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10),
    },
    'sub'
  );
  await db.updateById<CompanyRecord>('Companies', req.user!.companyId, { planId: plan.id });
  res.status(201).json({ subscription: sub });
});

// --- NOTIFICATIONS ---

router.get('/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
  const list = await db.findAll<NotificationRecord>('Notifications', (n) => n.userId === req.user!.userId);
  res.json({ notifications: list });
});

router.patch('/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
  const n = await db.findById<NotificationRecord>('Notifications', req.params.id);
  if (!n || n.userId !== req.user!.userId) return res.status(404).json({ error: 'Not found' });
  const updated = await db.updateById<NotificationRecord>('Notifications', n.id, { read: true });
  res.json({ notification: updated });
});

// --- SUPER ADMIN DASHBOARD & GOVERNANCE ---

router.get('/admin/overview', requireAuth, requireRole('super_admin'), async (_req, res) => {
  const [
    users,
    companies,
    products,
    rfqs,
    orders,
    shipments,
    verifications,
    disputes,
    leads,
    directory,
    payments,
    auditLogs,
    settings,
  ] = await Promise.all([
    db.findAll<UserRecord>('Users'),
    db.findAll<CompanyRecord>('Companies'),
    db.findAll<ProductRecord>('Products'),
    db.findAll<RFQRecord>('RFQs'),
    db.findAll<OrderRecord>('Orders'),
    db.findAll<ShipmentRecord>('Shipments'),
    db.findAll<VerificationRequestRecord>('VerificationRequests'),
    db.findAll<DisputeRecord>('Disputes'),
    db.findAll<LeadRecord>('Leads'),
    db.findAll<BusinessDirectoryRecord>('BusinessDirectory'),
    db.findAll<PaymentRecord>('Payments'),
    db.findAll<AuditLogRecord>('AuditLogs'),
    db.findAll<PlatformSettingsRecord>('Settings'),
  ]);

  res.json({
    metrics: {
      totalUsers: users.length,
      totalCompanies: companies.length,
      verifiedCompanies: companies.filter((c) => c.verificationStatus === 'Verified').length,
      pendingVerifications: verifications.filter((v) => v.status === 'Pending').length,
      totalProducts: products.length,
      totalRfqs: rfqs.length,
      totalOrders: orders.length,
      activeShipments: shipments.length,
      openDisputes: disputes.filter((d) => d.status === 'Open').length,
      totalLeads: leads.length,
      directoryCount: directory.length,
      recordedPaymentVolumeUsd: payments.filter((p) => p.status === 'Paid').reduce((s, p) => s + p.amountUsd, 0),
    },
    users: users.map(({ passwordHash, ...u }) => u),
    companies,
    verifications,
    disputes,
    auditLogs: auditLogs.slice(0, 60),
    settings: settings[0] || null,
  });
});

router.post('/admin/verifications/:id/decision', requireAuth, requireRole('super_admin'), async (req: AuthenticatedRequest, res) => {
  const ver = await db.findById<VerificationRequestRecord>('VerificationRequests', req.params.id);
  if (!ver) return res.status(404).json({ error: 'Verification request not found' });

  const status = req.body.status as 'Verified' | 'Rejected' | 'Suspended';
  if (!['Verified', 'Rejected', 'Suspended'].includes(status)) {
    return res.status(400).json({ error: 'Invalid verification decision' });
  }

  await db.updateById<VerificationRequestRecord>('VerificationRequests', ver.id, {
    status,
    reviewedByUserId: req.user!.userId,
    reviewNotes: req.body.notes,
    reviewedAt: new Date().toISOString(),
  });

  await db.updateById<CompanyRecord>('Companies', ver.companyId, {
    verificationStatus: status,
    verificationNotes: req.body.notes,
  });

  // Sync companyVerified flag on products
  const products = await db.findAll<ProductRecord>('Products', (p) => p.companyId === ver.companyId);
  for (const p of products) {
    await db.updateById<ProductRecord>('Products', p.id, { companyVerified: status === 'Verified' });
  }

  await notifyUser({
    userId: ver.submittedByUserId,
    companyId: ver.companyId,
    type: 'verification',
    title: `Company Verification ${status}`,
    body: req.body.notes || `Your company verification status is now ${status}.`,
    linkView: 'company',
  });

  await recordAudit({
    actorUserId: req.user!.userId,
    companyId: ver.companyId,
    action: `COMPANY_VERIFICATION_${status.toUpperCase()}`,
    resourceType: 'VerificationRequests',
    resourceId: ver.id,
  });

  res.json({ ok: true, status });
});

router.post('/admin/categories', requireAuth, requireRole('super_admin'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    subcategories: z.array(z.string()).default([]),
    hsPrefix: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid category' });
  const slug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const category = await db.insert<Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Categories',
    { ...parsed.data, slug, active: true },
    'cat'
  );
  res.status(201).json({ category });
});

router.patch('/admin/disputes/:id', requireAuth, requireRole('super_admin'), async (req, res) => {
  const updated = await db.updateById<DisputeRecord>('Disputes', req.params.id, {
    status: req.body.status,
    resolutionNotes: req.body.resolutionNotes,
  });
  if (!updated) return res.status(404).json({ error: 'Dispute not found' });
  res.json({ dispute: updated });
});

router.patch('/admin/settings', requireAuth, requireRole('super_admin'), async (req, res) => {
  const updated = await db.updateById<PlatformSettingsRecord>('Settings', 'platform_settings', req.body);
  res.json({ settings: updated });
});

// --- PUBLIC SUMMARY (REAL DB COUNTS ONLY) ---

router.get('/public/home-summary', optionalAuth, async (_req, res) => {
  const [categories, products, rfqs, companies, services, settingsList] = await Promise.all([
    db.findAll<CategoryRecord>('Categories', (c) => c.active),
    db.findAll<ProductRecord>('Products', (p) => p.published),
    db.findAll<RFQRecord>('RFQs', (r) => r.status === 'Open'),
    db.findAll<CompanyRecord>('Companies', (c) => c.verificationStatus === 'Verified'),
    db.findAll<any>('LogisticsServices', (s) => s.active),
    db.findAll<PlatformSettingsRecord>('Settings'),
  ]);

  res.json({
    categories,
    recentProducts: products.slice(0, 6),
    recentRfqs: rfqs.slice(0, 6),
    verifiedCompanies: companies.slice(0, 6).map(({ taxId, gstin, iecNumber, documents, ...pub }) => pub),
    logisticsServices: services.slice(0, 4),
    counts: {
      products: products.length,
      rfqs: rfqs.length,
      verifiedSuppliers: companies.length,
      logisticsServices: services.length,
    },
    settings: settingsList[0] || null,
  });
});

// --- AI TRADE ASSISTANT (SERVER-SIDE @google/genai) ---

router.post('/ai/assist', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      prompt: z.string().min(2),
      mode: z
        .enum([
          'general',
          'document_analysis',
          'quotation_comparison',
          'message_draft',
          'translation',
          'order_summary',
          'checklist',
          'cost_help',
        ])
        .default('general'),
      documentText: z.string().optional(),
      targetLanguage: z.string().optional(),
      includeWorkspaceContext: z.boolean().default(true),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Prompt required' });

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Set GEMINI_API_KEY in Settings -> Secrets.',
      });
    }

    // Gather strictly authorized company-scoped workspace context
    let workspaceSummary = '';
    if (parsed.data.includeWorkspaceContext && req.user!.companyId) {
      const [company, orders, rfqs, shipments] = await Promise.all([
        db.findById<CompanyRecord>('Companies', req.user!.companyId),
        db.findAll<OrderRecord>(
          'Orders',
          (o) => o.buyerCompanyId === req.user!.companyId || o.sellerCompanyId === req.user!.companyId
        ),
        db.findAll<RFQRecord>('RFQs', (r) => r.buyerCompanyId === req.user!.companyId),
        db.findAll<ShipmentRecord>(
          'Shipments',
          (s) => s.shipperCompanyId === req.user!.companyId || s.consigneeCompanyId === req.user!.companyId
        ),
      ]);
      workspaceSummary = JSON.stringify({
        companyName: company?.name,
        country: company?.registrationCountry,
        verificationStatus: company?.verificationStatus,
        activeOrdersCount: orders.length,
        recentOrders: orders.slice(0, 5).map((o) => ({
          orderNumber: o.orderNumber,
          status: o.status,
          totalAmount: o.totalAmount,
          currency: o.currency,
          tradeTerms: o.tradeTerms,
          destinationCountry: o.destinationCountry,
        })),
        openRfqsCount: rfqs.length,
        shipments: shipments.slice(0, 5).map((s) => ({
          referenceNumber: s.referenceNumber,
          status: s.currentStatus,
          origin: s.origin,
          destination: s.destination,
        })),
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const systemInstruction = `You are the TradeBridge Global AI Trade Assistant.
Rules:
1. Only reference the authorized company data provided in context. Never invent suppliers, buyer enquiries, live freight rates, or government approvals.
2. For customs duties, legal compliance, and regulatory filings, clearly state that final filings require verification by a licensed customs broker or official government portal (e.g., WTO, UN Comtrade, WCO HS Nomenclature, national customs portals).
3. Be crisp, structured, practical, and tailored for international B2B import/export operators.
Mode: ${parsed.data.mode}.
${parsed.data.targetLanguage ? `Target language for translation: ${parsed.data.targetLanguage}.` : ''}`;

    const fullContents = [
      workspaceSummary ? `Authorized Workspace Data:\n${workspaceSummary}` : '',
      parsed.data.documentText ? `Uploaded Document / Text to Analyze:\n${parsed.data.documentText}` : '',
      `User Request:\n${parsed.data.prompt}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: fullContents,
      config: {
        systemInstruction,
      },
    });

    res.json({
      reply: response.text || 'No response generated.',
      model: 'gemini-4-hydrogen',
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'AI Assistant error' });
  }
});

export default router;
