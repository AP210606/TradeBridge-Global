import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db/store.ts';
import {
  requireAuth,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { recordAudit } from '../services/audit.ts';
import type { BusinessRole, CompanyMemberRecord, CompanyRecord, InvitationRecord, UserRecord } from '../../src/types/trade.ts';

const router = Router();

const ROLE_ENUM = z.enum([
  'importer',
  'exporter',
  'manufacturer',
  'supplier',
  'logistics_company',
  'customs_broker',
  'inspection_agency',
  'super_admin',
]);

function sanitizeUser(u: UserRecord) {
  const { passwordHash, verificationToken, resetToken, resetTokenExpiry, ...safe } = u;
  return safe;
}

router.get('/bootstrap-status', async (_req, res) => {
  const admins = await db.findAll<UserRecord>('Users', (u) => u.role === 'super_admin');
  res.json({
    needsAdminSetup: admins.length === 0,
    hasEnvPasscode: Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim()),
    dbMode: db.getMode(),
  });
});

router.post('/bootstrap-admin', async (req, res) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(8),
      fullName: z.string().min(2),
      passcode: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
    }

    const existingAdmins = await db.findAll<UserRecord>('Users', (u) => u.role === 'super_admin');
    if (existingAdmins.length > 0) {
      return res.status(403).json({ error: 'Super Admin already initialized.' });
    }

    const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
    if (envPasscode && parsed.data.passcode !== envPasscode) {
      return res.status(403).json({ error: 'Invalid admin bootstrap passcode.' });
    }

    const existingEmail = await db.findOne<UserRecord>('Users', (u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
    if (existingEmail) {
      return res.status(409).json({ error: 'Email already exists.' });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const adminUser = await db.insert<Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>>(
      'Users',
      {
        email: parsed.data.email.toLowerCase(),
        passwordHash,
        fullName: parsed.data.fullName,
        role: 'super_admin',
        permissions: ['*'],
        emailVerified: true,
        language: 'en',
        active: true,
        lastLoginAt: new Date().toISOString(),
      },
      'usr'
    );

    const payload = { userId: adminUser.id, email: adminUser.email, role: adminUser.role };
    await recordAudit({
      actorUserId: adminUser.id,
      actorEmail: adminUser.email,
      action: 'BOOTSTRAP_SUPER_ADMIN',
      resourceType: 'Users',
      resourceId: adminUser.id,
      ipAddress: req.ip,
    });

    res.status(201).json({
      user: sanitizeUser(adminUser),
      company: null,
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Bootstrap failed' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(8),
      fullName: z.string().min(2),
      phone: z.string().optional(),
      role: ROLE_ENUM.exclude(['super_admin']),
      invitationToken: z.string().optional(),
      company: z
        .object({
          name: z.string().min(2),
          businessTypes: z.array(ROLE_ENUM.exclude(['super_admin'])).min(1),
          registrationCountry: z.string().min(2),
          city: z.string().optional(),
          registeredAddress: z.string().min(3),
          phoneNumber: z.string().min(4),
          website: z.string().optional(),
          productCategories: z.array(z.string()).optional(),
          countriesServed: z.array(z.string()).optional(),
        })
        .optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed' });
    }

    const emailLower = parsed.data.email.toLowerCase();
    const existing = await db.findOne<UserRecord>('Users', (u) => u.email.toLowerCase() === emailLower);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const verificationToken = crypto.randomBytes(16).toString('hex');

    let companyRecord: CompanyRecord | null = null;
    const userId = db.newId('usr');

    if (parsed.data.company) {
      companyRecord = await db.insert<Omit<CompanyRecord, 'id' | 'createdAt' | 'updatedAt'>>(
        'Companies',
        {
          name: parsed.data.company.name,
          businessTypes: parsed.data.company.businessTypes as BusinessRole[],
          registrationCountry: parsed.data.company.registrationCountry,
          city: parsed.data.company.city,
          registeredAddress: parsed.data.company.registeredAddress,
          contactPerson: parsed.data.fullName,
          businessEmail: emailLower,
          phoneNumber: parsed.data.company.phoneNumber,
          website: parsed.data.company.website,
          documents: [],
          productCategories: parsed.data.company.productCategories || [],
          countriesServed: parsed.data.company.countriesServed || [],
          verificationStatus: 'Unverified',
          planId: 'plan_free',
          ownerUserId: userId,
        },
        'cmp'
      );

      await db.insert<Omit<CompanyMemberRecord, 'id' | 'createdAt' | 'updatedAt'>>(
        'CompanyMembers',
        {
          companyId: companyRecord.id,
          userId,
          email: emailLower,
          fullName: parsed.data.fullName,
          teamRole: 'owner',
          permissions: ['*'],
          status: 'Active',
        },
        'mem'
      );
    }

    const user = await db.insert<Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>>(
      'Users',
      {
        id: userId,
        email: emailLower,
        passwordHash,
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        role: parsed.data.role,
        companyId: companyRecord?.id,
        teamRole: companyRecord ? 'owner' : undefined,
        permissions: companyRecord ? ['*'] : ['marketplace:read'],
        emailVerified: false,
        verificationToken,
        language: 'en',
        active: true,
        lastLoginAt: new Date().toISOString(),
      } as any,
      'usr'
    );

    if (parsed.data.invitationToken) {
      const inv = await db.findOne<InvitationRecord>(
        'Invitations',
        (i) => i.token === parsed.data.invitationToken && i.status === 'Pending'
      );
      if (inv) {
        await db.updateById<InvitationRecord>('Invitations', inv.id, { status: 'Accepted' });
        if (inv.leadId) {
          await db.updateById('Leads', inv.leadId, { status: 'Registered' } as any);
        }
      }
    }

    const authPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    };

    await recordAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      companyId: user.companyId,
      action: 'USER_REGISTERED',
      resourceType: 'Users',
      resourceId: user.id,
      ipAddress: req.ip,
    });

    res.status(201).json({
      user: sanitizeUser(user),
      company: companyRecord,
      emailVerificationToken: verificationToken,
      accessToken: signAccessToken(authPayload),
      refreshToken: signRefreshToken(authPayload),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid email and password are required.' });
    }

    const emailLower = parsed.data.email.toLowerCase();
    const user = await db.findOne<UserRecord>('Users', (u) => u.email.toLowerCase() === emailLower);
    if (!user || !user.active) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    await db.updateById<UserRecord>('Users', user.id, { lastLoginAt: new Date().toISOString() });
    const company = user.companyId ? await db.findById<CompanyRecord>('Companies', user.companyId) : null;

    const authPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    };

    await recordAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      companyId: user.companyId,
      action: 'USER_LOGIN',
      resourceType: 'Users',
      resourceId: user.id,
      ipAddress: req.ip,
    });

    res.json({
      user: sanitizeUser(user),
      company,
      accessToken: signAccessToken(authPayload),
      refreshToken: signRefreshToken(authPayload),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Login failed' });
  }
});

router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken || typeof refreshToken !== 'string') {
      return res.status(400).json({ error: 'Refresh token required' });
    }
    const decoded = verifyRefreshToken(refreshToken);
    const user = await db.findById<UserRecord>('Users', decoded.userId);
    if (!user || !user.active) {
      return res.status(401).json({ error: 'Invalid user' });
    }
    const authPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    };
    res.json({
      accessToken: signAccessToken(authPayload),
      refreshToken: signRefreshToken(authPayload),
    });
  } catch {
    res.status(401).json({ error: 'Invalid or expired refresh token' });
  }
});

router.post('/verify-email', async (req, res) => {
  const { token } = req.body || {};
  if (!token || typeof token !== 'string') {
    return res.status(400).json({ error: 'Verification token required' });
  }
  const user = await db.findOne<UserRecord>('Users', (u) => u.verificationToken === token);
  if (!user) {
    return res.status(404).json({ error: 'Invalid verification token' });
  }
  await db.updateById<UserRecord>('Users', user.id, {
    emailVerified: true,
    verificationToken: undefined,
  });
  res.json({ message: 'Email verified successfully' });
});

router.post('/forgot-password', async (req, res) => {
  const { email } = req.body || {};
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'Email required' });
  }
  const user = await db.findOne<UserRecord>('Users', (u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    return res.json({ message: 'If an account matches that email, reset instructions have been issued.' });
  }
  const resetToken = crypto.randomBytes(16).toString('hex');
  const resetTokenExpiry = new Date(Date.now() + 3600 * 1000).toISOString();
  await db.updateById<UserRecord>('Users', user.id, { resetToken, resetTokenExpiry });
  res.json({
    message: 'Password reset token generated.',
    devResetToken: process.env.NODE_ENV !== 'production' ? resetToken : undefined,
  });
});

router.post('/reset-password', async (req, res) => {
  const schema = z.object({
    token: z.string().min(6),
    newPassword: z.string().min(8),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Valid token and password (min 8 chars) required.' });
  }
  const user = await db.findOne<UserRecord>(
    'Users',
    (u) => u.resetToken === parsed.data.token && Boolean(u.resetTokenExpiry && new Date(u.resetTokenExpiry) > new Date())
  );
  if (!user) {
    return res.status(400).json({ error: 'Invalid or expired reset token.' });
  }
  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  await db.updateById<UserRecord>('Users', user.id, {
    passwordHash,
    resetToken: undefined,
    resetTokenExpiry: undefined,
  });
  res.json({ message: 'Password updated successfully.' });
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = await db.findById<UserRecord>('Users', req.user!.userId);
  if (!user) return res.status(404).json({ error: 'Not found' });
  const company = user.companyId ? await db.findById<CompanyRecord>('Companies', user.companyId) : null;
  res.json({ user: sanitizeUser(user), company });
});

router.patch('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    fullName: z.string().min(2).optional(),
    phone: z.string().optional(),
    language: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid profile update' });
  }
  const updated = await db.updateById<UserRecord>('Users', req.user!.userId, parsed.data);
  if (!updated) return res.status(404).json({ error: 'User not found' });
  res.json({ user: sanitizeUser(updated) });
});

export default router;
