import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import mongoose from 'mongoose';
import { registerMongooseModels } from './mongooseModels.ts';
import type { CategoryRecord, PlanRecord, PlatformSettingsRecord } from '../../src/types/trade.ts';

export const COLLECTION_NAMES = [
  'Users',
  'Companies',
  'CompanyMembers',
  'VerificationRequests',
  'Products',
  'Categories',
  'RFQs',
  'Quotations',
  'Orders',
  'Conversations',
  'Messages',
  'Documents',
  'Shipments',
  'TrackingEvents',
  'LogisticsServices',
  'FreightQuotations',
  'Bookings',
  'CustomsRequests',
  'Payments',
  'Expenses',
  'Subscriptions',
  'Plans',
  'BusinessDirectory',
  'Leads',
  'OutreachActivities',
  'Invitations',
  'Notifications',
  'Disputes',
  'Reviews',
  'AuditLogs',
  'Settings',
] as const;

export type CollectionName = (typeof COLLECTION_NAMES)[number];

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
}

class HybridDatabaseStore {
  private sqlite: DatabaseSync | null = null;
  private mongoModels: Record<string, mongoose.Model<any>> | null = null;
  private mode: 'sqlite' | 'mongodb' = 'sqlite';
  private initialized = false;

  async init(customDbPath?: string) {
    if (this.initialized) return;

    const mongoUri = process.env.MONGODB_URI?.trim();
    if (mongoUri) {
      await mongoose.connect(mongoUri);
      this.mongoModels = registerMongooseModels();
      this.mode = 'mongodb';
    } else {
      const dataDir = path.resolve(process.cwd(), 'data');
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      const dbPath = customDbPath || path.join(dataDir, 'tradebridge.sqlite');
      this.sqlite = new DatabaseSync(dbPath);
      this.sqlite.exec('PRAGMA journal_mode = WAL;');
      this.sqlite.exec(`
        CREATE TABLE IF NOT EXISTS collection_records (
          collection_name TEXT NOT NULL,
          id TEXT NOT NULL,
          company_id TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          doc TEXT NOT NULL,
          PRIMARY KEY (collection_name, id)
        );
        CREATE INDEX IF NOT EXISTS idx_col_company ON collection_records (collection_name, company_id);
        CREATE INDEX IF NOT EXISTS idx_col_created ON collection_records (collection_name, created_at);
      `);
      this.mode = 'sqlite';
    }

    this.initialized = true;
    await this.seedSystemReferenceData();
  }

  getMode() {
    return this.mode;
  }

  newId(prefix = 'tb') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }

  async findAll<T extends BaseEntity>(collection: CollectionName, predicate?: (item: T) => boolean): Promise<T[]> {
    await this.init();
    let items: T[] = [];
    if (this.mode === 'mongodb' && this.mongoModels) {
      const docs = await this.mongoModels[collection].find({}).lean();
      items = docs.map((d: any) => {
        const { _id, __v, ...rest } = d;
        return rest as T;
      });
    } else if (this.sqlite) {
      const stmt = this.sqlite.prepare(
        'SELECT doc FROM collection_records WHERE collection_name = ? ORDER BY created_at DESC'
      );
      const rows = stmt.all(collection) as Array<{ doc: string }>;
      items = rows.map((r) => JSON.parse(r.doc) as T);
    }
    return predicate ? items.filter(predicate) : items;
  }

  async findOne<T extends BaseEntity>(collection: CollectionName, predicate: (item: T) => boolean): Promise<T | null> {
    const all = await this.findAll<T>(collection);
    return all.find(predicate) || null;
  }

  async findById<T extends BaseEntity>(collection: CollectionName, id: string): Promise<T | null> {
    await this.init();
    if (this.mode === 'mongodb' && this.mongoModels) {
      const doc = await this.mongoModels[collection].findOne({ id }).lean();
      if (!doc) return null;
      const { _id, __v, ...rest } = doc as any;
      return rest as T;
    } else if (this.sqlite) {
      const stmt = this.sqlite.prepare(
        'SELECT doc FROM collection_records WHERE collection_name = ? AND id = ?'
      );
      const row = stmt.get(collection, id) as { doc: string } | undefined;
      return row ? (JSON.parse(row.doc) as T) : null;
    }
    return null;
  }

  async insert<T extends Record<string, any>>(
    collection: CollectionName,
    data: T,
    idPrefix = collection.slice(0, 3).toLowerCase()
  ): Promise<T & BaseEntity> {
    await this.init();
    const now = new Date().toISOString();
    const record = {
      ...data,
      id: data.id || this.newId(idPrefix),
      createdAt: data.createdAt || now,
      updatedAt: data.updatedAt || now,
    } as T & BaseEntity;

    if (this.mode === 'mongodb' && this.mongoModels) {
      await this.mongoModels[collection].create(record);
    } else if (this.sqlite) {
      const companyId = (record as any).companyId || (record as any).buyerCompanyId || null;
      const stmt = this.sqlite.prepare(`
        INSERT INTO collection_records (collection_name, id, company_id, created_at, updated_at, doc)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      stmt.run(collection, record.id, companyId, record.createdAt, record.updatedAt, JSON.stringify(record));
    }
    return record;
  }

  async updateById<T extends BaseEntity>(
    collection: CollectionName,
    id: string,
    patch: Partial<T>
  ): Promise<T | null> {
    await this.init();
    const existing = await this.findById<T>(collection, id);
    if (!existing) return null;
    const updated: T = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    if (this.mode === 'mongodb' && this.mongoModels) {
      await this.mongoModels[collection].updateOne({ id }, { $set: updated });
    } else if (this.sqlite) {
      const companyId = (updated as any).companyId || (updated as any).buyerCompanyId || null;
      const stmt = this.sqlite.prepare(`
        UPDATE collection_records
        SET company_id = ?, updated_at = ?, doc = ?
        WHERE collection_name = ? AND id = ?
      `);
      stmt.run(companyId, updated.updatedAt, JSON.stringify(updated), collection, id);
    }
    return updated;
  }

  async deleteById(collection: CollectionName, id: string): Promise<boolean> {
    await this.init();
    if (this.mode === 'mongodb' && this.mongoModels) {
      const res = await this.mongoModels[collection].deleteOne({ id });
      return res.deletedCount > 0;
    } else if (this.sqlite) {
      const stmt = this.sqlite.prepare(
        'DELETE FROM collection_records WHERE collection_name = ? AND id = ?'
      );
      const res = stmt.run(collection, id);
      return Number(res.changes) > 0;
    }
    return false;
  }

  async count(collection: CollectionName): Promise<number> {
    await this.init();
    if (this.mode === 'mongodb' && this.mongoModels) {
      return this.mongoModels[collection].countDocuments();
    } else if (this.sqlite) {
      const stmt = this.sqlite.prepare(
        'SELECT COUNT(*) as cnt FROM collection_records WHERE collection_name = ?'
      );
      const row = stmt.get(collection) as { cnt: number };
      return row.cnt;
    }
    return 0;
  }

  /**
   * Seeds ONLY system reference taxonomy (Categories, Subscription Plans, Platform Settings).
   * Never seeds fake companies, fake products, fake shipments, or fake financial transactions.
   */
  private async seedSystemReferenceData() {
    const catCount = await this.count('Categories');
    if (catCount === 0) {
      const standardCategories: Array<Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'>> = [
        { name: 'Industrial Machinery & Equipment', slug: 'industrial-machinery', subcategories: ['CNC & Metalwork', 'Packaging Lines', 'Pumps & Valves', 'Compressors'], hsPrefix: '84', active: true },
        { name: 'Textiles, Apparel & Fabrics', slug: 'textiles-apparel', subcategories: ['Cotton Yarn', 'Technical Fabrics', 'Finished Garments', 'Home Textiles'], hsPrefix: '52-63', active: true },
        { name: 'Agriculture & Food Commodities', slug: 'agriculture-food', subcategories: ['Spices & Herbs', 'Grains & Pulses', 'Processed Foods', 'Coffee & Tea'], hsPrefix: '09-21', active: true },
        { name: 'Chemicals & Specialty Materials', slug: 'chemicals-materials', subcategories: ['Industrial Solvents', 'Polymers & Resins', 'Agrochemicals', 'Dyes & Pigments'], hsPrefix: '28-39', active: true },
        { name: 'Electronics & Electrical Gear', slug: 'electronics-electrical', subcategories: ['Switchgear', 'Transformers', 'PCB Assemblies', 'Industrial Sensors'], hsPrefix: '85', active: true },
        { name: 'Metals, Alloys & Minerals', slug: 'metals-minerals', subcategories: ['Stainless Steel', 'Aluminum Extrusions', 'Copper Wire', 'Industrial Minerals'], hsPrefix: '72-76', active: true },
        { name: 'Automotive & Mobility Parts', slug: 'automotive-parts', subcategories: ['Brake Systems', 'Forged Components', 'EV Batteries', 'Filters & Bearings'], hsPrefix: '87', active: true },
        { name: 'Packaging & Paper Products', slug: 'packaging-paper', subcategories: ['Corrugated Cartons', 'Flexible Pouches', 'Kraft Paper', 'Pallets'], hsPrefix: '48', active: true },
        { name: 'Medical & Pharmaceutical Supplies', slug: 'medical-pharma', subcategories: ['Surgical Instruments', 'Diagnostic Kits', 'API Intermediates', 'PPE'], hsPrefix: '30, 90', active: true },
        { name: 'Renewable Energy & Solar', slug: 'renewable-energy', subcategories: ['PV Modules', 'Inverters', 'Wind Components', 'Energy Storage'], hsPrefix: '8501-8541', active: true },
      ];
      for (const c of standardCategories) {
        await this.insert('Categories', c, 'cat');
      }
    }

    const planCount = await this.count('Plans');
    if (planCount === 0) {
      const plans: Array<Omit<PlanRecord, 'createdAt' | 'updatedAt'>> = [
        {
          id: 'plan_free',
          code: 'FREE',
          name: 'Free Launch',
          targetAudience: 'New importers and exporters exploring global markets',
          monthlyPrice: 0,
          currency: 'INR',
          productLimit: 25,
          rfqLimit: 10,
          teamMemberLimit: 2,
          featuredListings: 0,
          aiAssistantAccess: true,
          advancedTools: true,
          benefits: ['Free business registration', 'Up to 25 product listings', 'Standard RFQ & Messaging', 'Free trade calculators'],
          active: true,
        },
        {
          id: 'plan_starter',
          code: 'STARTER',
          name: 'Starter',
          targetAudience: 'Growing export desks and regional suppliers',
          monthlyPrice: 499,
          currency: 'INR',
          productLimit: 100,
          rfqLimit: 50,
          teamMemberLimit: 5,
          featuredListings: 2,
          aiAssistantAccess: true,
          advancedTools: true,
          benefits: ['Up to 100 product listings', '2 featured marketplace slots', '5 team seats with RBAC', 'PDF trade documentation suite'],
          active: true,
        },
        {
          id: 'plan_professional',
          code: 'PROFESSIONAL',
          name: 'Professional',
          targetAudience: 'Active manufacturers and multi-lane traders',
          monthlyPrice: 1499,
          currency: 'INR',
          productLimit: 500,
          rfqLimit: 250,
          teamMemberLimit: 15,
          featuredListings: 10,
          aiAssistantAccess: true,
          advancedTools: true,
          benefits: ['Up to 500 product listings', '10 featured marketplace slots', '15 team seats', 'AI Trade Assistant document analysis'],
          active: true,
        },
        {
          id: 'plan_business',
          code: 'BUSINESS',
          name: 'Business',
          targetAudience: 'High-volume trading houses and logistics teams',
          monthlyPrice: 3999,
          currency: 'INR',
          productLimit: 2500,
          rfqLimit: 1000,
          teamMemberLimit: 50,
          featuredListings: 30,
          aiAssistantAccess: true,
          advancedTools: true,
          benefits: ['Up to 2,500 product listings', '30 featured slots', '50 team seats', 'Priority verification & customs workflows'],
          active: true,
        },
        {
          id: 'plan_enterprise',
          code: 'ENTERPRISE',
          name: 'Enterprise',
          targetAudience: 'Global conglomerates and sovereign trade corridors',
          monthlyPrice: 0,
          currency: 'INR',
          productLimit: 99999,
          rfqLimit: 99999,
          teamMemberLimit: 500,
          featuredListings: 100,
          aiAssistantAccess: true,
          advancedTools: true,
          benefits: ['Custom pricing & SLA', 'Unlimited listings & RFQs', 'Dedicated API integrations', 'Custom ERP/carrier connectors'],
          active: true,
        },
      ];
      for (const p of plans) {
        await this.insert('Plans', p, 'plan');
      }
    }

    const settingsCount = await this.count('Settings');
    if (settingsCount === 0) {
      const defaultSettings: Omit<PlatformSettingsRecord, 'createdAt' | 'updatedAt'> = {
        id: 'platform_settings',
        defaultCurrency: 'USD',
        commissionEnabled: false,
        commissionRatePercent: 0,
        freeLaunchListings: true,
        supportedLanguages: ['en', 'hi', 'gu', 'es', 'de'],
        aiModel: 'gemini-4-hydrogen',
        aiEnabled: true,
        smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
        s3Configured: Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY),
        paymentProviderConfigured: Boolean(process.env.PAYMENT_PROVIDER_KEY),
        carrierApiConfigured: Boolean(process.env.CARRIER_API_KEY),
        cmsHeroHeadline: 'Connect Global Buyers, Verified Manufacturers, Freight & Customs in One Trade Operating System.',
        cmsHeroSubheadline: 'Manage RFQs, verified supplier discovery, real-time negotiations, trade PDFs, container bookings, and customs clearance without fragmented spreadsheets.',
      };
      await this.insert('Settings', defaultSettings, 'set');
    }
  }
}

export const db = new HybridDatabaseStore();
