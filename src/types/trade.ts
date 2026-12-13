export type BusinessRole =
  | 'importer'
  | 'exporter'
  | 'manufacturer'
  | 'supplier'
  | 'logistics_company'
  | 'customs_broker'
  | 'inspection_agency'
  | 'super_admin';

export type TeamRole = 'owner' | 'manager' | 'operator' | 'viewer';

export type VerificationStatus =
  | 'Unverified'
  | 'Pending'
  | 'Verified'
  | 'Rejected'
  | 'Suspended';

export type OrderStatus =
  | 'RFQ Created'
  | 'Quotation Received'
  | 'Negotiation'
  | 'Quotation Accepted'
  | 'Order Confirmed'
  | 'Documentation'
  | 'Logistics Booked'
  | 'Customs Clearance'
  | 'In Transit'
  | 'Delivered'
  | 'Completed'
  | 'Cancelled'
  | 'Rejected'
  | 'Disputed'
  | 'Delayed';

export type LeadStatus =
  | 'Discovered'
  | 'Contacted'
  | 'Replied'
  | 'Interested'
  | 'Invited'
  | 'Registered'
  | 'Verified'
  | 'Not Interested'
  | 'No Response'
  | 'Do Not Contact';

export type DirectoryStatus =
  | 'Unclaimed Business'
  | 'Claimed Business'
  | 'Verification Pending'
  | 'Verified Business';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phone?: string;
  role: BusinessRole;
  companyId?: string;
  teamRole?: TeamRole;
  permissions: string[];
  emailVerified: boolean;
  verificationToken?: string;
  resetToken?: string;
  resetTokenExpiry?: string;
  language: string;
  active: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyRecord {
  id: string;
  name: string;
  logoUrl?: string;
  businessTypes: BusinessRole[];
  registrationCountry: string;
  city?: string;
  registeredAddress: string;
  contactPerson: string;
  businessEmail: string;
  phoneNumber: string;
  website?: string;
  taxId?: string;
  gstin?: string;
  iecNumber?: string;
  documents: Array<{
    id: string;
    name: string;
    type: string;
    filePath: string;
    uploadedAt: string;
  }>;
  productCategories: string[];
  countriesServed: string[];
  description?: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string;
  planId: string;
  ownerUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyMemberRecord {
  id: string;
  companyId: string;
  userId: string;
  email: string;
  fullName: string;
  teamRole: TeamRole;
  permissions: string[];
  status: 'Active' | 'Invited' | 'Suspended';
  createdAt: string;
  updatedAt: string;
}

export interface VerificationRequestRecord {
  id: string;
  companyId: string;
  companyName: string;
  submittedByUserId: string;
  documents: Array<{ name: string; type: string; filePath: string }>;
  taxId?: string;
  gstin?: string;
  iecNumber?: string;
  status: VerificationStatus;
  reviewedByUserId?: string;
  reviewNotes?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  subcategories: string[];
  hsPrefix?: string;
  description?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductRecord {
  id: string;
  companyId: string;
  companyName: string;
  companyVerified: boolean;
  supplierType: BusinessRole;
  title: string;
  description: string;
  images: string[];
  specifications: Record<string, string>;
  category: string;
  subcategory?: string;
  hsCode: string;
  moq: number;
  moqUnit: string;
  pricePerUnit: number;
  currency: string;
  manufacturingCapacity?: string;
  countryOfOrigin: string;
  packagingInfo?: string;
  leadTimeDays: number;
  sampleAvailable: boolean;
  certifications: string[];
  preferredTradeTerms: string[];
  deliveryCountries: string[];
  published: boolean;
  featured: boolean;
  savedByUsers: string[];
  createdAt: string;
  updatedAt: string;
}

export interface RFQRecord {
  id: string;
  buyerCompanyId: string;
  buyerCompanyName: string;
  buyerUserId: string;
  productName: string;
  category: string;
  specifications: string;
  requiredQuantity: number;
  unit: string;
  budget: number;
  currency: string;
  destinationCountry: string;
  deliveryDeadline: string;
  packagingRequirements?: string;
  preferredTradeTerms: string;
  supportingDocs: Array<{ name: string; filePath: string }>;
  status: 'Open' | 'Shortlisted' | 'Accepted' | 'Closed' | 'Cancelled';
  shortlistedQuotationIds: string[];
  acceptedQuotationId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuotationRecord {
  id: string;
  rfqId: string;
  sellerCompanyId: string;
  sellerCompanyName: string;
  sellerUserId: string;
  unitPrice: number;
  totalPrice: number;
  currency: string;
  moq: number;
  leadTimeDays: number;
  tradeTerms: string;
  validityDate: string;
  notes: string;
  attachments: Array<{ name: string; filePath: string }>;
  revisionNumber: number;
  status: 'Submitted' | 'Negotiating' | 'Shortlisted' | 'Accepted' | 'Rejected' | 'Withdrawn';
  createdAt: string;
  updatedAt: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  rfqId?: string;
  quotationId?: string;
  buyerCompanyId: string;
  buyerCompanyName: string;
  sellerCompanyId: string;
  sellerCompanyName: string;
  items: Array<{
    productId?: string;
    title: string;
    hsCode?: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    total: number;
  }>;
  totalAmount: number;
  currency: string;
  paymentTerms: string;
  tradeTerms: string;
  originCountry: string;
  destinationCountry: string;
  status: OrderStatus;
  shipmentId?: string;
  notes?: string;
  history: Array<{
    status: OrderStatus;
    note: string;
    actorUserId: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationRecord {
  id: string;
  participantCompanyIds: string[];
  participantUserIds: string[];
  subject: string;
  contextType?: 'general' | 'product' | 'rfq' | 'order' | 'logistics' | 'customs';
  contextId?: string;
  blockedByCompanyIds: string[];
  lastMessageAt: string;
  lastMessagePreview?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderCompanyId: string;
  senderName: string;
  body: string;
  attachment?: { name: string; filePath: string; mimeType: string };
  quotationId?: string;
  readByUserIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type DocumentCategory =
  | 'Commercial Invoice'
  | 'Proforma Invoice'
  | 'Packing List'
  | 'Purchase Order'
  | 'Sales Contract Draft'
  | 'Quotation'
  | 'Shipping Instructions Draft'
  | 'Delivery Note'
  | 'Expense Report'
  | 'Trade Transaction Summary'
  | 'Bill of Lading'
  | 'Air Waybill'
  | 'Certificate of Origin'
  | 'Inspection Certificate'
  | 'Insurance Certificate'
  | 'Customs Declaration';

export interface DocumentRecord {
  id: string;
  companyId: string;
  orderId?: string;
  shipmentId?: string;
  category: DocumentCategory;
  issuanceType: 'user_draft' | 'externally_issued';
  documentNumber: string;
  title: string;
  issuerName?: string;
  issuedDate?: string;
  payload: Record<string, unknown>;
  filePath?: string;
  sharedWithCompanyIds: string[];
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface LogisticsServiceRecord {
  id: string;
  companyId: string;
  companyName: string;
  companyVerified: boolean;
  serviceType:
    | 'Sea freight'
    | 'Air freight'
    | 'Road transportation'
    | 'Rail transportation'
    | 'Freight forwarding'
    | 'Warehousing'
    | 'Container transportation'
    | 'Door-to-door delivery';
  title: string;
  originRegions: string[];
  destinationRegions: string[];
  transitTimeRange: string;
  baseRateUsd: number;
  rateUnit: string;
  containerTypes: string[];
  description: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookingRecord {
  id: string;
  requesterCompanyId: string;
  requesterCompanyName: string;
  logisticsCompanyId?: string;
  logisticsCompanyName?: string;
  orderId?: string;
  origin: string;
  destination: string;
  cargoWeightKg: number;
  dimensionsCm: string;
  cargoType: string;
  containerType: string;
  shipmentDate: string;
  deliveryRequirements: string;
  serviceType: string;
  status: 'Requested' | 'Quoted' | 'Confirmed' | 'In Progress' | 'Completed' | 'Cancelled';
  acceptedQuoteId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FreightQuotationRecord {
  id: string;
  bookingId: string;
  logisticsCompanyId: string;
  logisticsCompanyName: string;
  price: number;
  currency: string;
  estimatedTransitDays: number;
  serviceConditions: string;
  validUntil: string;
  status: 'Submitted' | 'Accepted' | 'Rejected';
  createdAt: string;
  updatedAt: string;
}

export interface ShipmentRecord {
  id: string;
  referenceNumber: string;
  bookingId?: string;
  orderId?: string;
  shipperCompanyId: string;
  consigneeCompanyId?: string;
  logisticsCompanyId?: string;
  containerNumber?: string;
  billOfLadingNumber?: string;
  carrierName: string;
  origin: string;
  destination: string;
  estimatedDeparture?: string;
  estimatedArrival?: string;
  currentStatus:
    | 'Booking Confirmed'
    | 'Gate In'
    | 'Loaded on Vessel'
    | 'In Transit'
    | 'Customs Hold'
    | 'Customs Cleared'
    | 'Out for Delivery'
    | 'Delivered'
    | 'Delayed';
  trackingSource: string;
  lastSyncedAt: string;
  delayReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrackingEventRecord {
  id: string;
  shipmentId: string;
  location: string;
  status: string;
  description: string;
  source: string;
  recordedByUserId: string;
  eventTime: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomsRequestRecord {
  id: string;
  clientCompanyId: string;
  clientCompanyName: string;
  brokerCompanyId?: string;
  brokerCompanyName?: string;
  orderId?: string;
  shipmentId?: string;
  country: string;
  portOfEntry: string;
  hsCodes: string[];
  declaredValue: number;
  currency: string;
  checklist: Array<{ name: string; required: boolean; uploaded: boolean; documentId?: string }>;
  quotedFee?: number;
  quoteCurrency?: string;
  status:
    | 'Requested'
    | 'Quoted'
    | 'Documents Pending'
    | 'Under Review'
    | 'Filed with Customs'
    | 'Cleared'
    | 'On Hold';
  missingDocNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId?: string;
  payerCompanyId: string;
  payeeCompanyId: string;
  paymentType: 'Advance' | 'Partial' | 'Final' | 'Freight' | 'Customs' | 'Subscription';
  amount: number;
  currency: string;
  exchangeRateToUsd: number;
  amountUsd: number;
  dueDate?: string;
  paidDate?: string;
  method: 'Wire Transfer (Manual Record)' | 'Letter of Credit (Manual Record)' | 'Sandbox Gateway';
  referenceCode?: string;
  status: 'Pending' | 'Partially Paid' | 'Paid' | 'Overdue' | 'Cancelled';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseRecord {
  id: string;
  companyId: string;
  orderId?: string;
  category:
    | 'Freight'
    | 'Insurance'
    | 'Packaging'
    | 'Customs Duty'
    | 'Brokerage'
    | 'Bank Charges'
    | 'Inspection'
    | 'Other';
  amount: number;
  currency: string;
  description: string;
  incurredDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlanRecord {
  id: string;
  code: string;
  name: string;
  targetAudience: string;
  monthlyPrice: number;
  currency: string;
  productLimit: number;
  rfqLimit: number;
  teamMemberLimit: number;
  featuredListings: number;
  aiAssistantAccess: boolean;
  advancedTools: boolean;
  benefits: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionRecord {
  id: string;
  companyId: string;
  planId: string;
  planName: string;
  status: 'Active' | 'Cancelled' | 'Expired' | 'Trial';
  promoCode?: string;
  startDate: string;
  renewalDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessDirectoryRecord {
  id: string;
  companyName: string;
  country: string;
  city?: string;
  businessType: string;
  productCategory: string;
  website?: string;
  publicEmail?: string;
  publicPhone?: string;
  sourceUrl?: string;
  lastVerifiedDate?: string;
  status: DirectoryStatus;
  claimedByCompanyId?: string;
  claimVerificationNotes?: string;
  removalRequested?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeadRecord {
  id: string;
  companyName: string;
  country: string;
  city?: string;
  businessType: string;
  productCategory: string;
  website?: string;
  publicEmail?: string;
  publicPhone?: string;
  socialProfile?: string;
  sourceUrl?: string;
  assignedUserId?: string;
  notes?: string;
  lastContactedDate?: string;
  followUpDate?: string;
  status: LeadStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OutreachActivityRecord {
  id: string;
  leadId: string;
  actorUserId: string;
  channel: 'Email' | 'WhatsApp' | 'Phone' | 'Note' | 'Invitation';
  summary: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvitationRecord {
  id: string;
  leadId?: string;
  email: string;
  companyName: string;
  token: string;
  invitedByUserId: string;
  status: 'Pending' | 'Accepted' | 'Expired';
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  companyId?: string;
  type:
    | 'message'
    | 'enquiry'
    | 'quotation'
    | 'order'
    | 'shipment'
    | 'payment'
    | 'verification'
    | 'document'
    | 'outreach'
    | 'system';
  title: string;
  body: string;
  linkView?: string;
  read: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DisputeRecord {
  id: string;
  reporterUserId: string;
  reporterCompanyId?: string;
  targetType: 'product' | 'company' | 'order' | 'user';
  targetId: string;
  reason: string;
  details: string;
  status: 'Open' | 'Under Review' | 'Resolved' | 'Dismissed';
  resolutionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewRecord {
  id: string;
  reviewerCompanyId: string;
  reviewerCompanyName: string;
  targetCompanyId: string;
  orderId?: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUserId?: string;
  actorEmail?: string;
  companyId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformSettingsRecord {
  id: string;
  defaultCurrency: string;
  commissionEnabled: boolean;
  commissionRatePercent: number;
  freeLaunchListings: boolean;
  supportedLanguages: string[];
  aiModel: string;
  aiEnabled: boolean;
  smtpConfigured: boolean;
  s3Configured: boolean;
  paymentProviderConfigured: boolean;
  carrierApiConfigured: boolean;
  cmsHeroHeadline: string;
  cmsHeroSubheadline: string;
  updatedAt: string;
  createdAt: string;
}
