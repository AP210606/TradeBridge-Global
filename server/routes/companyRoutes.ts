import { Router } from 'express';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db/store.ts';
import { optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { notifyUser, recordAudit } from '../services/audit.ts';
import { resolveSafeStoragePath, uploadPrivate, uploadPublic } from '../services/storageService.ts';
import type {
  CompanyMemberRecord,
  CompanyRecord,
  ReviewRecord,
  UserRecord,
  VerificationRequestRecord,
} from '../../src/types/trade.ts';

const router = Router();

function toPublicCompany(c: CompanyRecord) {
  const { taxId, gstin, iecNumber, documents, ...pub } = c;
  return pub;
}

router.get('/', async (req, res) => {
  const roleFilter = typeof req.query.role === 'string' ? req.query.role : '';
  const countryFilter = typeof req.query.country === 'string' ? req.query.country : '';
  const verifiedOnly = req.query.verifiedOnly === 'true';
  const q = typeof req.query.q === 'string' ? req.query.q.toLowerCase().trim() : '';

  const all = await db.findAll<CompanyRecord>('Companies');
  const filtered = all.filter((c) => {
    if (c.verificationStatus === 'Suspended') return false;
    if (verifiedOnly && c.verificationStatus !== 'Verified') return false;
    if (roleFilter && !c.businessTypes.includes(roleFilter as any)) return false;
    if (countryFilter && c.registrationCountry.toLowerCase() !== countryFilter.toLowerCase()) return false;
    if (
      q &&
      !c.name.toLowerCase().includes(q) &&
      !(c.description || '').toLowerCase().includes(q) &&
      !c.productCategories.some((cat) => cat.toLowerCase().includes(q))
    ) {
      return false;
    }
    return true;
  });

  res.json({ companies: filtered.map(toPublicCompany), total: filtered.length });
});

router.get('/:id', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const company = await db.findById<CompanyRecord>('Companies', req.params.id);
  if (!company) return res.status(404).json({ error: 'Company not found' });

  const isPrivileged =
    req.user?.role === 'super_admin' || req.user?.companyId === company.id;

  res.json({ company: isPrivileged ? company : toPublicCompany(company) });
});

router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().min(2),
      businessTypes: z.array(z.string()).min(1),
      registrationCountry: z.string().min(2),
      city: z.string().optional(),
      registeredAddress: z.string().min(3),
      contactPerson: z.string().min(2),
      businessEmail: z.string().email(),
      phoneNumber: z.string().min(4),
      website: z.string().optional(),
      description: z.string().optional(),
      productCategories: z.array(z.string()).optional(),
      countriesServed: z.array(z.string()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid company data' });
    }

    const company = await db.insert<Omit<CompanyRecord, 'id' | 'createdAt' | 'updatedAt'>>(
      'Companies',
      {
        ...parsed.data,
        businessTypes: parsed.data.businessTypes as any,
        documents: [],
        productCategories: parsed.data.productCategories || [],
        countriesServed: parsed.data.countriesServed || [],
        verificationStatus: 'Unverified',
        planId: 'plan_free',
        ownerUserId: req.user!.userId,
      },
      'cmp'
    );

    await db.updateById<UserRecord>('Users', req.user!.userId, {
      companyId: company.id,
      teamRole: 'owner',
    });

    await db.insert<Omit<CompanyMemberRecord, 'id' | 'createdAt' | 'updatedAt'>>(
      'CompanyMembers',
      {
        companyId: company.id,
        userId: req.user!.userId,
        email: req.user!.email,
        fullName: parsed.data.contactPerson,
        teamRole: 'owner',
        permissions: ['*'],
        status: 'Active',
      },
      'mem'
    );

    await recordAudit({
      actorUserId: req.user!.userId,
      companyId: company.id,
      action: 'COMPANY_CREATED',
      resourceType: 'Companies',
      resourceId: company.id,
    });

    res.status(201).json({ company });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const company = await db.findById<CompanyRecord>('Companies', req.params.id);
  if (!company) return res.status(404).json({ error: 'Company not found' });
  if (req.user!.role !== 'super_admin' && req.user!.companyId !== company.id) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const allowedFields = [
    'name',
    'logoUrl',
    'businessTypes',
    'registrationCountry',
    'city',
    'registeredAddress',
    'contactPerson',
    'businessEmail',
    'phoneNumber',
    'website',
    'description',
    'productCategories',
    'countriesServed',
  ];
  const patch: Record<string, unknown> = {};
  for (const key of allowedFields) {
    if (req.body[key] !== undefined) patch[key] = req.body[key];
  }

  const updated = await db.updateById<CompanyRecord>('Companies', company.id, patch);
  await recordAudit({
    actorUserId: req.user!.userId,
    companyId: company.id,
    action: 'COMPANY_UPDATED',
    resourceType: 'Companies',
    resourceId: company.id,
  });
  res.json({ company: updated });
});

router.post('/:id/logo', requireAuth, uploadPublic.single('logo'), async (req: AuthenticatedRequest, res) => {
  if (req.user!.role !== 'super_admin' && req.user!.companyId !== req.params.id) {
    return res.status(403).json({ error: 'Access denied' });
  }
  if (!req.file) return res.status(400).json({ error: 'Logo file required' });
  const logoUrl = `/api/files/public/${req.file.filename}`;
  const updated = await db.updateById<CompanyRecord>('Companies', req.params.id, { logoUrl });
  res.json({ logoUrl, company: updated });
});

router.post('/:id/verification', requireAuth, uploadPrivate.array('documents', 5), async (req: AuthenticatedRequest, res) => {
  const company = await db.findById<CompanyRecord>('Companies', req.params.id);
  if (!company) return res.status(404).json({ error: 'Company not found' });
  if (req.user!.role !== 'super_admin' && req.user!.companyId !== company.id) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const files = (req.files as Express.Multer.File[]) || [];
  const docEntries = files.map((f) => ({
    id: db.newId('docf'),
    name: f.originalname,
    type: f.mimetype,
    filePath: f.filename,
    uploadedAt: new Date().toISOString(),
  }));

  const taxId = typeof req.body.taxId === 'string' ? req.body.taxId : company.taxId;
  const gstin = typeof req.body.gstin === 'string' ? req.body.gstin : company.gstin;
  const iecNumber = typeof req.body.iecNumber === 'string' ? req.body.iecNumber : company.iecNumber;

  const updated = await db.updateById<CompanyRecord>('Companies', company.id, {
    taxId,
    gstin,
    iecNumber,
    documents: [...(company.documents || []), ...docEntries],
    verificationStatus: 'Pending',
  });

  const verReq = await db.insert<Omit<VerificationRequestRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'VerificationRequests',
    {
      companyId: company.id,
      companyName: company.name,
      submittedByUserId: req.user!.userId,
      documents: docEntries.map((d) => ({ name: d.name, type: d.type, filePath: d.filePath })),
      taxId,
      gstin,
      iecNumber,
      status: 'Pending',
    },
    'ver'
  );

  // Notify super admins
  const admins = await db.findAll<UserRecord>('Users', (u) => u.role === 'super_admin');
  for (const admin of admins) {
    await notifyUser({
      userId: admin.id,
      type: 'verification',
      title: 'New Company Verification Request',
      body: `${company.name} submitted verification documents for review.`,
      linkView: 'admin',
    });
  }

  await recordAudit({
    actorUserId: req.user!.userId,
    companyId: company.id,
    action: 'VERIFICATION_SUBMITTED',
    resourceType: 'VerificationRequests',
    resourceId: verReq.id,
  });

  res.status(201).json({ company: updated, verificationRequest: verReq });
});

router.get('/:id/private-doc/:filename', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.user!.role !== 'super_admin' && req.user!.companyId !== req.params.id) {
    return res.status(403).json({ error: 'Private verification documents are restricted.' });
  }
  const company = await db.findById<CompanyRecord>('Companies', req.params.id);
  if (!company) return res.status(404).json({ error: 'Company not found' });

  const ownsFile = (company.documents || []).some((d) => d.filePath === req.params.filename);
  if (!ownsFile) return res.status(404).json({ error: 'Document not found' });

  const safePath = resolveSafeStoragePath('private', req.params.filename);
  if (!safePath || !fs.existsSync(safePath)) {
    return res.status(404).json({ error: 'File missing' });
  }
  res.sendFile(safePath);
});

router.get('/:id/members', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.user!.role !== 'super_admin' && req.user!.companyId !== req.params.id) {
    return res.status(403).json({ error: 'Access denied' });
  }
  const members = await db.findAll<CompanyMemberRecord>('CompanyMembers', (m) => m.companyId === req.params.id);
  res.json({ members });
});

router.post('/:id/members', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.user!.role !== 'super_admin' && req.user!.companyId !== req.params.id) {
    return res.status(403).json({ error: 'Access denied' });
  }
  const schema = z.object({
    email: z.string().email(),
    fullName: z.string().min(2),
    password: z.string().min(8),
    teamRole: z.enum(['manager', 'operator', 'viewer']),
    permissions: z.array(z.string()).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid member payload' });

  const existing = await db.findOne<UserRecord>('Users', (u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
  if (existing) return res.status(409).json({ error: 'User email already registered' });

  const company = await db.findById<CompanyRecord>('Companies', req.params.id);
  if (!company) return res.status(404).json({ error: 'Company not found' });

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const newUser = await db.insert<Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Users',
    {
      email: parsed.data.email.toLowerCase(),
      passwordHash,
      fullName: parsed.data.fullName,
      role: company.businessTypes[0] || 'importer',
      companyId: company.id,
      teamRole: parsed.data.teamRole,
      permissions: parsed.data.permissions,
      emailVerified: true,
      language: 'en',
      active: true,
    },
    'usr'
  );

  const member = await db.insert<Omit<CompanyMemberRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'CompanyMembers',
    {
      companyId: company.id,
      userId: newUser.id,
      email: newUser.email,
      fullName: newUser.fullName,
      teamRole: parsed.data.teamRole,
      permissions: parsed.data.permissions,
      status: 'Active',
    },
    'mem'
  );

  res.status(201).json({ member });
});

router.patch('/:id/members/:memberId', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.user!.role !== 'super_admin' && req.user!.companyId !== req.params.id) {
    return res.status(403).json({ error: 'Access denied' });
  }
  const member = await db.findById<CompanyMemberRecord>('CompanyMembers', req.params.memberId);
  if (!member || member.companyId !== req.params.id) {
    return res.status(404).json({ error: 'Member not found' });
  }
  const updated = await db.updateById<CompanyMemberRecord>('CompanyMembers', member.id, {
    teamRole: req.body.teamRole ?? member.teamRole,
    permissions: Array.isArray(req.body.permissions) ? req.body.permissions : member.permissions,
    status: req.body.status ?? member.status,
  });
  res.json({ member: updated });
});

router.get('/:id/reviews', async (req, res) => {
  const reviews = await db.findAll<ReviewRecord>('Reviews', (r) => r.targetCompanyId === req.params.id);
  res.json({ reviews });
});

router.post('/:id/reviews', requireAuth, async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    rating: z.number().min(1).max(5),
    comment: z.string().min(3),
    orderId: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid review' });
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required to submit a review' });
  const myCompany = await db.findById<CompanyRecord>('Companies', req.user!.companyId);

  const review = await db.insert<Omit<ReviewRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Reviews',
    {
      reviewerCompanyId: req.user!.companyId,
      reviewerCompanyName: myCompany?.name || 'Verified Member',
      targetCompanyId: req.params.id,
      orderId: parsed.data.orderId,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    },
    'rev'
  );
  res.status(201).json({ review });
});

export default router;
