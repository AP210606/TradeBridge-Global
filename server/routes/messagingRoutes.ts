import { Router } from 'express';
import fs from 'node:fs';
import { z } from 'zod';
import { db } from '../db/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { getSocketServer, notifyUser } from '../services/audit.ts';
import { resolveSafeStoragePath, uploadPrivate } from '../services/storageService.ts';
import type { CompanyRecord, ConversationRecord, MessageRecord, UserRecord } from '../../src/types/trade.ts';

const router = Router();

function canAccessConversation(conv: ConversationRecord, user: AuthenticatedRequest['user']) {
  if (!user) return false;
  if (user.role === 'super_admin') return true;
  if (conv.participantUserIds.includes(user.userId)) return true;
  if (user.companyId && conv.participantCompanyIds.includes(user.companyId)) return true;
  return false;
}

router.get('/conversations', requireAuth, async (req: AuthenticatedRequest, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.toLowerCase().trim() : '';
  const all = await db.findAll<ConversationRecord>('Conversations');
  const mine = all.filter((c) => {
    if (!canAccessConversation(c, req.user)) return false;
    if (q && !c.subject.toLowerCase().includes(q) && !(c.lastMessagePreview || '').toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const allMessages = await db.findAll<MessageRecord>('Messages');
  const enriched = mine.map((c) => {
    const unreadCount = allMessages.filter(
      (m) => m.conversationId === c.id && m.senderUserId !== req.user!.userId && !m.readByUserIds.includes(req.user!.userId)
    ).length;
    return { ...c, unreadCount };
  });

  enriched.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  res.json({ conversations: enriched });
});

router.post('/conversations', requireAuth, async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    targetCompanyId: z.string().min(2),
    subject: z.string().min(2),
    contextType: z.enum(['general', 'product', 'rfq', 'order', 'logistics', 'customs']).default('general'),
    contextId: z.string().optional(),
    initialMessage: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid conversation request' });
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required to message partners' });

  const targetCompany = await db.findById<CompanyRecord>('Companies', parsed.data.targetCompanyId);
  if (!targetCompany) return res.status(404).json({ error: 'Recipient company not found' });

  const conv = await db.insert<Omit<ConversationRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Conversations',
    {
      participantCompanyIds: Array.from(new Set([req.user!.companyId, targetCompany.id])),
      participantUserIds: Array.from(new Set([req.user!.userId, targetCompany.ownerUserId])),
      subject: parsed.data.subject,
      contextType: parsed.data.contextType,
      contextId: parsed.data.contextId,
      blockedByCompanyIds: [],
      lastMessageAt: new Date().toISOString(),
      lastMessagePreview: parsed.data.initialMessage?.slice(0, 120) || 'Conversation started',
    },
    'cnv'
  );

  if (parsed.data.initialMessage) {
    const user = await db.findById<UserRecord>('Users', req.user!.userId);
    const msg = await db.insert<Omit<MessageRecord, 'id' | 'createdAt' | 'updatedAt'>>(
      'Messages',
      {
        conversationId: conv.id,
        senderUserId: req.user!.userId,
        senderCompanyId: req.user!.companyId,
        senderName: user?.fullName || req.user!.email,
        body: parsed.data.initialMessage,
        readByUserIds: [req.user!.userId],
      },
      'msg'
    );
    await notifyUser({
      userId: targetCompany.ownerUserId,
      companyId: targetCompany.id,
      type: 'message',
      title: `New Message: ${parsed.data.subject}`,
      body: parsed.data.initialMessage.slice(0, 120),
      linkView: 'messages',
    });
    const io = getSocketServer();
    if (io) {
      io.to(`company:${targetCompany.id}`).emit('message:new', msg);
    }
  }

  res.status(201).json({ conversation: conv });
});

router.get('/conversations/:id/messages', requireAuth, async (req: AuthenticatedRequest, res) => {
  const conv = await db.findById<ConversationRecord>('Conversations', req.params.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });
  if (!canAccessConversation(conv, req.user)) return res.status(403).json({ error: 'Unauthorized conversation access' });

  const messages = await db.findAll<MessageRecord>('Messages', (m) => m.conversationId === conv.id);
  messages.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  res.json({ conversation: conv, messages });
});

router.post('/conversations/:id/messages', requireAuth, uploadPrivate.single('attachment'), async (req: AuthenticatedRequest, res) => {
  const conv = await db.findById<ConversationRecord>('Conversations', req.params.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });
  if (!canAccessConversation(conv, req.user)) return res.status(403).json({ error: 'Unauthorized conversation access' });
  if (conv.blockedByCompanyIds.length > 0) {
    return res.status(403).json({ error: 'Conversation is blocked by a participant.' });
  }

  const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
  if (!body && !req.file) return res.status(400).json({ error: 'Message body or attachment required' });

  const sender = await db.findById<UserRecord>('Users', req.user!.userId);
  const attachment = req.file
    ? { name: req.file.originalname, filePath: req.file.filename, mimeType: req.file.mimetype }
    : undefined;

  const msg = await db.insert<Omit<MessageRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Messages',
    {
      conversationId: conv.id,
      senderUserId: req.user!.userId,
      senderCompanyId: req.user!.companyId || 'direct',
      senderName: sender?.fullName || req.user!.email,
      body: body || `Attached: ${req.file?.originalname}`,
      attachment,
      quotationId: typeof req.body.quotationId === 'string' ? req.body.quotationId : undefined,
      readByUserIds: [req.user!.userId],
    },
    'msg'
  );

  await db.updateById<ConversationRecord>('Conversations', conv.id, {
    lastMessageAt: msg.createdAt,
    lastMessagePreview: msg.body.slice(0, 120),
  });

  const io = getSocketServer();
  if (io) {
    io.to(`conv:${conv.id}`).emit('message:new', msg);
    for (const cid of conv.participantCompanyIds) {
      if (cid !== req.user!.companyId) {
        io.to(`company:${cid}`).emit('message:new', msg);
      }
    }
  }

  for (const uid of conv.participantUserIds) {
    if (uid !== req.user!.userId) {
      await notifyUser({
        userId: uid,
        type: 'message',
        title: `Message in ${conv.subject}`,
        body: `${msg.senderName}: ${msg.body.slice(0, 100)}`,
        linkView: 'messages',
      });
    }
  }

  res.status(201).json({ message: msg });
});

router.post('/conversations/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
  const conv = await db.findById<ConversationRecord>('Conversations', req.params.id);
  if (!conv || !canAccessConversation(conv, req.user)) return res.status(403).json({ error: 'Access denied' });

  const msgs = await db.findAll<MessageRecord>('Messages', (m) => m.conversationId === conv.id);
  for (const m of msgs) {
    if (!m.readByUserIds.includes(req.user!.userId)) {
      await db.updateById<MessageRecord>('Messages', m.id, {
        readByUserIds: [...m.readByUserIds, req.user!.userId],
      });
    }
  }
  const io = getSocketServer();
  if (io) {
    io.to(`conv:${conv.id}`).emit('message:read', { conversationId: conv.id, userId: req.user!.userId });
  }
  res.json({ ok: true });
});

router.post('/conversations/:id/block', requireAuth, async (req: AuthenticatedRequest, res) => {
  const conv = await db.findById<ConversationRecord>('Conversations', req.params.id);
  if (!conv || !canAccessConversation(conv, req.user)) return res.status(403).json({ error: 'Access denied' });
  const cid = req.user!.companyId || req.user!.userId;
  const blocked = new Set(conv.blockedByCompanyIds || []);
  if (blocked.has(cid)) blocked.delete(cid);
  else blocked.add(cid);
  const updated = await db.updateById<ConversationRecord>('Conversations', conv.id, {
    blockedByCompanyIds: Array.from(blocked),
  });
  res.json({ conversation: updated });
});

router.get('/conversations/:id/attachment/:filename', requireAuth, async (req: AuthenticatedRequest, res) => {
  const conv = await db.findById<ConversationRecord>('Conversations', req.params.id);
  if (!conv || !canAccessConversation(conv, req.user)) return res.status(403).json({ error: 'Access denied' });
  const msgs = await db.findAll<MessageRecord>('Messages', (m) => m.conversationId === conv.id);
  const hasFile = msgs.some((m) => m.attachment?.filePath === req.params.filename);
  if (!hasFile) return res.status(404).json({ error: 'Attachment not found' });

  const safePath = resolveSafeStoragePath('private', req.params.filename);
  if (!safePath || !fs.existsSync(safePath)) return res.status(404).json({ error: 'File missing' });
  res.sendFile(safePath);
});

export default router;
