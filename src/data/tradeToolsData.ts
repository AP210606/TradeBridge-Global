export interface HSCodeEntry {
  code: string;
  chapter: string;
  description: string;
  typicalUnit: string;
  notes: string;
}

export const HS_CODE_DIRECTORY: HSCodeEntry[] = [
  { code: '7307.21', chapter: '73', description: 'Flanges of stainless steel', typicalUnit: 'kg / pcs', notes: 'Confirm the full national tariff code and product specification with customs.' },
  { code: '8479.89', chapter: '84', description: 'Machines and mechanical appliances having individual functions, not specified or included elsewhere; other', typicalUnit: 'units', notes: 'Broad residual heading; classification depends on the machine function and national tariff schedule.' },
  { code: '5208.31', chapter: '52', description: 'Woven fabrics of cotton, dyed, plain weave, weighing not more than 100 g/m²', typicalUnit: 'sq. meters', notes: 'Confirm fabric composition, weave and weight before using this subheading.' },
  { code: '0904.11', chapter: '09', description: 'Pepper of the genus Piper, neither crushed nor ground', typicalUnit: 'kg / MT', notes: 'Food-safety, phytosanitary and inspection requirements depend on destination and product.' },
  { code: '8541.43', chapter: '85', description: 'Photovoltaic cells assembled in modules or made up into panels', typicalUnit: 'units / Wp', notes: 'Check the destination tariff schedule, trade remedies and applicable product rules.' },
  { code: '3901.10', chapter: '39', description: 'Polyethylene having a specific gravity of less than 0.94', typicalUnit: 'MT / kg', notes: 'Confirm polymer composition and form; provide the safety data required for the transport mode.' },
  { code: '8708.30', chapter: '87', description: 'Brakes and servo-brakes; parts thereof, for motor vehicles', typicalUnit: 'pcs / sets', notes: 'Confirm vehicle application, product composition and applicable destination requirements.' },
  { code: '3004.90', chapter: '30', description: 'Medicaments for therapeutic or prophylactic uses, in measured doses or retail packings; other', typicalUnit: 'kg / packs', notes: 'Medicinal-product import authorization and other controls depend on the destination and product.' },
  { code: '4819.10', chapter: '48', description: 'Cartons, boxes and cases, of corrugated paper or paperboard', typicalUnit: 'pcs / kg', notes: 'Check packaging material and destination requirements; wood packaging is subject to separate rules.' },
  { code: '8504.40', chapter: '85', description: 'Static converters', typicalUnit: 'units', notes: 'Confirm converter type, technical specifications and destination product-compliance requirements.' },
];

export interface IncotermGuideItem {
  code: string;
  name: string;
  transportMode: string;
  sellerResponsibility: string;
  buyerResponsibility: string;
  riskTransferPoint: string;
}

export const INCOTERMS_2020: IncotermGuideItem[] = [
  {
    code: 'EXW',
    name: 'Ex Works',
    transportMode: 'Any mode of transport',
    sellerResponsibility: 'Makes the goods available at the agreed place; seller has no obligation to load or clear for export.',
    buyerResponsibility: 'Arranges loading, export and import formalities, carriage and (if desired) insurance.',
    riskTransferPoint: 'When the goods are placed at the buyer’s disposal at the agreed place.',
  },
  {
    code: 'FCA',
    name: 'Free Carrier',
    transportMode: 'Any mode of transport',
    sellerResponsibility: 'Clears the goods for export and delivers them to the buyer-nominated carrier at the agreed place.',
    buyerResponsibility: 'Arranges main carriage, import clearance and (if desired) insurance.',
    riskTransferPoint: 'When delivery to the buyer-nominated carrier is completed at the agreed place.',
  },
  {
    code: 'FOB',
    name: 'Free On Board',
    transportMode: 'Sea & inland waterway only',
    sellerResponsibility: 'Clears the goods for export and loads them on board the vessel at the port of shipment.',
    buyerResponsibility: 'Arranges main carriage, import clearance and (if desired) insurance.',
    riskTransferPoint: 'When the goods are on board the vessel at the port of shipment.',
  },
  {
    code: 'CIF',
    name: 'Cost, Insurance and Freight',
    transportMode: 'Sea & inland waterway only',
    sellerResponsibility: 'Clears the goods for export, pays freight to the named destination port and obtains the minimum insurance cover required by the rule.',
    buyerResponsibility: 'Handles import clearance and duties; bears risk after shipment on board and may arrange additional insurance.',
    riskTransferPoint: 'When the goods are on board the vessel at the port of shipment.',
  },
  {
    code: 'DAP',
    name: 'Delivered at Place',
    transportMode: 'Any mode of transport',
    sellerResponsibility: 'Arranges carriage and export formalities to the named destination, with goods ready for unloading.',
    buyerResponsibility: 'Unloads the goods and handles import clearance and duties.',
    riskTransferPoint: 'When the goods arrive at the named destination ready for unloading.',
  },
  {
    code: 'DDP',
    name: 'Delivered Duty Paid',
    transportMode: 'Any mode of transport',
    sellerResponsibility: 'Arranges delivery and export/import clearance, including applicable import duties and taxes.',
    buyerResponsibility: 'Unloads the goods at the named destination.',
    riskTransferPoint: 'When the goods are placed at the buyer’s disposal at the named destination, ready for unloading.',
  },
];

export interface CountryDocChecklist {
  country: string;
  region: string;
  commonDocs: string[];
  regulatoryNotes: string;
  officialPortal: string;
  sourceUrl: string;
}

export const COUNTRY_CHECKLISTS: CountryDocChecklist[] = [
  {
    country: 'United States',
    region: 'North America',
    commonDocs: ['Commercial Invoice', 'Packing List', 'Bill of Lading / Air Waybill', 'ISF for applicable ocean shipments', 'Customs entry filed by importer or broker'],
    regulatoryNotes: 'This is a general checklist, not a universal mandatory-document list. ISF and agency requirements depend on shipment, commodity and entry type; verify current CBP instructions.',
    officialPortal: 'U.S. Customs and Border Protection',
    sourceUrl: 'https://www.cbp.gov/trade',
  },
  {
    country: 'Germany / European Union',
    region: 'Europe',
    commonDocs: ['Commercial Invoice', 'Packing List', 'Transport Document (BL/AWB/CMR)', 'Customs declaration and EORI details', 'Origin and product conformity documents where applicable'],
    regulatoryNotes: 'Requirements depend on goods, origin, procedure and any preference claimed. Verify EORI, tariff measures and product rules through EU customs and Access2Markets.',
    officialPortal: 'European Commission Access2Markets',
    sourceUrl: 'https://trade.ec.europa.eu/access-to-markets/en/home',
  },
  {
    country: 'India',
    region: 'South Asia',
    commonDocs: ['Commercial Invoice', 'Packing List', 'Bill of Lading / Air Waybill', 'Importer Exporter Code where required', 'Bill of Entry / Shipping Bill as applicable'],
    regulatoryNotes: 'This is an indicative checklist. Required registrations, declarations and product certifications vary by commodity and transaction; verify current ICEGATE and Indian customs requirements.',
    officialPortal: 'Indian Customs ICEGATE',
    sourceUrl: 'https://www.icegate.gov.in/',
  },
  {
    country: 'United Arab Emirates',
    region: 'Middle East',
    commonDocs: ['Commercial Invoice', 'Packing List', 'Certificate of Origin where required', 'Bill of Lading / Air Waybill', 'Customs declaration and delivery documents as applicable'],
    regulatoryNotes: 'Document, attestation and permit requirements vary by emirate, customs procedure and commodity; confirm them with the relevant customs authority.',
    officialPortal: 'Dubai Customs',
    sourceUrl: 'https://www.dubaicustoms.gov.ae/en/',
  },
  {
    country: 'United Kingdom',
    region: 'Europe',
    commonDocs: ['Commercial Invoice', 'Packing List', 'Transport Document', 'Customs declaration', 'Product licences or conformity documents where applicable'],
    regulatoryNotes: 'The commodity, origin, customs procedure and current UK rules determine the required documents. Check the UK Trade Tariff and government guidance.',
    officialPortal: 'UK Trade Tariff',
    sourceUrl: 'https://www.gov.uk/trade-tariff',
  },
];

export interface ContainerSpec {
  type: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  maxPayloadKg: number;
  maxCbm: number;
}

export const CONTAINER_SPECS: ContainerSpec[] = [
  { type: '20ft Standard (20GP)', lengthCm: 589, widthCm: 235, heightCm: 239, maxPayloadKg: 28200, maxCbm: 33.2 },
  { type: '40ft Standard (40GP)', lengthCm: 1203, widthCm: 235, heightCm: 239, maxPayloadKg: 26600, maxCbm: 67.7 },
  { type: '40ft High Cube (40HC)', lengthCm: 1203, widthCm: 235, heightCm: 269, maxPayloadKg: 26580, maxCbm: 76.3 },
  { type: '20ft Reefer (20RF)', lengthCm: 544, widthCm: 229, heightCm: 227, maxPayloadKg: 27400, maxCbm: 28.3 },
];

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'AED' | 'SGD' | 'CNY' | 'JPY' | 'CAD' | 'AUD';

export const INDICATIVE_FX_RATES_AS_OF = '2026-12-11';

// Rates are units of the quoted currency per one US dollar.
export const INDICATIVE_FX_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92421,
  GBP: 0.77177,
  INR: 92.42514,
  AED: 3.6725,
  SGD: 1.29612,
  CNY: 6.68059,
  JPY: 161.20148,
  CAD: 1.43475,
  AUD: 1.53059,
};

export const TRADE_REFERENCE_SOURCES = {
  hsNomenclature: 'https://www.wcoomd.org/en/topics/nomenclature/instrument-and-tools/hs-nomenclature-2022-edition.aspx',
  incoterms: 'https://iccwbo.org/business-solutions/incoterms-rules/',
  containerSpecs: 'https://www.maersk.com/transportation-services/containers',
  containerStandard: 'https://www.iso.org/standard/59642.html',
  ecbExchangeRates: 'https://data.ecb.europa.eu/data/datasets/EXR',
  uaeExchangeRatePolicy: 'https://www.centralbank.ae/',
};

export const REFERENCE_DISCLAIMERS = {
  hsCodes:
    'WCO Harmonized System 6-digit reference headings. Final national tariff codes and duty rates must be verified against destination customs schedules.',
  incoterms:
    'Based on International Chamber of Commerce (ICC) Incoterms® 2020 rules.',
  containerSpecs:
    'Standard ISO container internal dimensions and payload benchmarks; verify exact tare/payload limits with your ocean carrier.',
  fxRates:
    `Static indicative reference rates as of ${INDICATIVE_FX_RATES_AS_OF} relative to USD — NOT live market feeds. Enter your bank or FX provider forward rate for binding quotes.`,
  countryChecklists:
    'General indicative reference checklists across key international corridors. Commodity-specific permits, certificates, and filings must be verified with official customs portals or a licensed broker.',
} as const;
