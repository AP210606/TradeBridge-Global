import { Router } from 'express';
import fs from 'node:fs';
import { z } from 'zod';
import { db } from '../db/store.ts';
import { optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { notifyUser, recordAudit } from '../services/audit.ts';
import { generateTradeDocumentPdf } from '../services/pdfService.ts';
import { resolveSafeStoragePath, uploadPrivate } from '../services/storageService.ts';
import type {
  BookingRecord,
  CompanyRecord,
  CustomsRequestRecord,
  DocumentCategory,
  DocumentRecord,
  ExpenseRecord,
  FreightQuotationRecord,
  LogisticsServiceRecord,
  OrderRecord,
  OrderStatus,
  PaymentRecord,
  ShipmentRecord,
  TrackingEventRecord,
} from '../../src/types/trade.ts';

const router = Router();

// --- ORDERS ---

router.get('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
  const all = await db.findAll<OrderRecord>('Orders');
  const visible =
    req.user!.role === 'super_admin'
      ? all
      : all.filter(
          (o) => o.buyerCompanyId === req.user!.companyId || o.sellerCompanyId === req.user!.companyId
        );
  res.json({ orders: visible });
});

router.post('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required' });
  const buyer = await db.findById<CompanyRecord>('Companies', req.user!.companyId);
  if (!buyer) return res.status(404).json({ error: 'Buyer company not found' });

  const schema = z.object({
    sellerCompanyId: z.string().min(2),
    items: z
      .array(
        z.object({
          productId: z.string().optional(),
          title: z.string().min(2),
          hsCode: z.string().optional(),
          quantity: z.number().positive(),
          unit: z.string().default('Units'),
          unitPrice: z.number().nonnegative(),
        })
      )
      .min(1),
    currency: z.string().default('USD'),
    paymentTerms: z.string().default('30% Advance, 70% Against Documents'),
    tradeTerms: z.string().default('FOB'),
    destinationCountry: z.string().min(2),
    notes: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid order' });

  const seller = await db.findById<CompanyRecord>('Companies', parsed.data.sellerCompanyId);
  if (!seller) return res.status(404).json({ error: 'Seller company not found' });

  const items = parsed.data.items.map((it) => ({
    ...it,
    total: Number((it.quantity * it.unitPrice).toFixed(2)),
  }));
  const totalAmount = items.reduce((acc, it) => acc + it.total, 0);
  const orderNumber = `TB-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

  const order = await db.insert<Omit<OrderRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Orders',
    {
      orderNumber,
      buyerCompanyId: buyer.id,
      buyerCompanyName: buyer.name,
      sellerCompanyId: seller.id,
      sellerCompanyName: seller.name,
      items,
      totalAmount: Number(totalAmount.toFixed(2)),
      currency: parsed.data.currency,
      paymentTerms: parsed.data.paymentTerms,
      tradeTerms: parsed.data.tradeTerms,
      originCountry: seller.registrationCountry,
      destinationCountry: parsed.data.destinationCountry,
      status: 'Order Confirmed',
      notes: parsed.data.notes,
      history: [
        {
          status: 'Order Confirmed',
          note: 'Direct trade order placed',
          actorUserId: req.user!.userId,
          timestamp: new Date().toISOString(),
        },
      ],
    },
    'ord'
  );

  await notifyUser({
    userId: seller.ownerUserId,
    companyId: seller.id,
    type: 'order',
    title: `New Trade Order ${orderNumber}`,
    body: `${buyer.name} placed an order totaling ${order.currency} ${order.totalAmount}.`,
    linkView: 'orders',
  });

  await recordAudit({
    actorUserId: req.user!.userId,
    companyId: buyer.id,
    action: 'ORDER_CREATED',
    resourceType: 'Orders',
    resourceId: order.id,
  });

  res.status(201).json({ order });
});

router.patch('/orders/:id/status', requireAuth, async (req: AuthenticatedRequest, res) => {
  const order = await db.findById<OrderRecord>('Orders', req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const isParticipant =
    req.user!.role === 'super_admin' ||
    req.user!.companyId === order.buyerCompanyId ||
    req.user!.companyId === order.sellerCompanyId;
  if (!isParticipant) return res.status(403).json({ error: 'Access denied' });

  const { status, note } = req.body || {};
  if (!status || typeof status !== 'string') return res.status(400).json({ error: 'Status required' });

  const nextHistory = [
    ...(order.history || []),
    {
      status: status as OrderStatus,
      note: typeof note === 'string' && note ? note : `Status updated to ${status}`,
      actorUserId: req.user!.userId,
      timestamp: new Date().toISOString(),
    },
  ];

  const updated = await db.updateById<OrderRecord>('Orders', order.id, {
    status: status as OrderStatus,
    history: nextHistory,
  });

  await recordAudit({
    actorUserId: req.user!.userId,
    companyId: req.user!.companyId,
    action: `ORDER_STATUS_${status.toUpperCase().replace(/\s+/g, '_')}`,
    resourceType: 'Orders',
    resourceId: order.id,
  });

  res.json({ order: updated });
});

// --- TRADE DOCUMENTS ---

router.get('/documents', requireAuth, async (req: AuthenticatedRequest, res) => {
  const all = await db.findAll<DocumentRecord>('Documents');
  const visible =
    req.user!.role === 'super_admin'
      ? all
      : all.filter(
          (d) =>
            d.companyId === req.user!.companyId ||
            (req.user!.companyId && (d.sharedWithCompanyIds || []).includes(req.user!.companyId))
        );
  res.json({ documents: visible });
});

router.post('/documents', requireAuth, uploadPrivate.single('file'), async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required' });

  let payloadObj: Record<string, unknown> = {};
  if (typeof req.body.payload === 'string') {
    try {
      payloadObj = JSON.parse(req.body.payload);
    } catch {
      payloadObj = {};
    }
  } else if (req.body.payload && typeof req.body.payload === 'object') {
    payloadObj = req.body.payload;
  }

  const category = (req.body.category || 'Commercial Invoice') as DocumentCategory;
  const externalCategories = new Set([
    'Bill of Lading',
    'Air Waybill',
    'Certificate of Origin',
    'Inspection Certificate',
    'Insurance Certificate',
    'Customs Declaration',
  ]);
  const issuanceType = externalCategories.has(category) ? 'externally_issued' : 'user_draft';

  const doc = await db.insert<Omit<DocumentRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Documents',
    {
      companyId: req.user!.companyId,
      orderId: req.body.orderId || undefined,
      shipmentId: req.body.shipmentId || undefined,
      category,
      issuanceType,
      documentNumber: req.body.documentNumber || `DOC-${Date.now().toString().slice(-7)}`,
      title: req.body.title || `${category} (${issuanceType === 'user_draft' ? 'Draft' : 'Issued'})`,
      issuerName: req.body.issuerName || undefined,
      issuedDate: req.body.issuedDate || new Date().toISOString().slice(0, 10),
      payload: payloadObj,
      filePath: req.file?.filename,
      sharedWithCompanyIds: Array.isArray(req.body.sharedWithCompanyIds) ? req.body.sharedWithCompanyIds : [],
      createdByUserId: req.user!.userId,
    },
    'doc'
  );

  await recordAudit({
    actorUserId: req.user!.userId,
    companyId: req.user!.companyId,
    action: 'DOCUMENT_CREATED',
    resourceType: 'Documents',
    resourceId: doc.id,
  });

  res.status(201).json({ document: doc });
});

router.get('/documents/:id/pdf', requireAuth, async (req: AuthenticatedRequest, res) => {
  const doc = await db.findById<DocumentRecord>('Documents', req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });

  const allowed =
    req.user!.role === 'super_admin' ||
    doc.companyId === req.user!.companyId ||
    (req.user!.companyId && doc.sharedWithCompanyIds.includes(req.user!.companyId));
  if (!allowed) return res.status(403).json({ error: 'Access denied' });

  if (doc.filePath) {
    const safePath = resolveSafeStoragePath('private', doc.filePath);
    if (safePath && fs.existsSync(safePath)) {
      return res.sendFile(safePath);
    }
  }

  const pdfBuffer = await generateTradeDocumentPdf(doc);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${doc.documentNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf"`);
  res.send(pdfBuffer);
});

// --- LOGISTICS MARKETPLACE & BOOKINGS ---

router.get('/logistics/services', optionalAuth, async (req, res) => {
  const serviceType = typeof req.query.serviceType === 'string' ? req.query.serviceType : '';
  const all = await db.findAll<LogisticsServiceRecord>('LogisticsServices', (s) => s.active);
  const filtered = serviceType ? all.filter((s) => s.serviceType === serviceType) : all;
  res.json({ services: filtered });
});

router.post('/logistics/services', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required' });
  const company = await db.findById<CompanyRecord>('Companies', req.user!.companyId);
  if (!company) return res.status(404).json({ error: 'Company not found' });

  if (company.verificationStatus !== 'Verified' && req.user!.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only verified logistics companies can publish active service profiles.' });
  }

  const schema = z.object({
    serviceType: z.enum([
      'Sea freight',
      'Air freight',
      'Road transportation',
      'Rail transportation',
      'Freight forwarding',
      'Warehousing',
      'Container transportation',
      'Door-to-door delivery',
    ]),
    title: z.string().min(3),
    originRegions: z.array(z.string()).min(1),
    destinationRegions: z.array(z.string()).min(1),
    transitTimeRange: z.string().min(2),
    baseRateUsd: z.number().nonnegative(),
    rateUnit: z.string().default('per CBM / Container'),
    containerTypes: z.array(z.string()).default(['20ft FCL', '40ft FCL', 'LCL']),
    description: z.string().min(5),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid service profile' });

  const service = await db.insert<Omit<LogisticsServiceRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'LogisticsServices',
    {
      ...parsed.data,
      companyId: company.id,
      companyName: company.name,
      companyVerified: company.verificationStatus === 'Verified',
      active: true,
    },
    'lgs'
  );
  res.status(201).json({ service });
});

router.get('/logistics/bookings', requireAuth, async (req: AuthenticatedRequest, res) => {
  const all = await db.findAll<BookingRecord>('Bookings');
  const visible =
    req.user!.role === 'super_admin' || req.user!.role === 'logistics_company'
      ? all
      : all.filter(
          (b) =>
            b.requesterCompanyId === req.user!.companyId || b.logisticsCompanyId === req.user!.companyId
        );
  res.json({ bookings: visible });
});

router.post('/logistics/bookings', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required' });
  const company = await db.findById<CompanyRecord>('Companies', req.user!.companyId);
  if (!company) return res.status(404).json({ error: 'Company not found' });

  const schema = z.object({
    orderId: z.string().optional(),
    origin: z.string().min(2),
    destination: z.string().min(2),
    cargoWeightKg: z.number().positive(),
    dimensionsCm: z.string().min(2),
    cargoType: z.string().min(2),
    containerType: z.string().min(2),
    shipmentDate: z.string().min(4),
    deliveryRequirements: z.string().default('Standard Port-to-Port'),
    serviceType: z.string().default('Sea freight'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid shipping request' });

  const booking = await db.insert<Omit<BookingRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Bookings',
    {
      ...parsed.data,
      requesterCompanyId: company.id,
      requesterCompanyName: company.name,
      status: 'Requested',
    },
    'bkg'
  );
  res.status(201).json({ booking });
});

router.get('/logistics/bookings/:id/quotes', requireAuth, async (req: AuthenticatedRequest, res) => {
  const quotes = await db.findAll<FreightQuotationRecord>('FreightQuotations', (q) => q.bookingId === req.params.id);
  res.json({ quotes });
});

router.post('/logistics/bookings/:id/quotes', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required' });
  const booking = await db.findById<BookingRecord>('Bookings', req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  const company = await db.findById<CompanyRecord>('Companies', req.user!.companyId);
  if (!company) return res.status(404).json({ error: 'Company not found' });

  const schema = z.object({
    price: z.number().positive(),
    currency: z.string().default('USD'),
    estimatedTransitDays: z.number().int().positive(),
    serviceConditions: z.string().min(3),
    validUntil: z.string().min(4),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid freight quotation' });

  const quote = await db.insert<Omit<FreightQuotationRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'FreightQuotations',
    {
      bookingId: booking.id,
      logisticsCompanyId: company.id,
      logisticsCompanyName: company.name,
      ...parsed.data,
      status: 'Submitted',
    },
    'fqt'
  );

  await db.updateById<BookingRecord>('Bookings', booking.id, { status: 'Quoted' });
  res.status(201).json({ quote });
});

router.post('/logistics/freight-quotes/:id/accept', requireAuth, async (req: AuthenticatedRequest, res) => {
  const quote = await db.findById<FreightQuotationRecord>('FreightQuotations', req.params.id);
  if (!quote) return res.status(404).json({ error: 'Freight quote not found' });
  const booking = await db.findById<BookingRecord>('Bookings', quote.bookingId);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (req.user!.role !== 'super_admin' && req.user!.companyId !== booking.requesterCompanyId) {
    return res.status(403).json({ error: 'Only the requester can accept a freight quote' });
  }

  await db.updateById<FreightQuotationRecord>('FreightQuotations', quote.id, { status: 'Accepted' });
  await db.updateById<BookingRecord>('Bookings', booking.id, {
    status: 'Confirmed',
    logisticsCompanyId: quote.logisticsCompanyId,
    logisticsCompanyName: quote.logisticsCompanyName,
    acceptedQuoteId: quote.id,
  });

  const refNumber = `SHP-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
  const shipment = await db.insert<Omit<ShipmentRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Shipments',
    {
      referenceNumber: refNumber,
      bookingId: booking.id,
      orderId: booking.orderId,
      shipperCompanyId: booking.requesterCompanyId,
      logisticsCompanyId: quote.logisticsCompanyId,
      carrierName: quote.logisticsCompanyName,
      origin: booking.origin,
      destination: booking.destination,
      estimatedDeparture: booking.shipmentDate,
      currentStatus: 'Booking Confirmed',
      trackingSource: 'Authorized Logistics Partner Manual Entry',
      lastSyncedAt: new Date().toISOString(),
    },
    'shp'
  );

  await db.insert<Omit<TrackingEventRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'TrackingEvents',
    {
      shipmentId: shipment.id,
      location: booking.origin,
      status: 'Booking Confirmed',
      description: `Freight booking confirmed with ${quote.logisticsCompanyName} (${quote.currency} ${quote.price})`,
      source: 'Authorized Logistics Partner Manual Entry',
      recordedByUserId: req.user!.userId,
      eventTime: new Date().toISOString(),
    },
    'trk'
  );

  res.status(201).json({ booking, shipment });
});

// --- SHIPMENT TRACKING ---

router.get('/shipments', requireAuth, async (req: AuthenticatedRequest, res) => {
  const ref = typeof req.query.ref === 'string' ? req.query.ref.trim().toLowerCase() : '';
  const all = await db.findAll<ShipmentRecord>('Shipments');
  const visible = all.filter((s) => {
    if (ref && !s.referenceNumber.toLowerCase().includes(ref) && !(s.containerNumber || '').toLowerCase().includes(ref)) {
      return false;
    }
    if (req.user!.role === 'super_admin') return true;
    return (
      s.shipperCompanyId === req.user!.companyId ||
      s.consigneeCompanyId === req.user!.companyId ||
      s.logisticsCompanyId === req.user!.companyId
    );
  });
  res.json({ shipments: visible });
});

router.get('/shipments/:id/events', requireAuth, async (req: AuthenticatedRequest, res) => {
  const shipment = await db.findById<ShipmentRecord>('Shipments', req.params.id);
  if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
  const allowed =
    req.user!.role === 'super_admin' ||
    shipment.shipperCompanyId === req.user!.companyId ||
    shipment.consigneeCompanyId === req.user!.companyId ||
    shipment.logisticsCompanyId === req.user!.companyId;
  if (!allowed) return res.status(403).json({ error: 'Access denied' });

  const events = await db.findAll<TrackingEventRecord>('TrackingEvents', (e) => e.shipmentId === shipment.id);
  events.sort((a, b) => a.eventTime.localeCompare(b.eventTime));
  res.json({ shipment, events });
});

router.post('/shipments/:id/events', requireAuth, async (req: AuthenticatedRequest, res) => {
  const shipment = await db.findById<ShipmentRecord>('Shipments', req.params.id);
  if (!shipment) return res.status(404).json({ error: 'Shipment not found' });
  const allowed =
    req.user!.role === 'super_admin' ||
    shipment.logisticsCompanyId === req.user!.companyId ||
    shipment.shipperCompanyId === req.user!.companyId;
  if (!allowed) return res.status(403).json({ error: 'Only assigned logistics partners can post tracking events' });

  const schema = z.object({
    location: z.string().min(2),
    status: z.string().min(2),
    description: z.string().min(3),
    containerNumber: z.string().optional(),
    billOfLadingNumber: z.string().optional(),
    estimatedArrival: z.string().optional(),
    delayReason: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid tracking update' });

  const now = new Date().toISOString();
  const sourceLabel = process.env.CARRIER_API_KEY
    ? 'Configured Carrier Integration'
    : 'Authorized Logistics Partner Manual Update';

  const event = await db.insert<Omit<TrackingEventRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'TrackingEvents',
    {
      shipmentId: shipment.id,
      location: parsed.data.location,
      status: parsed.data.status,
      description: parsed.data.description,
      source: sourceLabel,
      recordedByUserId: req.user!.userId,
      eventTime: now,
    },
    'trk'
  );

  const updated = await db.updateById<ShipmentRecord>('Shipments', shipment.id, {
    currentStatus: parsed.data.status as any,
    containerNumber: parsed.data.containerNumber || shipment.containerNumber,
    billOfLadingNumber: parsed.data.billOfLadingNumber || shipment.billOfLadingNumber,
    estimatedArrival: parsed.data.estimatedArrival || shipment.estimatedArrival,
    delayReason: parsed.data.delayReason,
    trackingSource: sourceLabel,
    lastSyncedAt: now,
  });

  res.status(201).json({ shipment: updated, event });
});

// --- CUSTOMS CLEARANCE ---

router.get('/customs/requests', requireAuth, async (req: AuthenticatedRequest, res) => {
  const all = await db.findAll<CustomsRequestRecord>('CustomsRequests');
  const visible =
    req.user!.role === 'super_admin' || req.user!.role === 'customs_broker'
      ? all
      : all.filter((c) => c.clientCompanyId === req.user!.companyId);
  res.json({ requests: visible });
});

router.post('/customs/requests', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required' });
  const company = await db.findById<CompanyRecord>('Companies', req.user!.companyId);
  if (!company) return res.status(404).json({ error: 'Company not found' });

  const schema = z.object({
    orderId: z.string().optional(),
    shipmentId: z.string().optional(),
    brokerCompanyId: z.string().optional(),
    country: z.string().min(2),
    portOfEntry: z.string().min(2),
    hsCodes: z.array(z.string()).min(1),
    declaredValue: z.number().positive(),
    currency: z.string().default('USD'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid customs clearance request' });

  let brokerName: string | undefined;
  if (parsed.data.brokerCompanyId) {
    const broker = await db.findById<CompanyRecord>('Companies', parsed.data.brokerCompanyId);
    brokerName = broker?.name;
  }

  const reqDoc = await db.insert<Omit<CustomsRequestRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'CustomsRequests',
    {
      ...parsed.data,
      clientCompanyId: company.id,
      clientCompanyName: company.name,
      brokerCompanyName: brokerName,
      checklist: [
        { name: 'Commercial Invoice', required: true, uploaded: false },
        { name: 'Packing List', required: true, uploaded: false },
        { name: 'Bill of Lading / Air Waybill', required: true, uploaded: false },
        { name: 'Certificate of Origin', required: false, uploaded: false },
        { name: 'Import License / IEC Copy', required: true, uploaded: false },
      ],
      status: 'Requested',
    },
    'cst'
  );
  res.status(201).json({ request: reqDoc });
});

router.patch('/customs/requests/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const item = await db.findById<CustomsRequestRecord>('CustomsRequests', req.params.id);
  if (!item) return res.status(404).json({ error: 'Customs request not found' });

  const updated = await db.updateById<CustomsRequestRecord>('CustomsRequests', item.id, {
    status: req.body.status ?? item.status,
    quotedFee: req.body.quotedFee !== undefined ? Number(req.body.quotedFee) : item.quotedFee,
    quoteCurrency: req.body.quoteCurrency ?? item.quoteCurrency,
    missingDocNotes: req.body.missingDocNotes ?? item.missingDocNotes,
    checklist: Array.isArray(req.body.checklist) ? req.body.checklist : item.checklist,
    brokerCompanyId: req.body.brokerCompanyId ?? item.brokerCompanyId ?? req.user!.companyId,
  });

  res.json({ request: updated });
});

// --- PAYMENTS & EXPENSES ---

const APPROX_USD_RATES: Record<string, number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  INR: 0.012,
  AED: 0.272,
  SGD: 0.74,
  JPY: 0.0067,
  CNY: 0.138,
};

router.get('/finance/payments', requireAuth, async (req: AuthenticatedRequest, res) => {
  const all = await db.findAll<PaymentRecord>('Payments');
  const visible =
    req.user!.role === 'super_admin'
      ? all
      : all.filter(
          (p) => p.payerCompanyId === req.user!.companyId || p.payeeCompanyId === req.user!.companyId
        );
  res.json({ payments: visible });
});

router.post('/finance/payments', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required' });
  const schema = z.object({
    orderId: z.string().optional(),
    payeeCompanyId: z.string().min(2),
    paymentType: z.enum(['Advance', 'Partial', 'Final', 'Freight', 'Customs', 'Subscription']),
    amount: z.number().positive(),
    currency: z.string().default('USD'),
    exchangeRateToUsd: z.number().positive().optional(),
    dueDate: z.string().optional(),
    method: z.enum(['Wire Transfer (Manual Record)', 'Letter of Credit (Manual Record)', 'Sandbox Gateway']).default('Wire Transfer (Manual Record)'),
    referenceCode: z.string().optional(),
    status: z.enum(['Pending', 'Partially Paid', 'Paid', 'Overdue', 'Cancelled']).default('Pending'),
    notes: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid payment record' });

  const rate = parsed.data.exchangeRateToUsd || APPROX_USD_RATES[parsed.data.currency] || 1;
  const payment = await db.insert<Omit<PaymentRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Payments',
    {
      ...parsed.data,
      payerCompanyId: req.user!.companyId,
      exchangeRateToUsd: rate,
      amountUsd: Number((parsed.data.amount * rate).toFixed(2)),
      paidDate: parsed.data.status === 'Paid' ? new Date().toISOString().slice(0, 10) : undefined,
    },
    'pay'
  );
  res.status(201).json({ payment });
});

router.patch('/finance/payments/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const payment = await db.findById<PaymentRecord>('Payments', req.params.id);
  if (!payment) return res.status(404).json({ error: 'Payment not found' });
  if (
    req.user!.role !== 'super_admin' &&
    payment.payerCompanyId !== req.user!.companyId &&
    payment.payeeCompanyId !== req.user!.companyId
  ) {
    return res.status(403).json({ error: 'Access denied' });
  }
  const updated = await db.updateById<PaymentRecord>('Payments', payment.id, {
    status: req.body.status ?? payment.status,
    paidDate: req.body.status === 'Paid' ? new Date().toISOString().slice(0, 10) : payment.paidDate,
    referenceCode: req.body.referenceCode ?? payment.referenceCode,
  });
  res.json({ payment: updated });
});

router.get('/finance/expenses', requireAuth, async (req: AuthenticatedRequest, res) => {
  const all = await db.findAll<ExpenseRecord>('Expenses');
  const visible =
    req.user!.role === 'super_admin' ? all : all.filter((e) => e.companyId === req.user!.companyId);
  res.json({ expenses: visible });
});

router.post('/finance/expenses', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.user!.companyId) return res.status(400).json({ error: 'Company profile required' });
  const schema = z.object({
    orderId: z.string().optional(),
    category: z.enum(['Freight', 'Insurance', 'Packaging', 'Customs Duty', 'Brokerage', 'Bank Charges', 'Inspection', 'Other']),
    amount: z.number().positive(),
    currency: z.string().default('USD'),
    description: z.string().min(2),
    incurredDate: z.string().min(4),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid expense record' });

  const expense = await db.insert<Omit<ExpenseRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Expenses',
    {
      ...parsed.data,
      companyId: req.user!.companyId,
    },
    'exp'
  );
  res.status(201).json({ expense });
});

export default router;
