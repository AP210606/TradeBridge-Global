import {
  CONTAINER_SPECS,
  HS_CODE_DIRECTORY,
  INDICATIVE_FX_RATES,
  type ContainerSpec,
  type HSCodeEntry,
} from '../data/tradeToolsData';

export interface ExportProfitInput {
  quantity: number;
  unitCost: number;
  sellPrice: number;
  packaging: number;
  freight: number;
  insurance: number;
  exportDuty: number;
}

export interface ExportProfitResult {
  revenue: number;
  cogs: number;
  totalCosts: number;
  netProfit: number;
  marginPct: number;
}

export function calculateExportProfit(input: ExportProfitInput): ExportProfitResult {
  const revenue = input.quantity * input.sellPrice;
  const cogs = input.quantity * input.unitCost;
  const totalCosts = cogs + input.packaging + input.freight + input.insurance + input.exportDuty;
  const netProfit = revenue - totalCosts;
  const marginPct = revenue > 0 ? (netProfit / revenue) * 100 : 0;
  return { revenue, cogs, totalCosts, netProfit, marginPct };
}

export interface ImportLandedInput {
  fobValue: number;
  freight: number;
  insurancePct: number;
  dutyPct: number;
  vatPct: number;
  brokerFee: number;
  units: number;
}

export interface ImportLandedResult {
  insurance: number;
  cif: number;
  duty: number;
  vat: number;
  totalLanded: number;
  perUnit: number;
}

export function calculateImportLandedCost(input: ImportLandedInput): ImportLandedResult {
  const insurance = (input.fobValue + input.freight) * (input.insurancePct / 100);
  const cif = input.fobValue + input.freight + insurance;
  const duty = cif * (input.dutyPct / 100);
  const vat = (cif + duty) * (input.vatPct / 100);
  const totalLanded = cif + duty + vat + input.brokerFee;
  const perUnit = input.units > 0 ? totalLanded / input.units : 0;
  return { insurance, cif, duty, vat, totalLanded, perUnit };
}

export interface CurrencyConvertResult {
  autoRate: number;
  activeRate: number;
  converted: number;
  baseUsd: number;
}

export function convertTradeCurrency(
  amount: number,
  from: string,
  to: string,
  customRate?: string | number
): CurrencyConvertResult {
  const rates: Partial<Record<string, number>> = INDICATIVE_FX_RATES;
  const fromRate = rates[from] ?? 1;
  const toRate = rates[to] ?? 1;
  const baseUsd = amount / fromRate;
  const autoRate = toRate / fromRate;
  const parsedCustom = Number(customRate);
  const activeRate = customRate !== undefined && customRate !== '' && parsedCustom > 0 ? parsedCustom : autoRate;
  return {
    autoRate,
    activeRate,
    converted: amount * activeRate,
    baseUsd,
  };
}

export function filterHsCodes(query: string): HSCodeEntry[] {
  const q = query.toLowerCase().trim();
  if (!q) return HS_CODE_DIRECTORY;
  return HS_CODE_DIRECTORY.filter(
    (h: HSCodeEntry) =>
      h.code.toLowerCase().includes(q) ||
      h.description.toLowerCase().includes(q) ||
      h.chapter.toLowerCase().includes(q)
  );
}

export type TradeDocumentCategory = 'Commercial Invoice' | 'Proforma Invoice' | 'Packing List';

export interface TradeDocumentDraftInput {
  category: TradeDocumentCategory;
  sellerName: string;
  buyerName: string;
  itemDescription: string;
  hsCode: string;
  quantity: number;
  unitPrice: number;
  currency: string;
  tradeTerms: string;
  route: string;
}

export function buildTradeDocumentDraftPayload(input: TradeDocumentDraftInput) {
  const totalAmount = input.quantity * input.unitPrice;
  return {
    category: input.category,
    title: `${input.category} - ${input.itemDescription || 'Trade Goods'}`,
    payload: {
      sellerName: input.sellerName || 'Seller Company',
      buyerName: input.buyerName || 'Buyer Company',
      tradeTerms: input.tradeTerms,
      currency: input.currency,
      route: input.route,
      items: [
        {
          title: input.itemDescription || 'Specified Merchandise',
          hsCode: input.hsCode || '-',
          quantity: input.quantity,
          unitPrice: input.unitPrice,
          total: totalAmount,
        },
      ],
      totalAmount,
    },
  };
}

export interface CbmInput {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  cartons: number;
  cartonWeightKg: number;
  containerType: string;
}

export interface CbmResult {
  unitCbm: number;
  totalCbm: number;
  totalWeightKg: number;
  spec: ContainerSpec;
  volumeUtilizationPct: number;
  weightUtilizationPct: number;
  containersNeeded: number;
}

export function calculateCbmAndContainerLoad(input: CbmInput): CbmResult {
  const unitCbm = (input.lengthCm * input.widthCm * input.heightCm) / 1_000_000;
  const totalCbm = unitCbm * input.cartons;
  const totalWeightKg = input.cartons * input.cartonWeightKg;
  const spec = CONTAINER_SPECS.find((c: ContainerSpec) => c.type === input.containerType) || CONTAINER_SPECS[0];
  const volumeUtilizationPct = Math.min(100, (totalCbm / spec.maxCbm) * 100);
  const weightUtilizationPct = Math.min(100, (totalWeightKg / spec.maxPayloadKg) * 100);
  const containersNeeded = Math.max(
    Math.ceil(totalCbm / spec.maxCbm),
    Math.ceil(totalWeightKg / spec.maxPayloadKg)
  );
  return {
    unitCbm,
    totalCbm,
    totalWeightKg,
    spec,
    volumeUtilizationPct,
    weightUtilizationPct,
    containersNeeded,
  };
}

export interface FreightEstimateInput {
  ratePerUnit: number;
  units: number;
  originCharges: number;
  destCharges: number;
  fuelPct: number;
}

export function calculateFreightEstimate(input: FreightEstimateInput) {
  const base = input.ratePerUnit * input.units;
  const fuel = base * (input.fuelPct / 100);
  const total = base + fuel + input.originCharges + input.destCharges;
  return { base, fuel, total };
}

export interface BreakEvenInput {
  fixedCost: number;
  variableCost: number;
  sellPrice: number;
}

export function calculateBreakEven(input: BreakEvenInput) {
  const contrib = input.sellPrice - input.variableCost;
  const units = contrib > 0 ? Math.ceil(input.fixedCost / contrib) : 0;
  const chartPoints = [0.25, 0.5, 1, 1.5, 2].map((mult: number) => {
    const q = Math.max(10, Math.round(units * mult));
    return {
      units: q,
      Revenue: Number((q * input.sellPrice).toFixed(0)),
      TotalCost: Number((input.fixedCost + q * input.variableCost).toFixed(0)),
    };
  });
  return { contrib, units, revenueAtBreakEven: units * input.sellPrice, chartPoints };
}
