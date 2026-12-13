import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/store.ts';
import { optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { getSocketServer, notifyUser, recordAudit } from '../services/audit.ts';
import type {
  CategoryRecord,
  CompanyRecord,
  ConversationRecord,
  DisputeRecord,
  MessageRecord,
  OrderRecord,
  ProductRecord,
  QuotationRecord,
  RFQRecord,
  UserRecord,
} from '../../src/types/trade.ts';

const router = Router();

router.get('/categories', async (_req, res) => {
  const categories = await db.findAll<CategoryRecord>('Categories', (c) => c.active);
  res.json({ categories });
});

router.get('/products', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.toLowerCase().trim() : '';
  const country = typeof req.query.country === 'string' ? req.query.country.toLowerCase().trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.toLowerCase().trim() : '';
  const supplierType = typeof req.query.supplierType === 'string' ? req.query.supplierType.toLowerCase().trim() : '';
  const deliveryCountry = typeof req.query.deliveryCountry === 'string' ? req.query.deliveryCountry.toLowerCase().trim() : '';
  const verifiedOnly = req.query.verifiedOnly === 'true';
  const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
  const maxMoq = req.query.maxMoq ? Number(req.query.maxMoq) : null;
  const companyId = typeof req.query.companyId === 'string' ? req.query.companyId : '';
  const includeUnpublished = req.query.includeUnpublished === 'true';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));

  const all = await db.findAll<ProductRecord>('Products');
  const filtered = all.filter((p) => {
    if (!includeUnpublished && !p.published) return false;
    if (companyId && p.companyId !== companyId) return false;
    if (verifiedOnly && !p.companyVerified) return false;
    if (country && p.countryOfOrigin.toLowerCase() !== country) return false;
    if (category && p.category.toLowerCase() !== category) return false;
    if (supplierType && p.supplierType.toLowerCase() !== supplierType) return false;
    if (
      deliveryCountry &&
      !p.deliveryCountries.some((dc) => dc.toLowerCase() === deliveryCountry || dc.toLowerCase() === 'worldwide')
    ) {
      return false;
    }
    if (minPrice !== null && !Number.isNaN(minPrice) && p.pricePerUnit < minPrice) return false;
    if (maxPrice !== null && !Number.isNaN(maxPrice) && p.pricePerUnit > maxPrice) return false;
    if (maxMoq !== null && !Number.isNaN(maxMoq) && p.moq > maxMoq) return false;
    if (
      q &&
      !p.title.toLowerCase().includes(q) &&
      !p.description.toLowerCase().includes(q) &&
      !p.hsCode.toLowerCase().includes(q) &&
      !p.companyName.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (sort === 'price_asc') return a.pricePerUnit - b.pricePerUnit;
    if (sort === 'price_desc') return b.pricePerUnit - a.pricePerUnit;
    if (sort === 'moq_asc') return a.moq - b.moq;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const start = (page - 1) * limit;
  const paged = filtered.slice(start, start + limit);

  res.json({
    products: paged,
    total: filtered.length,
    page,
    totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
  });
});

router.get('/products/:id', async (req, res) => {
  const product = await db.findById<ProductRecord>('Products', req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const company = await db.findById<CompanyRecord>('Companies', product.companyId);
  res.json({
    product,
    supplier: company
      ? {
          id: company.id,
          name: company.name,
          registrationCountry: company.registrationCountry,
          verificationStatus: company.verificationStatus,
          businessTypes: company.businessTypes,
          countriesServed: company.countriesServed,
        }
      : null,
  });
});

router.post('/products', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) {
    return res.status(400).json({ error: 'You must register a company profile before publishing products.' });
  }
  const company = await db.findById<CompanyRecord>('Companies', req.user!.companyId);
  if (!company) return res.status(404).json({ error: 'Company not found' });

  const schema = z.object({
    title: z.string().min(2),
    description: z.string().min(5),
    category: z.string().min(2),
    subcategory: z.string().optional(),
    hsCode: z.string().min(4),
    moq: z.number().positive(),
    moqUnit: z.string().default('Units'),
    pricePerUnit: z.number().nonnegative(),
    currency: z.string().default('USD'),
    manufacturingCapacity: z.string().optional(),
    countryOfOrigin: z.string().min(2),
    packagingInfo: z.string().optional(),
    leadTimeDays: z.number().int().positive().default(14),
    sampleAvailable: z.boolean().default(false),
    certifications: z.array(z.string()).default([]),
    preferredTradeTerms: z.array(z.string()).default(['FOB']),
    deliveryCountries: z.array(z.string()).default(['Worldwide']),
    specifications: z.record(z.string(), z.string()).default({}),
    images: z.array(z.string()).default([]),
    published: z.boolean().default(true),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product details' });
  }

  const product = await db.insert<Omit<ProductRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Products',
    {
      ...parsed.data,
      companyId: company.id,
      companyName: company.name,
      companyVerified: company.verificationStatus === 'Verified',
      supplierType: company.businessTypes[0] || 'supplier',
      featured: false,
      savedByUsers: [],
    },
    'prd'
  );

  await recordAudit({
    actorUserId: req.user!.userId,
    companyId: company.id,
    action: 'PRODUCT_CREATED',
    resourceType: 'Products',
    resourceId: product.id,
  });

  res.status(201).json({ product });
});

router.patch('/products/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const product = await db.findById<ProductRecord>('Products', req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (req.user!.role !== 'super_admin' && req.user!.companyId !== product.companyId) {
    return res.status(403).json({ error: 'Access denied' });
  }
  const updated = await db.updateById<ProductRecord>('Products', product.id, req.body);
  res.json({ product: updated });
});

router.delete('/products/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const product = await db.findById<ProductRecord>('Products', req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (req.user!.role !== 'super_admin' && req.user!.companyId !== product.companyId) {
    return res.status(403).json({ error: 'Access denied' });
  }
  await db.deleteById('Products', product.id);
  res.json({ deleted: true });
});

router.post('/products/:id/save', requireAuth, async (req: AuthenticatedRequest, res) => {
  const product = await db.findById<ProductRecord>('Products', req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const saved = new Set(product.savedByUsers || []);
  if (saved.has(req.user!.userId)) saved.delete(req.user!.userId);
  else saved.add(req.user!.userId);
  const updated = await db.updateById<ProductRecord>('Products', product.id, {
    savedByUsers: Array.from(saved),
  });
  res.json({ saved: saved.has(req.user!.userId), product: updated });
});

router.post('/products/:id/enquiry', requireAuth, async (req: AuthenticatedRequest, res) => {
  const product = await db.findById<ProductRecord>('Products', req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required to send enquiries.' });

  const { message } = req.body || {};
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Enquiry message required' });
  }

  const senderUser = await db.findById<UserRecord>('Users', req.user!.userId);
  const sellerCompany = await db.findById<CompanyRecord>('Companies', product.companyId);

  const conv = await db.insert<Omit<ConversationRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Conversations',
    {
      participantCompanyIds: Array.from(new Set([req.user!.companyId, product.companyId])),
      participantUserIds: Array.from(
        new Set([req.user!.userId, ...(sellerCompany ? [sellerCompany.ownerUserId] : [])])
      ),
      subject: `Enquiry: ${product.title}`,
      contextType: 'product',
      contextId: product.id,
      blockedByCompanyIds: [],
      lastMessageAt: new Date().toISOString(),
      lastMessagePreview: message.slice(0, 120),
    },
    'cnv'
  );

  const msg = await db.insert<Omit<MessageRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Messages',
    {
      conversationId: conv.id,
      senderUserId: req.user!.userId,
      senderCompanyId: req.user!.companyId,
      senderName: senderUser?.fullName || req.user!.email,
      body: message,
      readByUserIds: [req.user!.userId],
    },
    'msg'
  );

  if (sellerCompany) {
    await notifyUser({
      userId: sellerCompany.ownerUserId,
      companyId: sellerCompany.id,
      type: 'enquiry',
      title: `New Product Enquiry: ${product.title}`,
      body: message.slice(0, 140),
      linkView: 'messages',
    });
  }

  res.status(201).json({ conversation: conv, message: msg });
});

router.post('/reports', requireAuth, async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    targetType: z.enum(['product', 'company', 'order', 'user']),
    targetId: z.string().min(2),
    reason: z.string().min(3),
    details: z.string().min(5),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid report payload' });

  const dispute = await db.insert<Omit<DisputeRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Disputes',
    {
      reporterUserId: req.user!.userId,
      reporterCompanyId: req.user!.companyId,
      ...parsed.data,
      status: 'Open',
    },
    'dsp'
  );
  res.status(201).json({ dispute });
});

// --- RFQs & Quotations ---

router.get('/rfqs', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category.toLowerCase() : '';
  const country = typeof req.query.country === 'string' ? req.query.country.toLowerCase() : '';
  const mineOnly = req.query.mine === 'true';

  const rfqs = await db.findAll<RFQRecord>('RFQs');
  const filtered = rfqs.filter((r) => {
    if (mineOnly && req.user?.companyId && r.buyerCompanyId !== req.user.companyId) return false;
    if (category && r.category.toLowerCase() !== category) return false;
    if (country && r.destinationCountry.toLowerCase() !== country) return false;
    return true;
  });

  res.json({ rfqs: filtered });
});

router.post('/rfqs', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required to publish an RFQ' });
  const company = await db.findById<CompanyRecord>('Companies', req.user!.companyId);
  if (!company) return res.status(404).json({ error: 'Company not found' });

  const schema = z.object({
    productName: z.string().min(2),
    category: z.string().min(2),
    specifications: z.string().min(5),
    requiredQuantity: z.number().positive(),
    unit: z.string().default('Units'),
    budget: z.number().nonnegative(),
    currency: z.string().default('USD'),
    destinationCountry: z.string().min(2),
    deliveryDeadline: z.string().min(4),
    packagingRequirements: z.string().optional(),
    preferredTradeTerms: z.string().default('FOB'),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid RFQ' });

  const rfq = await db.insert<Omit<RFQRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'RFQs',
    {
      ...parsed.data,
      buyerCompanyId: company.id,
      buyerCompanyName: company.name,
      buyerUserId: req.user!.userId,
      supportingDocs: [],
      status: 'Open',
      shortlistedQuotationIds: [],
    },
    'rfq'
  );

  await recordAudit({
    actorUserId: req.user!.userId,
    companyId: company.id,
    action: 'RFQ_CREATED',
    resourceType: 'RFQs',
    resourceId: rfq.id,
  });

  res.status(201).json({ rfq });
});

router.get('/rfqs/:id/quotations', requireAuth, async (req: AuthenticatedRequest, res) => {
  const rfq = await db.findById<RFQRecord>('RFQs', req.params.id);
  if (!rfq) return res.status(404).json({ error: 'RFQ not found' });

  const quotes = await db.findAll<QuotationRecord>('Quotations', (q) => q.rfqId === rfq.id);
  const visible = quotes.filter(
    (q) =>
      req.user!.role === 'super_admin' ||
      req.user!.companyId === rfq.buyerCompanyId ||
      req.user!.companyId === q.sellerCompanyId
  );
  res.json({ quotations: visible });
});

router.post('/rfqs/:id/quotations', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required to submit quotation' });
  const rfq = await db.findById<RFQRecord>('RFQs', req.params.id);
  if (!rfq || rfq.status === 'Closed' || rfq.status === 'Cancelled') {
    return res.status(400).json({ error: 'RFQ is not open for quotations' });
  }
  const seller = await db.findById<CompanyRecord>('Companies', req.user!.companyId);
  if (!seller) return res.status(404).json({ error: 'Seller company not found' });

  const schema = z.object({
    unitPrice: z.number().positive(),
    currency: z.string().default(rfq.currency),
    moq: z.number().positive(),
    leadTimeDays: z.number().int().positive(),
    tradeTerms: z.string().min(2),
    validityDate: z.string().min(4),
    notes: z.string().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid quotation' });

  const quote = await db.insert<Omit<QuotationRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Quotations',
    {
      rfqId: rfq.id,
      sellerCompanyId: seller.id,
      sellerCompanyName: seller.name,
      sellerUserId: req.user!.userId,
      unitPrice: parsed.data.unitPrice,
      totalPrice: Number((parsed.data.unitPrice * rfq.requiredQuantity).toFixed(2)),
      currency: parsed.data.currency,
      moq: parsed.data.moq,
      leadTimeDays: parsed.data.leadTimeDays,
      tradeTerms: parsed.data.tradeTerms,
      validityDate: parsed.data.validityDate,
      notes: parsed.data.notes,
      attachments: [],
      revisionNumber: 1,
      status: 'Submitted',
    },
    'quo'
  );

  await notifyUser({
    userId: rfq.buyerUserId,
    companyId: rfq.buyerCompanyId,
    type: 'quotation',
    title: `New Quotation on ${rfq.productName}`,
    body: `${seller.name} quoted ${quote.currency} ${quote.unitPrice}/unit (${quote.tradeTerms}).`,
    linkView: 'rfqs',
  });

  res.status(201).json({ quotation: quote });
});

router.patch('/quotations/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const quote = await db.findById<QuotationRecord>('Quotations', req.params.id);
  if (!quote) return res.status(404).json({ error: 'Quotation not found' });
  const rfq = await db.findById<RFQRecord>('RFQs', quote.rfqId);
  if (!rfq) return res.status(404).json({ error: 'Parent RFQ not found' });

  const isSeller = req.user!.companyId === quote.sellerCompanyId;
  const isBuyer = req.user!.companyId === rfq.buyerCompanyId;
  if (!isSeller && !isBuyer && req.user!.role !== 'super_admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  const patch: Partial<QuotationRecord> = {};
  if (isSeller && req.body.unitPrice !== undefined) {
    patch.unitPrice = Number(req.body.unitPrice);
    patch.totalPrice = Number((patch.unitPrice * rfq.requiredQuantity).toFixed(2));
    patch.revisionNumber = (quote.revisionNumber || 1) + 1;
  }
  if (isSeller && req.body.notes !== undefined) patch.notes = req.body.notes;
  if (isSeller && req.body.status === 'Withdrawn') patch.status = 'Withdrawn';
  if (isBuyer && ['Negotiating', 'Shortlisted', 'Rejected'].includes(req.body.status)) {
    patch.status = req.body.status;
  }

  const updated = await db.updateById<QuotationRecord>('Quotations', quote.id, patch);
  res.json({ quotation: updated });
});

router.post('/quotations/:id/accept', requireAuth, async (req: AuthenticatedRequest, res) => {
  const quote = await db.findById<QuotationRecord>('Quotations', req.params.id);
  if (!quote) return res.status(404).json({ error: 'Quotation not found' });
  const rfq = await db.findById<RFQRecord>('RFQs', quote.rfqId);
  if (!rfq) return res.status(404).json({ error: 'RFQ not found' });

  if (req.user!.role !== 'super_admin' && req.user!.companyId !== rfq.buyerCompanyId) {
    return res.status(403).json({ error: 'Only the buyer can accept a quotation' });
  }

  await db.updateById<QuotationRecord>('Quotations', quote.id, { status: 'Accepted' });
  await db.updateById<RFQRecord>('RFQs', rfq.id, {
    status: 'Accepted',
    acceptedQuotationId: quote.id,
  });

  const sellerCompany = await db.findById<CompanyRecord>('Companies', quote.sellerCompanyId);

  const orderNumber = `TB-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
  const order = await db.insert<Omit<OrderRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Orders',
    {
      orderNumber,
      rfqId: rfq.id,
      quotationId: quote.id,
      buyerCompanyId: rfq.buyerCompanyId,
      buyerCompanyName: rfq.buyerCompanyName,
      sellerCompanyId: quote.sellerCompanyId,
      sellerCompanyName: quote.sellerCompanyName,
      items: [
        {
          title: rfq.productName,
          quantity: rfq.requiredQuantity,
          unit: rfq.unit,
          unitPrice: quote.unitPrice,
          total: quote.totalPrice,
        },
      ],
      totalAmount: quote.totalPrice,
      currency: quote.currency,
      paymentTerms: req.body.paymentTerms || '30% Advance, 70% Against BL Copy',
      tradeTerms: quote.tradeTerms,
      originCountry: sellerCompany?.registrationCountry || 'Origin TBD',
      destinationCountry: rfq.destinationCountry,
      status: 'Order Confirmed',
      history: [
        {
          status: 'RFQ Created',
          note: `RFQ created for ${rfq.productName}`,
          actorUserId: rfq.buyerUserId,
          timestamp: rfq.createdAt,
        },
        {
          status: 'Quotation Accepted',
          note: `Accepted quotation ${quote.id} from ${quote.sellerCompanyName}`,
          actorUserId: req.user!.userId,
          timestamp: new Date().toISOString(),
        },
        {
          status: 'Order Confirmed',
          note: `Order ${orderNumber} generated from accepted quotation`,
          actorUserId: req.user!.userId,
          timestamp: new Date().toISOString(),
        },
      ],
    },
    'ord'
  );

  await notifyUser({
    userId: quote.sellerUserId,
    companyId: quote.sellerCompanyId,
    type: 'order',
    title: `Quotation Accepted — Order ${orderNumber}`,
    body: `${rfq.buyerCompanyName} accepted your quotation for ${rfq.productName}.`,
    linkView: 'orders',
  });

  const io = getSocketServer();
  if (io) {
    io.to(`company:${quote.sellerCompanyId}`).emit('order:created', order);
    io.to(`company:${rfq.buyerCompanyId}`).emit('order:created', order);
  }

  await recordAudit({
    actorUserId: req.user!.userId,
    companyId: rfq.buyerCompanyId,
    action: 'ORDER_CREATED_FROM_QUOTATION',
    resourceType: 'Orders',
    resourceId: order.id,
  });

  res.status(201).json({ order, rfqId: rfq.id });
});

export default router;
