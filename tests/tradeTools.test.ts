import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { Express } from 'express';
import { db } from '../server/db/store.ts';
import { createAppServer } from '../server.ts';
import {
  CONTAINER_SPECS,
  COUNTRY_CHECKLISTS,
  HS_CODE_DIRECTORY,
  INCOTERMS_2020,
  INDICATIVE_FX_RATES,
  REFERENCE_DISCLAIMERS,
} from '../src/data/tradeToolsData.ts';
import {
  buildTradeDocumentDraftPayload,
  calculateBreakEven,
  calculateCbmAndContainerLoad,
  calculateExportProfit,
  calculateFreightEstimate,
  calculateImportLandedCost,
  convertTradeCurrency,
  filterHsCodes,
  type TradeDocumentCategory,
} from '../src/utils/tradeToolsCalculations.ts';

let app: Express;
let exporterToken = '';

beforeAll(async () => {
  const tmpDb = path.join(os.tmpdir(), `tradebridge_tools_${Date.now()}.sqlite`);
  if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
  await db.init(tmpDb);
  const srv = await createAppServer();
  app = srv.app;

  const regRes = await request(app).post('/api/auth/register').send({
    email: 'tools-exporter@testcorp.example',
    password: 'Password123!',
    fullName: 'Arjun Mehta',
    phone: '+91-22-555099',
    role: 'exporter',
    company: {
      name: 'Meridian Export Works Pvt Ltd',
      businessTypes: ['exporter', 'manufacturer'],
      registrationCountry: 'India',
      registeredAddress: 'Andheri East, Mumbai',
      phoneNumber: '+91-22-555099',
    },
  });
  expect(regRes.status).toBe(201);
  exporterToken = regRes.body.accessToken;
});

describe('All 13 Trade Tools Verification', () => {
  it('1. Export Profit Calculator computes revenue, costs, net profit, and margin', () => {
    const res = calculateExportProfit({
      quantity: 1000,
      unitCost: 12,
      sellPrice: 21,
      packaging: 450,
      freight: 1800,
      insurance: 220,
      exportDuty: 0,
    });
    expect(res.revenue).toBe(21000);
    expect(res.cogs).toBe(12000);
    expect(res.totalCosts).toBe(14470);
    expect(res.netProfit).toBe(6530);
    expect(res.marginPct).toBeCloseTo(31.095, 2);
  });

  it('2. Import Landed Cost Calculator computes CIF, customs duty, VAT, and per-unit landed cost', () => {
    const res = calculateImportLandedCost({
      fobValue: 25000,
      freight: 2200,
      insurancePct: 0.5,
      dutyPct: 7.5,
      vatPct: 18,
      brokerFee: 350,
      units: 1000,
    });
    expect(res.insurance).toBeCloseTo(136, 2);
    expect(res.cif).toBeCloseTo(27336, 2);
    expect(res.duty).toBeCloseTo(2050.2, 2);
    expect(res.vat).toBeCloseTo(5289.516, 2);
    expect(res.totalLanded).toBeCloseTo(35025.716, 2);
    expect(res.perUnit).toBeCloseTo(35.0257, 3);
  });

  it('3. Currency Converter supports indicative reference rates and verified rate override', () => {
    expect(Object.keys(INDICATIVE_FX_RATES).length).toBeGreaterThanOrEqual(8);
    expect(REFERENCE_DISCLAIMERS.fxRates.toLowerCase()).toContain('not live');

    const indicative = convertTradeCurrency(1000, 'USD', 'INR');
    expect(indicative.autoRate).toBe(INDICATIVE_FX_RATES.INR);
    expect(indicative.converted).toBeCloseTo(1000 * INDICATIVE_FX_RATES.INR, 2);

    const overridden = convertTradeCurrency(1000, 'USD', 'INR', '85.5');
    expect(overridden.activeRate).toBe(85.5);
    expect(overridden.converted).toBe(85500);
  });

  it('4. HS Code Finder searches by HS code, product keyword, and chapter', () => {
    expect(HS_CODE_DIRECTORY.length).toBeGreaterThanOrEqual(8);
    expect(filterHsCodes('')).toHaveLength(HS_CODE_DIRECTORY.length);
    expect(filterHsCodes('8541').some((h) => h.code === '8541.43')).toBe(true);
    expect(filterHsCodes('steel').some((h) => h.code === '7307.21')).toBe(true);
    expect(filterHsCodes('09').some((h) => h.chapter === '09')).toBe(true);
    expect(filterHsCodes('nonexistent-xyz')).toHaveLength(0);
  });

  it('5, 6, 7. Commercial Invoice, Proforma Invoice, and Packing List Generators persist drafts and export PDFs', async () => {
    const categories: TradeDocumentCategory[] = [
      'Commercial Invoice',
      'Proforma Invoice',
      'Packing List',
    ];

    for (const category of categories) {
      const body = buildTradeDocumentDraftPayload({
        category,
        sellerName: 'Meridian Export Works Pvt Ltd',
        buyerName: 'Rotterdam Logistics BV',
        itemDescription: 'Stainless Steel Flanges 316L',
        hsCode: '73072100',
        quantity: 500,
        unitPrice: 25,
        currency: 'USD',
        tradeTerms: 'FOB',
        route: 'Nhava Sheva -> Rotterdam',
      });
      expect(body.payload.totalAmount).toBe(12500);

      const createRes = await request(app)
        .post('/api/operations/documents')
        .set('Authorization', `Bearer ${exporterToken}`)
        .send(body);
      expect(createRes.status).toBe(201);
      expect(createRes.body.document.category).toBe(category);

      const pdfRes = await request(app)
        .get(`/api/operations/documents/${createRes.body.document.id}/pdf`)
        .set('Authorization', `Bearer ${exporterToken}`);
      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers['content-type']).toContain('application/pdf');
    }
  });

  it('8 & 9. Container Volume & CBM Calculators compute carton CBM, utilization, and container count', () => {
    expect(CONTAINER_SPECS.length).toBeGreaterThanOrEqual(4);
    expect(REFERENCE_DISCLAIMERS.containerSpecs.toLowerCase()).toContain('iso');

    const res = calculateCbmAndContainerLoad({
      lengthCm: 60,
      widthCm: 40,
      heightCm: 40,
      cartons: 250,
      cartonWeightKg: 18,
      containerType: '20ft Standard (20GP)',
    });
    expect(res.unitCbm).toBeCloseTo(0.096, 4);
    expect(res.totalCbm).toBeCloseTo(24, 2);
    expect(res.totalWeightKg).toBe(4500);
    expect(res.containersNeeded).toBe(1);
    expect(res.volumeUtilizationPct).toBeCloseTo((24 / 33.2) * 100, 1);

    const overflowRes = calculateCbmAndContainerLoad({
      lengthCm: 100,
      widthCm: 100,
      heightCm: 100,
      cartons: 40,
      cartonWeightKg: 500,
      containerType: '20ft Standard (20GP)',
    });
    expect(overflowRes.totalCbm).toBe(40);
    expect(overflowRes.containersNeeded).toBe(2);
  });

  it('10. Freight Cost Estimator sums base carriage, BAF fuel surcharge, and origin/destination THC', () => {
    const res = calculateFreightEstimate({
      ratePerUnit: 95,
      units: 12,
      originCharges: 280,
      destCharges: 340,
      fuelPct: 10,
    });
    expect(res.base).toBe(1140);
    expect(res.fuel).toBe(114);
    expect(res.total).toBe(1874);
  });

  it('11. Break-Even Calculator determines contribution margin, unit volume, revenue, and chart points', () => {
    const res = calculateBreakEven({
      fixedCost: 8500,
      variableCost: 14,
      sellPrice: 24,
    });
    expect(res.contrib).toBe(10);
    expect(res.units).toBe(850);
    expect(res.revenueAtBreakEven).toBe(20400);
    expect(res.chartPoints).toHaveLength(5);

    const negativeMargin = calculateBreakEven({
      fixedCost: 5000,
      variableCost: 30,
      sellPrice: 20,
    });
    expect(negativeMargin.contrib).toBe(-10);
    expect(negativeMargin.units).toBe(0);
  });

  it('12. Trade Terms Guide provides ICC Incoterms 2020 rules and disclaimer', () => {
    const codes = INCOTERMS_2020.map((i) => i.code);
    expect(codes).toEqual(expect.arrayContaining(['EXW', 'FCA', 'FOB', 'CIF', 'DAP', 'DDP']));
    expect(REFERENCE_DISCLAIMERS.incoterms).toContain('Incoterms');
    for (const term of INCOTERMS_2020) {
      expect(term.name.length).toBeGreaterThan(2);
      expect(term.sellerResponsibility.length).toBeGreaterThan(10);
      expect(term.buyerResponsibility.length).toBeGreaterThan(10);
      expect(term.riskTransferPoint.length).toBeGreaterThan(10);
    }
  });

  it('13. Country-wise Documentation Checklist covers key corridors with reference disclaimers', () => {
    expect(COUNTRY_CHECKLISTS.length).toBeGreaterThanOrEqual(5);
    expect(REFERENCE_DISCLAIMERS.countryChecklists.toLowerCase()).toContain('reference');
    for (const entry of COUNTRY_CHECKLISTS) {
      expect(entry.country.length).toBeGreaterThan(2);
      expect(entry.mandatoryDocs.length).toBeGreaterThanOrEqual(4);
      expect(entry.officialPortal.length).toBeGreaterThan(5);
      expect(entry.regulatoryNotes.length).toBeGreaterThan(10);
    }
  });
});
