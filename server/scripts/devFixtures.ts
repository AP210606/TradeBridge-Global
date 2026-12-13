/**
 * Development-Only Test Fixtures
 * Explicitly NOT loaded during application startup so production and empty states remain 100% authentic.
 * Developers can run `npx tsx server/scripts/devFixtures.ts` locally to populate sample test records.
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { db } from '../db/store.ts';
import type { CompanyRecord, ProductRecord, RFQRecord, UserRecord } from '../../src/types/trade.ts';

async function seedDevFixtures() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development fixtures cannot be executed in production.');
  }
  await db.init();

  const existing = await db.findOne<UserRecord>('Users', (u) => u.email === 'exporter.fixture@tradebridge.local');
  if (existing) {
    console.log('Dev fixtures already present.');
    return;
  }

  const hash = await bcrypt.hash('TestPass123!', 10);
  const expUserId = db.newId('usr');
  const expCompany = await db.insert<Omit<CompanyRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Companies',
    {
      name: 'Precision Forgings Gujarat Pvt Ltd (Dev Fixture)',
      businessTypes: ['manufacturer', 'exporter'],
      registrationCountry: 'India',
      city: 'Rajkot',
      registeredAddress: 'Plot 42, GIDC Industrial Estate, Rajkot',
      contactPerson: 'Aarav Patel',
      businessEmail: 'exporter.fixture@tradebridge.local',
      phoneNumber: '+91-281-5550101',
      documents: [],
      productCategories: ['Automotive & Mobility Parts', 'Metals, Alloys & Minerals'],
      countriesServed: ['Germany', 'United States', 'UAE'],
      verificationStatus: 'Verified',
      planId: 'plan_free',
      ownerUserId: expUserId,
    },
    'cmp'
  );

  await db.insert<Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Users',
    {
      id: expUserId,
      email: 'exporter.fixture@tradebridge.local',
      passwordHash: hash,
      fullName: 'Aarav Patel',
      role: 'exporter',
      companyId: expCompany.id,
      teamRole: 'owner',
      permissions: ['*'],
      emailVerified: true,
      language: 'en',
      active: true,
    } as any,
    'usr'
  );

  await db.insert<Omit<ProductRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'Products',
    {
      companyId: expCompany.id,
      companyName: expCompany.name,
      companyVerified: true,
      supplierType: 'manufacturer',
      title: 'CNC Machined Stainless Steel Flanges (ANSI B16.5)',
      description: 'Precision forged and CNC turned 316L stainless steel industrial flanges for oil, gas, and chemical piping.',
      images: [],
      specifications: { Material: 'SS 316L', Standard: 'ANSI B16.5 / DIN', Pressure: 'Class 150-600' },
      category: 'Metals, Alloys & Minerals',
      subcategory: 'Stainless Steel',
      hsCode: '73072100',
      moq: 250,
      moqUnit: 'Pieces',
      pricePerUnit: 18.5,
      currency: 'USD',
      manufacturingCapacity: '25,000 pcs/month',
      countryOfOrigin: 'India',
      packagingInfo: 'ISPM-15 fumigated seaworthy wooden pallets',
      leadTimeDays: 18,
      sampleAvailable: true,
      certifications: ['ISO 9001:2015', 'PED 2014/68/EU'],
      preferredTradeTerms: ['FOB', 'CIF'],
      deliveryCountries: ['Worldwide'],
      published: true,
      featured: true,
      savedByUsers: [],
    },
    'prd'
  );

  await db.insert<Omit<RFQRecord, 'id' | 'createdAt' | 'updatedAt'>>(
    'RFQs',
    {
      buyerCompanyId: expCompany.id,
      buyerCompanyName: expCompany.name,
      buyerUserId: expUserId,
      productName: 'Cold Rolled SS 316L Round Bars',
      category: 'Metals, Alloys & Minerals',
      specifications: 'Diameter 40mm-80mm, EN 10204 3.1 mill test certificate required',
      requiredQuantity: 15,
      unit: 'Metric Tons',
      budget: 54000,
      currency: 'USD',
      destinationCountry: 'India',
      deliveryDeadline: new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10),
      preferredTradeTerms: 'CIF Nhava Sheva',
      supportingDocs: [],
      status: 'Open',
      shortlistedQuotationIds: [],
    },
    'rfq'
  );

  console.log('Dev fixtures loaded successfully.');
}

seedDevFixtures()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
