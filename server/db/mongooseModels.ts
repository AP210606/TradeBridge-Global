import mongoose, { Schema } from 'mongoose';

const baseOpts = { timestamps: true };

export const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    passwordHash: { type: String, required: true },
    fullName: { type: String, required: true },
    phone: String,
    role: { type: String, required: true, index: true },
    companyId: { type: String, index: true },
    teamRole: String,
    permissions: [String],
    emailVerified: { type: Boolean, default: false },
    verificationToken: String,
    resetToken: String,
    resetTokenExpiry: String,
    language: { type: String, default: 'en' },
    active: { type: Boolean, default: true },
    lastLoginAt: String,
  },
  baseOpts
);

export const CompanySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, index: true },
    logoUrl: String,
    businessTypes: [String],
    registrationCountry: { type: String, required: true, index: true },
    city: String,
    registeredAddress: { type: String, required: true },
    contactPerson: { type: String, required: true },
    businessEmail: { type: String, required: true },
    phoneNumber: { type: String, required: true },
    website: String,
    taxId: String,
    gstin: String,
    iecNumber: String,
    documents: [Schema.Types.Mixed],
    productCategories: [String],
    countriesServed: [String],
    description: String,
    verificationStatus: { type: String, default: 'Unverified', index: true },
    verificationNotes: String,
    planId: { type: String, default: 'plan_free' },
    ownerUserId: { type: String, required: true, index: true },
  },
  baseOpts
);

export const ProductSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    companyId: { type: String, required: true, index: true },
    companyName: String,
    companyVerified: { type: Boolean, default: false, index: true },
    supplierType: String,
    title: { type: String, required: true, index: true },
    description: String,
    images: [String],
    specifications: Schema.Types.Mixed,
    category: { type: String, required: true, index: true },
    subcategory: String,
    hsCode: { type: String, index: true },
    moq: { type: Number, required: true },
    moqUnit: String,
    pricePerUnit: { type: Number, required: true },
    currency: { type: String, default: 'USD' },
    manufacturingCapacity: String,
    countryOfOrigin: { type: String, index: true },
    packagingInfo: String,
    leadTimeDays: Number,
    sampleAvailable: Boolean,
    certifications: [String],
    preferredTradeTerms: [String],
    deliveryCountries: [String],
    published: { type: Boolean, default: true, index: true },
    featured: { type: Boolean, default: false },
    savedByUsers: [String],
  },
  baseOpts
);

const genericCollectionNames = [
  'CompanyMembers',
  'VerificationRequests',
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

const GenericRecordSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
  },
  { strict: false, timestamps: true }
);

export function registerMongooseModels() {
  const models: Record<string, mongoose.Model<any>> = {};
  models.Users = mongoose.models.Users || mongoose.model('Users', UserSchema);
  models.Companies = mongoose.models.Companies || mongoose.model('Companies', CompanySchema);
  models.Products = mongoose.models.Products || mongoose.model('Products', ProductSchema);
  for (const name of genericCollectionNames) {
    models[name] = mongoose.models[name] || mongoose.model(name, GenericRecordSchema);
  }
  return models;
}
