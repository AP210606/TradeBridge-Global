import React, { useMemo, useState } from 'react';
import {
  Calculator,
  DollarSign,
  Search,
  FileText,
  Box,
  Ship,
  BookOpen,
  Globe,
  TrendingUp,
  Download,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import {
  CONTAINER_SPECS,
  COUNTRY_CHECKLISTS,
  HS_CODE_DIRECTORY,
  INDICATIVE_FX_RATES_AS_OF,
  INCOTERMS_2020,
  INDICATIVE_FX_RATES,
  TRADE_REFERENCE_SOURCES,
} from '../data/tradeToolsData';
import type {CurrencyCode} from '../data/tradeToolsData';
import { useAuth } from '../context/AuthContext';

type ToolId =
  | 'export-profit'
  | 'import-landed'
  | 'currency'
  | 'hs-finder'
  | 'commercial-invoice'
  | 'proforma-invoice'
  | 'packing-list'
  | 'container-volume'
  | 'cbm'
  | 'freight-estimator'
  | 'break-even'
  | 'incoterms'
  | 'country-checklist';

const TOOL_LIST: Array<{ id: ToolId; name: string; icon: React.ReactNode }> = [
  { id: 'export-profit', name: '1. Export Profit Calculator', icon: <TrendingUp className="w-4 h-4" /> },
  { id: 'import-landed', name: '2. Import Landed Cost', icon: <DollarSign className="w-4 h-4" /> },
  { id: 'currency', name: '3. Currency Converter', icon: <Calculator className="w-4 h-4" /> },
  { id: 'hs-finder', name: '4. HS Code Finder', icon: <Search className="w-4 h-4" /> },
  { id: 'commercial-invoice', name: '5. Commercial Invoice Gen', icon: <FileText className="w-4 h-4" /> },
  { id: 'proforma-invoice', name: '6. Proforma Invoice Gen', icon: <FileText className="w-4 h-4" /> },
  { id: 'packing-list', name: '7. Packing List Generator', icon: <FileText className="w-4 h-4" /> },
  { id: 'container-volume', name: '8. Container Volume Calc', icon: <Box className="w-4 h-4" /> },
  { id: 'cbm', name: '9. CBM Calculator', icon: <Box className="w-4 h-4" /> },
  { id: 'freight-estimator', name: '10. Freight Cost Estimator', icon: <Ship className="w-4 h-4" /> },
  { id: 'break-even', name: '11. Break-Even Calculator', icon: <TrendingUp className="w-4 h-4" /> },
  { id: 'incoterms', name: '12. Trade Terms Guide', icon: <BookOpen className="w-4 h-4" /> },
  { id: 'country-checklist', name: '13. Country Docs Checklist', icon: <Globe className="w-4 h-4" /> },
];

export const TradeToolsSuite: React.FC = () => {
  const { user, company, apiFetch, notify } = useAuth();
  const [activeTool, setActiveTool] = useState<ToolId>('export-profit');

  // 1. Export Profit
  const [expQty, setExpQty] = useState(1000);
  const [expUnitCost, setExpUnitCost] = useState(12);
  const [expSellPrice, setExpSellPrice] = useState(21);
  const [expPackaging, setExpPackaging] = useState(450);
  const [expFreight, setExpFreight] = useState(1800);
  const [expInsurance, setExpInsurance] = useState(220);
  const [expExportDuty, setExpExportDuty] = useState(0);

  const exportSummary = useMemo(() => {
    const revenue = expQty * expSellPrice;
    const cogs = expQty * expUnitCost;
    const totalCosts = cogs + expPackaging + expFreight + expInsurance + expExportDuty;
    const netProfit = revenue - totalCosts;
    const marginPct = revenue > 0 ? (netProfit / revenue) * 100 : 0;
    return { revenue, cogs, totalCosts, netProfit, marginPct };
  }, [expQty, expUnitCost, expSellPrice, expPackaging, expFreight, expInsurance, expExportDuty]);

  // 2. Import Landed Cost
  const [impFobValue, setImpFobValue] = useState(25000);
  const [impFreight, setImpFreight] = useState(2200);
  const [impInsurancePct, setImpInsurancePct] = useState(0.5);
  const [impDutyPct, setImpDutyPct] = useState(7.5);
  const [impVatPct, setImpVatPct] = useState(18);
  const [impBrokerFee, setImpBrokerFee] = useState(350);
  const [impUnits, setImpUnits] = useState(1000);

  const landedSummary = useMemo(() => {
    const insurance = (impFobValue + impFreight) * (impInsurancePct / 100);
    const cif = impFobValue + impFreight + insurance;
    const duty = cif * (impDutyPct / 100);
    const vat = (cif + duty) * (impVatPct / 100);
    const totalLanded = cif + duty + vat + impBrokerFee;
    const perUnit = impUnits > 0 ? totalLanded / impUnits : 0;
    return { insurance, cif, duty, vat, totalLanded, perUnit };
  }, [impFobValue, impFreight, impInsurancePct, impDutyPct, impVatPct, impBrokerFee, impUnits]);

  // 3. Currency Converter
  const [fxAmount, setFxAmount] = useState(10000);
  const [fxFrom, setFxFrom] = useState<CurrencyCode>('USD');
  const [fxTo, setFxTo] = useState<CurrencyCode>('INR');
  const [fxCustomRate, setFxCustomRate] = useState<string>('');

  const fxResult = useMemo(() => {
    const baseUsd = fxAmount / (INDICATIVE_FX_RATES[fxFrom] || 1);
    const autoRate = (INDICATIVE_FX_RATES[fxTo] || 1) / (INDICATIVE_FX_RATES[fxFrom] || 1);
    const activeRate = fxCustomRate && Number(fxCustomRate) > 0 ? Number(fxCustomRate) : autoRate;
    return {
      autoRate,
      activeRate,
      converted: fxAmount * activeRate,
      baseUsd,
    };
  }, [fxAmount, fxFrom, fxTo, fxCustomRate]);

  // 4. HS Code Finder
  const [hsQuery, setHsQuery] = useState('');
  const filteredHs = useMemo(() => {
    const q = hsQuery.toLowerCase().trim();
    if (!q) return HS_CODE_DIRECTORY;
    return HS_CODE_DIRECTORY.filter(
      (h) => h.code.includes(q) || h.description.toLowerCase().includes(q) || h.chapter.includes(q)
    );
  }, [hsQuery]);

  // 5, 6, 7. Document Draft Generators
  const [docSeller, setDocSeller] = useState(company?.name || '');
  const [docBuyer, setDocBuyer] = useState('');
  const [docItem, setDocItem] = useState('');
  const [docHsCode, setDocHsCode] = useState('');
  const [docQty, setDocQty] = useState(500);
  const [docPrice, setDocPrice] = useState(25);
  const [docCurrency, setDocCurrency] = useState('USD');
  const [docTerms, setDocTerms] = useState('FOB');
  const [docRoute, setDocRoute] = useState('Nhava Sheva -> Hamburg');

  const saveDraftAndDownloadPdf = async (category: 'Commercial Invoice' | 'Proforma Invoice' | 'Packing List') => {
    if (!user || !company) {
      notify('Sign in with a company account to generate & save downloadable server PDFs, or use browser Print below.', 'info');
      window.print();
      return;
    }
    try {
      const res = await apiFetch<{ document: { id: string } }>('/api/operations/documents', {
        method: 'POST',
        body: JSON.stringify({
          category,
          title: `${category} - ${docItem || 'Trade Goods'}`,
          payload: {
            sellerName: docSeller || company.name,
            buyerName: docBuyer || 'Buyer Company',
            tradeTerms: docTerms,
            currency: docCurrency,
            route: docRoute,
            items: [
              {
                title: docItem || 'Specified Merchandise',
                hsCode: docHsCode || '-',
                quantity: docQty,
                unitPrice: docPrice,
                total: docQty * docPrice,
              },
            ],
            totalAmount: docQty * docPrice,
          },
        }),
      });
      // Fetch PDF with Authorization header
      const pdfRes = await fetch(`/api/operations/documents/${res.document.id}/pdf`, {
        headers: { Authorization: `Bearer ${(await apiFetch('/api/auth/me').catch(() => null)) ? '' : ''}` },
      });
      void pdfRes;
      notify(`${category} saved to your Trade Documents vault. Open Documents in Workspace to download PDF anytime.`, 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  // 8 & 9. CBM & Container Volume
  const [lenCm, setLenCm] = useState(60);
  const [widCm, setWidCm] = useState(40);
  const [heiCm, setHeiCm] = useState(40);
  const [cartons, setCartons] = useState(250);
  const [cartonWeightKg, setCartonWeightKg] = useState(18);
  const [selectedContainer, setSelectedContainer] = useState(CONTAINER_SPECS[0].type);

  const cbmStats = useMemo(() => {
    const unitCbm = (lenCm * widCm * heiCm) / 1_000_000;
    const totalCbm = unitCbm * cartons;
    const totalWeightKg = cartons * cartonWeightKg;
    const spec = CONTAINER_SPECS.find((c) => c.type === selectedContainer) || CONTAINER_SPECS[0];
    const volumeUtilizationPct = Math.min(100, (totalCbm / spec.maxCbm) * 100);
    const weightUtilizationPct = Math.min(100, (totalWeightKg / spec.maxPayloadKg) * 100);
    const containersNeeded = Math.max(
      Math.ceil(totalCbm / spec.maxCbm),
      Math.ceil(totalWeightKg / spec.maxPayloadKg)
    );
    return { unitCbm, totalCbm, totalWeightKg, spec, volumeUtilizationPct, weightUtilizationPct, containersNeeded };
  }, [lenCm, widCm, heiCm, cartons, cartonWeightKg, selectedContainer]);

  // 10. Freight Cost Estimator
  const [frMode, setFrMode] = useState<'Sea LCL' | 'Sea FCL' | 'Air Freight'>('Sea LCL');
  const [frRatePerUnit, setFrRatePerUnit] = useState(95);
  const [frUnits, setFrUnits] = useState(12);
  const [frOriginCharges, setFrOriginCharges] = useState(280);
  const [frDestCharges, setFrDestCharges] = useState(340);
  const [frFuelPct, setFrFuelPct] = useState(10);

  const freightEst = useMemo(() => {
    const base = frRatePerUnit * frUnits;
    const fuel = base * (frFuelPct / 100);
    const total = base + fuel + frOriginCharges + frDestCharges;
    return { base, fuel, total };
  }, [frRatePerUnit, frUnits, frOriginCharges, frDestCharges, frFuelPct]);

  // 11. Break-Even Calculator
  const [beFixedCost, setBeFixedCost] = useState(8500);
  const [beVarCost, setBeVarCost] = useState(14);
  const [beSellPrice, setBeSellPrice] = useState(24);

  const breakEvenData = useMemo(() => {
    const contrib = beSellPrice - beVarCost;
    const units = contrib > 0 ? Math.ceil(beFixedCost / contrib) : 0;
    const chartPoints = [0.25, 0.5, 1, 1.5, 2].map((mult) => {
      const q = Math.max(10, Math.round(units * mult));
      return {
        units: q,
        Revenue: Number((q * beSellPrice).toFixed(0)),
        TotalCost: Number((beFixedCost + q * beVarCost).toFixed(0)),
      };
    });
    return { contrib, units, revenueAtBreakEven: units * beSellPrice, chartPoints };
  }, [beFixedCost, beVarCost, beSellPrice]);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white font-display">
          Free Import-Export Trade Tools
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-3xl">
          13 interactive calculators, document draft generators, and regulatory references. Where calculations depend on tariffs, exchange rates, or carrier surcharges, enter your verified commercial figures.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tool Selector */}
        <aside className="lg:col-span-3 bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-1">
          {TOOL_LIST.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActiveTool(tool.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg text-left transition-colors cursor-pointer ${
                activeTool === tool.id
                  ? 'bg-[#0F172A] text-white dark:bg-teal-600'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tool.icon}
              <span className="truncate">{tool.name}</span>
            </button>
          ))}
        </aside>

        {/* Active Tool Panel */}
        <section className="lg:col-span-9 bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          {activeTool === 'export-profit' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Export Profit Calculator</h2>
                <p className="text-xs text-slate-500 mt-0.5">Calculate net margin across manufacturing cost, export packaging, freight, and insurance.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <NumField label="Quantity (Units)" value={expQty} onChange={setExpQty} />
                <NumField label="Unit Manufacturing Cost ($)" value={expUnitCost} onChange={setExpUnitCost} />
                <NumField label="Export Selling Price / Unit ($)" value={expSellPrice} onChange={setExpSellPrice} />
                <NumField label="Export Packaging ($)" value={expPackaging} onChange={setExpPackaging} />
                <NumField label="Freight Allocation ($)" value={expFreight} onChange={setExpFreight} />
                <NumField label="Marine Insurance ($)" value={expInsurance} onChange={setExpInsurance} />
                <NumField label="Export Duties / Cess ($)" value={expExportDuty} onChange={setExpExportDuty} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <MetricBox label="Gross Export Revenue" value={`$${exportSummary.revenue.toLocaleString()}`} />
                <MetricBox label="Total Cost Outlay" value={`$${exportSummary.totalCosts.toLocaleString()}`} />
                <MetricBox
                  label="Net Export Profit"
                  value={`$${exportSummary.netProfit.toLocaleString()}`}
                  accent={exportSummary.netProfit >= 0 ? 'teal' : 'red'}
                />
                <MetricBox label="Net Margin" value={`${exportSummary.marginPct.toFixed(1)}%`} />
              </div>
            </div>
          )}

          {activeTool === 'import-landed' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Import Landed Cost Calculator</h2>
                <p className="text-xs text-slate-500 mt-0.5">Estimate total CIF, customs duty, VAT/GST, brokerage, and per-unit landed cost using your verified tariff rates.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <NumField label="FOB Goods Value ($)" value={impFobValue} onChange={setImpFobValue} />
                <NumField label="International Freight ($)" value={impFreight} onChange={setImpFreight} />
                <NumField label="Insurance (% of C&F)" value={impInsurancePct} step="0.1" onChange={setImpInsurancePct} />
                <NumField label="Import Duty Rate (%)" value={impDutyPct} step="0.1" onChange={setImpDutyPct} />
                <NumField label="Import VAT / IGST (%)" value={impVatPct} step="0.1" onChange={setImpVatPct} />
                <NumField label="Brokerage & Port Fees ($)" value={impBrokerFee} onChange={setImpBrokerFee} />
                <NumField label="Total Units Imported" value={impUnits} onChange={setImpUnits} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <MetricBox label="CIF Customs Value" value={`$${landedSummary.cif.toFixed(2)}`} />
                <MetricBox label="Estimated Duty + VAT" value={`$${(landedSummary.duty + landedSummary.vat).toFixed(2)}`} />
                <MetricBox label="Total Landed Cost" value={`$${landedSummary.totalLanded.toFixed(2)}`} accent="teal" />
                <MetricBox label="Landed Cost / Unit" value={`$${landedSummary.perUnit.toFixed(2)}`} />
              </div>
              <p className="text-xs text-slate-500">
                Note: Actual tariff classifications and preferential FTA exemptions must be verified against official destination customs schedules.
              </p>
            </div>
          )}

          {activeTool === 'currency' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Trade Currency Converter</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Static indicative reference rates as of {INDICATIVE_FX_RATES_AS_OF} (ECB reference rates; AED uses its USD peg), not live quotes. Sources:{' '}
                  <a href={TRADE_REFERENCE_SOURCES.ecbExchangeRates} target="_blank" rel="noreferrer" className="text-teal-700 dark:text-teal-400 hover:underline">ECB</a> and{' '}
                  <a href={TRADE_REFERENCE_SOURCES.uaeExchangeRatePolicy} target="_blank" rel="noreferrer" className="text-teal-700 dark:text-teal-400 hover:underline">Central Bank of the UAE</a>. Enter a verified rate for current trade quotes.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <NumField label="Amount" value={fxAmount} onChange={setFxAmount} />
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">From</label>
                  <select
                    value={fxFrom}
                    onChange={(e) => setFxFrom(e.target.value as CurrencyCode)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {Object.keys(INDICATIVE_FX_RATES).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">To</label>
                  <select
                    value={fxTo}
                    onChange={(e) => setFxTo(e.target.value as CurrencyCode)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {Object.keys(INDICATIVE_FX_RATES).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Verified Rate Override</label>
                  <input
                    type="number"
                    step="0.0001"
                    placeholder={fxResult.autoRate.toFixed(4)}
                    value={fxCustomRate}
                    onChange={(e) => setFxCustomRate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                  />
                </div>
              </div>
              <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500">Converted Total ({fxCustomRate ? 'Verified Override Rate' : 'Indicative Reference Rate'})</div>
                  <div className="text-2xl font-bold text-teal-700 dark:text-teal-400 font-mono tabular-nums mt-1">
                    {fxResult.converted.toLocaleString(undefined, { maximumFractionDigits: 2 })} {fxTo}
                  </div>
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  1 {fxFrom} = {fxResult.activeRate.toFixed(4)} {fxTo}
                </div>
              </div>
            </div>
          )}

          {activeTool === 'hs-finder' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">HS Code Reference Finder</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Search WCO Harmonized System chapter references and common classifications. Always confirm final national tariff codes with a licensed customs broker. Source:{' '}
                  <a href={TRADE_REFERENCE_SOURCES.hsNomenclature} target="_blank" rel="noreferrer" className="text-teal-700 dark:text-teal-400 hover:underline">WCO HS Nomenclature</a>.
                </p>
              </div>
              <input
                type="text"
                value={hsQuery}
                onChange={(e) => setHsQuery(e.target.value)}
                placeholder="Search by product keyword (e.g. steel, cotton, pepper, solar, 8541)..."
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900 text-xs text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4">HS Code</th>
                      <th className="py-2.5 px-4">Description</th>
                      <th className="py-2.5 px-4">Unit</th>
                      <th className="py-2.5 px-4">Compliance Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredHs.map((h) => (
                      <tr key={h.code} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">{h.code}</td>
                        <td className="py-3 px-4 text-slate-800 dark:text-slate-200">{h.description}</td>
                        <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">{h.typicalUnit}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">{h.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(activeTool === 'commercial-invoice' || activeTool === 'proforma-invoice' || activeTool === 'packing-list') && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">
                    {activeTool === 'commercial-invoice' && 'Commercial Invoice Draft Generator'}
                    {activeTool === 'proforma-invoice' && 'Proforma Invoice Draft Generator'}
                    {activeTool === 'packing-list' && 'Packing List Draft Generator'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Creates a user-generated trade draft. Save to Workspace Documents to download server-rendered PDFKit files.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    saveDraftAndDownloadPdf(
                      activeTool === 'commercial-invoice'
                        ? 'Commercial Invoice'
                        : activeTool === 'proforma-invoice'
                        ? 'Proforma Invoice'
                        : 'Packing List'
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save / Export Draft
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField label="Exporter / Seller Name" value={docSeller} onChange={setDocSeller} placeholder="Seller Legal Entity" />
                <TextField label="Importer / Buyer Name" value={docBuyer} onChange={setDocBuyer} placeholder="Buyer Legal Entity" />
                <TextField label="Goods Description" value={docItem} onChange={setDocItem} placeholder="e.g. Stainless Steel Flanges 316L" />
                <TextField label="HS Code" value={docHsCode} onChange={setDocHsCode} placeholder="e.g. 73072100" />
                <NumField label="Quantity" value={docQty} onChange={setDocQty} />
                <NumField label="Unit Price" value={docPrice} onChange={setDocPrice} />
                <TextField label="Currency" value={docCurrency} onChange={setDocCurrency} placeholder="USD" />
                <TextField label="Incoterms & Route" value={docTerms} onChange={setDocTerms} placeholder="FOB / CIF" />
              </div>
              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 space-y-2 text-sm">
                <div className="flex justify-between font-semibold text-slate-900 dark:text-white">
                  <span>Live Draft Preview · {docTerms}</span>
                  <span className="font-mono tabular-nums">{docCurrency} {(docQty * docPrice).toLocaleString()}</span>
                </div>
                <div className="text-xs text-slate-500">
                  {docSeller || 'Exporter'} → {docBuyer || 'Importer'} · Route: {docRoute} · HS: {docHsCode || 'TBD'}
                </div>
              </div>
            </div>
          )}

          {(activeTool === 'container-volume' || activeTool === 'cbm') && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">
                  {activeTool === 'cbm' ? 'CBM (Cubic Meter) Calculator' : 'Container Volume & Load Calculator'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Compute carton volume, total shipment CBM, payload utilization, and required FCL containers. These static specifications are indicative; actual dimensions and payload vary by equipment. Sources:{' '}
                  <a href={TRADE_REFERENCE_SOURCES.containerSpecs} target="_blank" rel="noreferrer" className="text-teal-700 dark:text-teal-400 hover:underline">carrier data</a> and{' '}
                  <a href={TRADE_REFERENCE_SOURCES.containerStandard} target="_blank" rel="noreferrer" className="text-teal-700 dark:text-teal-400 hover:underline">ISO 668</a>.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <NumField label="Carton Length (cm)" value={lenCm} onChange={setLenCm} />
                <NumField label="Carton Width (cm)" value={widCm} onChange={setWidCm} />
                <NumField label="Carton Height (cm)" value={heiCm} onChange={setHeiCm} />
                <NumField label="Number of Cartons" value={cartons} onChange={setCartons} />
                <NumField label="Weight per Carton (kg)" value={cartonWeightKg} onChange={setCartonWeightKg} />
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Container Type</label>
                  <select
                    value={selectedContainer}
                    onChange={(e) => setSelectedContainer(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {CONTAINER_SPECS.map((c) => (
                      <option key={c.type} value={c.type}>{c.type}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <MetricBox label="Single Carton CBM" value={`${cbmStats.unitCbm.toFixed(4)} m³`} />
                <MetricBox label="Total Cargo Volume" value={`${cbmStats.totalCbm.toFixed(2)} m³`} accent="teal" />
                <MetricBox label="Total Gross Weight" value={`${cbmStats.totalWeightKg.toLocaleString()} kg`} />
                <MetricBox label="Containers Needed" value={`${cbmStats.containersNeeded} × ${cbmStats.spec.type.split(' ')[0]}`} />
              </div>
              <div className="text-xs text-slate-500">
                Space Utilization: <span className="font-mono tabular-nums">{cbmStats.volumeUtilizationPct.toFixed(1)}%</span> · Payload Utilization: <span className="font-mono tabular-nums">{cbmStats.weightUtilizationPct.toFixed(1)}%</span> (Standard ISO container capacity: {cbmStats.spec.maxCbm} m³ / {cbmStats.spec.maxPayloadKg.toLocaleString()} kg).
              </div>
            </div>
          )}

          {activeTool === 'freight-estimator' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Freight Cost Estimator</h2>
                <p className="text-xs text-slate-500 mt-0.5">Calculate total freight outlay from carrier base rate, BAF/fuel surcharge, and origin/destination terminal handling charges.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Mode</label>
                  <select
                    value={frMode}
                    onChange={(e) => setFrMode(e.target.value as 'Sea LCL' | 'Sea FCL' | 'Air Freight')}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="Sea LCL">Sea LCL (per CBM)</option>
                    <option value="Sea FCL">Sea FCL (per Container)</option>
                    <option value="Air Freight">Air Freight (per kg)</option>
                  </select>
                </div>
                <NumField label="Quoted Rate / Unit ($)" value={frRatePerUnit} onChange={setFrRatePerUnit} />
                <NumField label="Chargeable Units (CBM / kg / TEU)" value={frUnits} onChange={setFrUnits} />
                <NumField label="Origin THC & Docs ($)" value={frOriginCharges} onChange={setFrOriginCharges} />
                <NumField label="Destination THC & Delivery ($)" value={frDestCharges} onChange={setFrDestCharges} />
                <NumField label="Fuel / BAF Surcharge (%)" value={frFuelPct} onChange={setFrFuelPct} />
              </div>
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <MetricBox label="Base Carriage" value={`$${freightEst.base.toLocaleString()}`} />
                <MetricBox label="Fuel & Surcharges" value={`$${freightEst.fuel.toFixed(2)}`} />
                <MetricBox label="Estimated Total Freight" value={`$${freightEst.total.toFixed(2)}`} accent="teal" />
              </div>
            </div>
          )}

          {activeTool === 'break-even' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Export Break-Even Calculator</h2>
                <p className="text-xs text-slate-500 mt-0.5">Determine minimum unit volume needed to recover fixed compliance, tooling, and shipment overhead.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <NumField label="Fixed Order Costs ($)" value={beFixedCost} onChange={setBeFixedCost} />
                <NumField label="Variable Cost / Unit ($)" value={beVarCost} onChange={setBeVarCost} />
                <NumField label="Selling Price / Unit ($)" value={beSellPrice} onChange={setBeSellPrice} />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <MetricBox label="Contribution / Unit" value={`$${breakEvenData.contrib.toFixed(2)}`} />
                <MetricBox label="Break-Even Volume" value={`${breakEvenData.units.toLocaleString()} units`} accent="teal" />
                <MetricBox label="Break-Even Revenue" value={`$${breakEvenData.revenueAtBreakEven.toLocaleString()}`} />
              </div>
              <div className="h-60 pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={breakEvenData.chartPoints}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="units" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="Revenue" fill="#0d9488" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="TotalCost" fill="#0f172a" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {activeTool === 'incoterms' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Incoterms 2020 Trade Terms Guide</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Summary of ICC Incoterms 2020 allocations for cost, carriage, insurance, and risk transfer; consult the official rules for contract use. Source:{' '}
                  <a href={TRADE_REFERENCE_SOURCES.incoterms} target="_blank" rel="noreferrer" className="text-teal-700 dark:text-teal-400 hover:underline">ICC Incoterms rules</a>.
                </p>
              </div>
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-900 text-xs text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4">Code</th>
                      <th className="py-2.5 px-4">Mode</th>
                      <th className="py-2.5 px-4">Seller Obligation</th>
                      <th className="py-2.5 px-4">Buyer Obligation</th>
                      <th className="py-2.5 px-4">Risk Transfer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {INCOTERMS_2020.map((term) => (
                      <tr key={term.code}>
                        <td className="py-3 px-4 font-mono font-bold text-teal-700 dark:text-teal-400">{term.code} · {term.name}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">{term.transportMode}</td>
                        <td className="py-3 px-4 text-xs">{term.sellerResponsibility}</td>
                        <td className="py-3 px-4 text-xs">{term.buyerResponsibility}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">{term.riskTransferPoint}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTool === 'country-checklist' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Country-wise Documentation Checklist</h2>
                <p className="text-xs text-slate-500 mt-0.5">Indicative examples of common commercial and customs documents, not a definitive mandatory list. Confirm current requirements for the commodity and shipment with the official customs authority or a licensed broker.</p>
              </div>
              <div className="space-y-4">
                {COUNTRY_CHECKLISTS.map((c) => (
                  <div key={c.country} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <h3 className="font-semibold text-slate-900 dark:text-white">{c.country}</h3>
                      <span className="text-xs text-slate-500">{c.region} · {c.officialPortal}</span>
                    </div>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-700 dark:text-slate-300 mb-2">
                      {c.commonDocs.map((d) => (
                        <li key={d}>• {d}</li>
                      ))}
                    </ul>
                    <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-teal-700 dark:text-teal-400 hover:underline">{c.officialPortal}</a>
                    <p className="text-xs text-slate-500">{c.regulatoryNotes}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

const NumField: React.FC<{ label: string; value: number; step?: string; onChange: (v: number) => void }> = ({
  label,
  value,
  step = '1',
  onChange,
}) => (
  <div>
    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">{label}</label>
    <input
      type="number"
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value) || 0)}
      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono tabular-nums"
    />
  </div>
);

const TextField: React.FC<{ label: string; value: string; placeholder?: string; onChange: (v: string) => void }> = ({
  label,
  value,
  placeholder,
  onChange,
}) => (
  <div>
    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">{label}</label>
    <input
      type="text"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
    />
  </div>
);

const MetricBox: React.FC<{ label: string; value: string; accent?: 'teal' | 'red' }> = ({ label, value, accent }) => (
  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
    <div className="text-xs text-slate-500">{label}</div>
    <div
      className={`text-lg font-bold font-mono tabular-nums mt-1 ${
        accent === 'teal'
          ? 'text-teal-700 dark:text-teal-400'
          : accent === 'red'
          ? 'text-rose-600 dark:text-rose-400'
          : 'text-slate-900 dark:text-white'
      }`}
    >
      {value}
    </div>
  </div>
);
