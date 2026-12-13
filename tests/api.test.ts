import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { db } from '../server/db/store.ts';
import { createAppServer } from '../server.ts';

let app: any;
let buyerToken = '';
let sellerToken = '';
let sellerCompanyId = '';
let rfqId = '';
let quoteId = '';
let orderId = '';
let docId = '';

beforeAll(async () => {
  const tmpDb = path.join(os.tmpdir(), `tradebridge_test_${Date.now()}.sqlite`);
  if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
  await db.init(tmpDb);
  const srv = await createAppServer();
  app = srv.app;
});

describe('TradeBridge Global Critical Workflows', () => {
  it('returns healthy status and empty marketplace by default (no fake data)', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const home = await request(app).get('/api/ecosystem/public/home-summary');
    expect(home.status).toBe(200);
    expect(home.body.counts.products).toBe(0);
    expect(home.body.categories.length).toBeGreaterThan(5);
  });

  it('registers buyer and seller companies with JWT tokens', async () => {
    const buyerRes = await request(app).post('/api/auth/register').send({
      email: 'buyer@testcorp.example',
      password: 'Password123!',
      fullName: 'Elena Buyer',
      phone: '+49-40-555010',
      role: 'importer',
      company: {
        name: 'Hamburg Industrial Imports GmbH',
        businessTypes: ['importer'],
        registrationCountry: 'Germany',
        registeredAddress: 'Hafenstrasse 12, Hamburg',
        phoneNumber: '+49-40-555010',
      },
    });
    expect(buyerRes.status).toBe(201);
    buyerToken = buyerRes.body.accessToken;

    const sellerRes = await request(app).post('/api/auth/register').send({
      email: 'seller@testcorp.example',
      password: 'Password123!',
      fullName: 'Vikram Exporter',
      phone: '+91-22-555019',
      role: 'manufacturer',
      company: {
        name: 'Apex Precision Exports Pvt Ltd',
        businessTypes: ['manufacturer', 'exporter'],
        registrationCountry: 'India',
        registeredAddress: 'MIDC Industrial Area, Pune',
        phoneNumber: '+91-22-555019',
      },
    });
    expect(sellerRes.status).toBe(201);
    sellerToken = sellerRes.body.accessToken;
    sellerCompanyId = sellerRes.body.company.id;
  });

  it('enforces company-level isolation and allows product publishing', async () => {
    const prodRes = await request(app)
      .post('/api/marketplace/products')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        title: 'CNC Brass Hydraulic Valves',
        description: 'High-pressure forged brass hydraulic valves ISO 9001',
        category: 'Industrial Machinery & Equipment',
        hsCode: '848180',
        moq: 500,
        moqUnit: 'Pieces',
        pricePerUnit: 14.5,
        currency: 'USD',
        countryOfOrigin: 'India',
        leadTimeDays: 15,
      });
    expect(prodRes.status).toBe(201);
    expect(prodRes.body.product.companyVerified).toBe(false);

    // Unauthenticated private orders access rejected
    const unauth = await request(app).get('/api/operations/orders');
    expect(unauth.status).toBe(401);
  });

  it('completes RFQ -> Quotation -> Acceptance -> Order -> PDF Commercial Invoice flow', async () => {
    const rfqRes = await request(app)
      .post('/api/marketplace/rfqs')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        productName: 'CNC Brass Hydraulic Valves',
        category: 'Industrial Machinery & Equipment',
        specifications: 'BSP threaded 1/2 inch, tested to 250 bar',
        requiredQuantity: 1000,
        unit: 'Pieces',
        budget: 15000,
        currency: 'USD',
        destinationCountry: 'Germany',
        deliveryDeadline: '2027-02-15',
        preferredTradeTerms: 'CIF',
      });
    expect(rfqRes.status).toBe(201);
    rfqId = rfqRes.body.rfq.id;

    const quoteRes = await request(app)
      .post(`/api/marketplace/rfqs/${rfqId}/quotations`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        unitPrice: 13.75,
        currency: 'USD',
        moq: 500,
        leadTimeDays: 14,
        tradeTerms: 'CIF Hamburg',
        validityDate: '2027-01-30',
        notes: 'Includes EN 10204 inspection report',
      });
    expect(quoteRes.status).toBe(201);
    quoteId = quoteRes.body.quotation.id;

    // Seller cannot accept buyer's RFQ
    const badAccept = await request(app)
      .post(`/api/marketplace/quotations/${quoteId}/accept`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({});
    expect(badAccept.status).toBe(403);

    const acceptRes = await request(app)
      .post(`/api/marketplace/quotations/${quoteId}/accept`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({});
    expect(acceptRes.status).toBe(201);
    orderId = acceptRes.body.order.id;
    expect(acceptRes.body.order.totalAmount).toBe(13750);

    // Generate PDF Commercial Invoice
    const docRes = await request(app)
      .post('/api/operations/documents')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        orderId,
        category: 'Commercial Invoice',
        title: 'Commercial Invoice CI-1001',
        payload: {
          sellerName: 'Apex Precision Exports Pvt Ltd',
          buyerName: 'Hamburg Industrial Imports GmbH',
          tradeTerms: 'CIF Hamburg',
          currency: 'USD',
          totalAmount: 13750,
        },
      });
    expect(docRes.status).toBe(201);
    docId = docRes.body.document.id;

    const pdfRes = await request(app)
      .get(`/api/operations/documents/${docId}/pdf`)
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(sellerCompanyId).toBeTruthy();
  });
});
