import React, { useEffect, useState } from 'react';
import {
  Search,
  ArrowRight,
  ShieldCheck,
  Bookmark,
  MessageSquare,
  Flag,
  Building2,
  Ship,
  Package,
  FileCheck,
  Check,
} from 'lucide-react';
import type { PublicPage } from './PublicHeaderFooter';
import { useAuth } from '../context/AuthContext';
import { COUNTRY_CHECKLISTS, REFERENCE_DISCLAIMERS, type CountryDocChecklist } from '../data/tradeToolsData';
import type {
  BusinessDirectoryRecord,
  CategoryRecord,
  CompanyRecord,
  LogisticsServiceRecord,
  PlanRecord,
  ProductRecord,
  RFQRecord,
} from '../types/trade';

const HERO_IMG = '/src/assets/images/hero_trade_port_1797192253592.jpg';
const LOGISTICS_IMG = '/src/assets/images/logistics_air_sea_1797192253558.jpg';
const MFG_IMG = '/src/assets/images/manufacturing_precision_1797192253640.jpg';
const DESK_IMG = '/src/assets/images/customs_trade_desk_1797192253812.jpg';

export const PublicPages: React.FC<{
  page: PublicPage;
  onNavigate: (page: PublicPage) => void;
  onOpenWorkspace: (tab?: string) => void;
}> = ({ page, onNavigate, onOpenWorkspace }) => {
  const { user, apiFetch, notify, t } = useAuth();

  // Home summary
  const [homeData, setHomeData] = useState<{
    categories: CategoryRecord[];
    recentProducts: ProductRecord[];
    recentRfqs: RFQRecord[];
    verifiedCompanies: Partial<CompanyRecord>[];
    logisticsServices: LogisticsServiceRecord[];
    counts: { products: number; rfqs: number; verifiedSuppliers: number; logisticsServices: number };
  } | null>(null);
  const [heroSearch, setHeroSearch] = useState('');

  // Marketplace filters
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [prodTotal, setProdTotal] = useState(0);
  const [prodPage, setProdPage] = useState(1);
  const [prodTotalPages, setProdTotalPages] = useState(1);
  const [prodLoading, setProdLoading] = useState(false);
  const [filterQ, setFilterQ] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterCountry, setFilterCountry] = useState('');
  const [filterSupplierType, setFilterSupplierType] = useState('');
  const [filterDelivery, setFilterDelivery] = useState('');
  const [filterVerifiedOnly, setFilterVerifiedOnly] = useState(false);
  const [filterMaxPrice, setFilterMaxPrice] = useState('');
  const [filterMaxMoq, setFilterMaxMoq] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  // Companies / RFQs / Logistics / Directory / Plans
  const [companies, setCompanies] = useState<Partial<CompanyRecord>[]>([]);
  const [rfqs, setRfqs] = useState<RFQRecord[]>([]);
  const [logisticsServices, setLogisticsServices] = useState<LogisticsServiceRecord[]>([]);
  const [directoryEntries, setDirectoryEntries] = useState<BusinessDirectoryRecord[]>([]);
  const [dirQuery, setDirQuery] = useState('');
  const [plans, setPlans] = useState<PlanRecord[]>([]);

  // Enquiry / Claim / Contact state
  const [enquiryProduct, setEnquiryProduct] = useState<ProductRecord | null>(null);
  const [enquiryText, setEnquiryText] = useState('');
  const [claimEntry, setClaimEntry] = useState<BusinessDirectoryRecord | null>(null);
  const [claimNotes, setClaimNotes] = useState('');
  const [contactSubmitted, setContactSubmitted] = useState(false);

  useEffect(() => {
    fetch('/api/ecosystem/public/home-summary')
      .then((r) => r.json())
      .then((d) => setHomeData(d))
      .catch(() => {});
  }, [page]);

  const loadProducts = async (targetPage = prodPage) => {
    setProdLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: '12',
        sort: sortBy,
      });
      if (filterQ) params.set('q', filterQ);
      if (filterCategory) params.set('category', filterCategory);
      if (filterCountry) params.set('country', filterCountry);
      if (filterSupplierType) params.set('supplierType', filterSupplierType);
      if (filterDelivery) params.set('deliveryCountry', filterDelivery);
      if (filterVerifiedOnly) params.set('verifiedOnly', 'true');
      if (filterMaxPrice) params.set('maxPrice', filterMaxPrice);
      if (filterMaxMoq) params.set('maxMoq', filterMaxMoq);

      const res = await fetch(`/api/marketplace/products?${params.toString()}`);
      const data = await res.json();
      setProducts(data.products || []);
      setProdTotal(data.total || 0);
      setProdTotalPages(data.totalPages || 1);
    } finally {
      setProdLoading(false);
    }
  };

  useEffect(() => {
    if (page === 'marketplace' || page === 'products') {
      loadProducts(prodPage);
    }
  }, [page, prodPage, sortBy, filterVerifiedOnly]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (page === 'buyers' || page === 'suppliers' || page === 'manufacturers' || page === 'customs') {
      const roleMap: Record<string, string> = {
        buyers: 'importer',
        suppliers: 'supplier',
        manufacturers: 'manufacturer',
        customs: 'customs_broker',
      };
      fetch(`/api/companies?role=${roleMap[page] || ''}`)
        .then((r) => r.json())
        .then((d) => setCompanies(d.companies || []))
        .catch(() => {});
    }
    if (page === 'rfqs') {
      fetch('/api/marketplace/rfqs')
        .then((r) => r.json())
        .then((d) => setRfqs(d.rfqs || []))
        .catch(() => {});
    }
    if (page === 'logistics') {
      fetch('/api/operations/logistics/services')
        .then((r) => r.json())
        .then((d) => setLogisticsServices(d.services || []))
        .catch(() => {});
    }
    if (page === 'directory') {
      fetch(`/api/ecosystem/directory?q=${encodeURIComponent(dirQuery)}`)
        .then((r) => r.json())
        .then((d) => setDirectoryEntries(d.entries || []))
        .catch(() => {});
    }
    if (page === 'pricing') {
      fetch('/api/ecosystem/plans')
        .then((r) => r.json())
        .then((d) => setPlans(d.plans || []))
        .catch(() => {});
    }
  }, [page, dirQuery]);

  const handleSaveProduct = async (productId: string) => {
    if (!user) {
      notify('Sign in to save products to your shortlist.', 'info');
      onNavigate('login');
      return;
    }
    try {
      const res = await apiFetch<{ saved: boolean }>(`/api/marketplace/products/${productId}/save`, { method: 'POST' });
      notify(res.saved ? 'Product saved to your shortlist.' : 'Removed from saved products.', 'success');
      loadProducts(prodPage);
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleReportProduct = async (productId: string) => {
    if (!user) {
      notify('Please sign in to report a listing.', 'info');
      return;
    }
    try {
      await apiFetch('/api/marketplace/reports', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'product',
          targetId: productId,
          reason: 'Suspicious listing review',
          details: 'Flagged by marketplace user for compliance verification.',
        }),
      });
      notify('Listing reported to TradeBridge moderation team.', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleSendEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiryProduct) return;
    if (!user) {
      notify('Sign in to send an enquiry directly to this supplier.', 'info');
      onNavigate('login');
      return;
    }
    try {
      await apiFetch(`/api/marketplace/products/${enquiryProduct.id}/enquiry`, {
        method: 'POST',
        body: JSON.stringify({ message: enquiryText }),
      });
      notify('Enquiry sent. Check your Workspace Messages for replies.', 'success');
      setEnquiryProduct(null);
      setEnquiryText('');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleClaimBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimEntry) return;
    if (!user) {
      notify('Register or sign in first to claim ownership of a business profile.', 'info');
      onNavigate('login');
      return;
    }
    try {
      await apiFetch(`/api/ecosystem/directory/${claimEntry.id}/claim`, {
        method: 'POST',
        body: JSON.stringify({ ownershipProofNotes: claimNotes }),
      });
      notify('Ownership claim submitted for verification review.', 'success');
      setClaimEntry(null);
      setClaimNotes('');
      const d = await fetch(`/api/ecosystem/directory?q=${encodeURIComponent(dirQuery)}`).then((r) => r.json());
      setDirectoryEntries(d.entries || []);
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  // --- HOME PAGE ---
  if (page === 'home') {
    return (
      <div className="space-y-20">
        {/* Hero Split Section */}
        <section className="max-w-7xl mx-auto px-6 pt-10 lg:pt-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 lg:p-10">
              <div className="space-y-5">
                <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  Global B2B Trade Infrastructure · Verified Workflows · Multi-Role Companies
                </div>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#0F172A] dark:text-white leading-[1.1] font-display">
                  {t('heroTitle')}
                </h1>
                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  {t('heroSubtitle')}
                </p>

                {/* Global Search Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setFilterQ(heroSearch);
                    onNavigate('marketplace');
                  }}
                  className="flex flex-col sm:flex-row gap-2 pt-2"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={heroSearch}
                      onChange={(e) => setHeroSearch(e.target.value)}
                      placeholder={t('searchPlaceholder')}
                      className="w-full pl-10 pr-4 py-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-3 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Search Marketplace
                  </button>
                </form>

                {/* Import / Export CTAs */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => (user ? onOpenWorkspace('rfqs') : onNavigate('register'))}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F172A] hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-700 rounded-xl cursor-pointer"
                  >
                    {t('startImporting')}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => (user ? onOpenWorkspace('products') : onNavigate('register'))}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                  >
                    {t('startExporting')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('directory')}
                    className="px-3 py-2 text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Browse Business Directory
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[300px]">
              <img
                src={HERO_IMG}
                alt="International container port terminal at twilight"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#081221]/85 via-[#081221]/25 to-transparent flex items-end p-6">
                <div className="text-white space-y-1">
                  <div className="text-xs text-teal-300 font-medium">End-to-End Trade Operations</div>
                  <div className="text-base font-semibold">
                    From RFQ negotiation to PDF commercial invoices, freight booking, and customs clearance.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column Live Database Metrics Strip below hero split */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
            <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Published Products</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {homeData?.counts.products ?? 0}
              </div>
            </div>
            <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Open Buying RFQs</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {homeData?.counts.rfqs ?? 0}
              </div>
            </div>
            <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Verified Companies</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400 mt-1">
                {homeData?.counts.verifiedSuppliers ?? 0}
              </div>
            </div>
            <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Logistics Service Profiles</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {homeData?.counts.logisticsServices ?? 0}
              </div>
            </div>
          </div>
        </section>

        {/* Product Categories */}
        <section className="max-w-7xl mx-auto px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white font-display">Global Trade Categories</h2>
              <p className="text-sm text-slate-500 mt-1">Standardized WCO HS chapters ready for industrial sourcing and export.</p>
            </div>
            <button onClick={() => onNavigate('marketplace')} className="text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer">
              Explore Full Marketplace →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {(homeData?.categories || []).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setFilterCategory(cat.name);
                  onNavigate('marketplace');
                }}
                className="p-4 text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E33] hover:border-teal-500 transition-colors cursor-pointer"
              >
                <div className="text-xs font-mono text-teal-700 dark:text-teal-400">HS {cat.hsPrefix}</div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">{cat.name}</div>
                <div className="text-xs text-slate-500 mt-1 truncate">{cat.subcategories.join(' · ')}</div>
              </button>
            ))}
          </div>
        </section>

        {/* Recently Published Buying Requirements & Verified Suppliers */}
        <section className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Recent Buying Requirements</h2>
              <button onClick={() => onNavigate('rfqs')} className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer">
                View All RFQs
              </button>
            </div>
            {homeData && homeData.recentRfqs.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {homeData.recentRfqs.map((r) => (
                  <div key={r.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-sm text-slate-900 dark:text-white">{r.productName}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {r.buyerCompanyName} · {r.destinationCountry} · Qty {r.requiredQuantity} {r.unit}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums text-xs font-semibold text-teal-700 dark:text-teal-400">
                      {r.currency} {r.budget.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title={t('emptyRfqs')}
                description="Importers and buyers can publish verified RFQs to receive comparable quotes from global manufacturers."
                actionLabel="Post Buying Requirement"
                onAction={() => (user ? onOpenWorkspace('rfqs') : onNavigate('register'))}
              />
            )}
          </div>

          <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Verified Manufacturers & Suppliers</h2>
              <button onClick={() => onNavigate('suppliers')} className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer">
                View All Suppliers
              </button>
            </div>
            {homeData && homeData.verifiedCompanies.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {homeData.verifiedCompanies.map((c) => (
                  <div key={c.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        {c.name}
                        <ShieldCheck className="w-4 h-4 text-teal-600" />
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {c.registrationCountry} · {(c.businessTypes || []).join(' / ')}
                      </div>
                    </div>
                    <button
                      onClick={() => onNavigate('suppliers')}
                      className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      Profile
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title={t('emptySuppliers')}
                description="Verified badges appear only after a company uploads registration documents and passes compliance approval."
                actionLabel="Register & Verify Company"
                onAction={() => (user ? onOpenWorkspace('company') : onNavigate('register'))}
              />
            )}
          </div>
        </section>

        {/* Logistics & Free Tools */}
        <section className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E33] flex flex-col">
            <img src={LOGISTICS_IMG} alt="Intermodal sea and air freight terminal" referrerPolicy="no-referrer" className="h-56 w-full object-cover" />
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display">Logistics, Freight & Customs Clearance</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                  Request sea, air, road, or rail freight quotations, compare transit times, track containers with timestamped carrier/partner updates, and submit customs checklists to licensed brokers.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button onClick={() => onNavigate('logistics')} className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-teal-600 rounded-lg cursor-pointer">
                  Explore Logistics Marketplace
                </button>
                <button onClick={() => onNavigate('customs')} className="px-4 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer">
                  Find Customs Brokers
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E33] flex flex-col">
            <img src={DESK_IMG} alt="International trade analytics desk" referrerPolicy="no-referrer" className="h-56 w-full object-cover" />
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display">13 Free Import-Export Business Tools</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                  Run Export Profit, Import Landed Cost, Container Volume, CBM, Break-Even, HS Code Lookup, Incoterms 2020 Guides, and draft Commercial/Proforma Invoices with no registration required.
                </p>
              </div>
              <div>
                <button onClick={() => onNavigate('tools')} className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer">
                  Launch Free Trade Tools
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Workflow + Manufacturing Showcase */}
        <section className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-8">
            <div className="lg:col-span-7 space-y-5">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white font-display">How TradeBridge Global Operates</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                  <div className="font-semibold text-slate-900 dark:text-white">01. Verify & Publish</div>
                  <p className="text-xs text-slate-500 mt-1">Register your multi-role company, upload compliance docs privately, and list products or RFQs.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                  <div className="font-semibold text-slate-900 dark:text-white">02. Quote & Negotiate</div>
                  <p className="text-xs text-slate-500 mt-1">Compare itemized supplier quotations, message in real time via Socket.IO, and convert accepted offers to orders.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                  <div className="font-semibold text-slate-900 dark:text-white">03. Document & Book Freight</div>
                  <p className="text-xs text-slate-500 mt-1">Generate Commercial Invoices, Packing Lists, and PO PDFs; book sea/air freight and customs clearance.</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                  <div className="font-semibold text-slate-900 dark:text-white">04. Track & Reconcile</div>
                  <p className="text-xs text-slate-500 mt-1">Monitor container milestones, record multi-currency payments and trade expenses, and measure order P&L.</p>
                </div>
              </div>
            </div>
            <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 h-72">
              <img src={MFG_IMG} alt="Automated precision manufacturing plant" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </div>
          </div>
        </section>

        {/* Registration CTA */}
        <section className="max-w-7xl mx-auto px-6">
          <div className="bg-[#0F172A] text-white rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <h2 className="text-2xl font-bold font-display">Free Business Registration & Product Listings</h2>
              <p className="text-sm text-slate-300">
                Launch your importer, exporter, manufacturer, logistics, or customs broker profile at zero upfront cost during platform launch.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-6 py-3 text-sm font-semibold bg-teal-600 hover:bg-teal-500 text-white rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              Register Your Business
            </button>
          </div>
        </section>
      </div>
    );
  }

  // --- MARKETPLACE & FIND PRODUCTS ---
  if (page === 'marketplace' || page === 'products') {
    return (
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white font-display">
              {page === 'products' ? 'Find Products' : 'Global B2B Marketplace'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Server-filtered industrial and commercial listings. Showing {prodTotal} database records.
            </p>
          </div>
          {user && (
            <button
              onClick={() => onOpenWorkspace('products')}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
            >
              + Publish Product
            </button>
          )}
        </div>

        {/* Advanced Filter Bar */}
        <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Keyword, HS code, supplier..."
            value={filterQ}
            onChange={(e) => setFilterQ(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <input
            type="text"
            placeholder="Category (e.g. Metals, Textiles)"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <input
            type="text"
            placeholder="Origin Country (e.g. India)"
            value={filterCountry}
            onChange={(e) => setFilterCountry(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <select
            value={filterSupplierType}
            onChange={(e) => setFilterSupplierType(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="">All Supplier Types</option>
            <option value="manufacturer">Manufacturer</option>
            <option value="exporter">Exporter</option>
            <option value="supplier">Supplier</option>
          </select>
          <input
            type="number"
            placeholder="Max Price / Unit ($)"
            value={filterMaxPrice}
            onChange={(e) => setFilterMaxPrice(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
          />
          <input
            type="number"
            placeholder="Max MOQ"
            value={filterMaxMoq}
            onChange={(e) => setFilterMaxMoq(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
          />
          <input
            type="text"
            placeholder="Delivers to Country..."
            value={filterDelivery}
            onChange={(e) => setFilterDelivery(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="newest">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="moq_asc">Lowest MOQ</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setProdPage(1);
                loadProducts(1);
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
            >
              Apply
            </button>
          </div>
          <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={filterVerifiedOnly}
              onChange={(e) => setFilterVerifiedOnly(e.target.checked)}
            />
            Verified suppliers only
          </label>
        </div>

        {prodLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-56 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-10">
            <EmptyState
              title="No matching marketplace products found"
              description="Listings appear here as verified manufacturers and exporters publish their catalogs."
              actionLabel={user ? 'Publish First Product' : 'Register as Supplier'}
              onAction={() => (user ? onOpenWorkspace('products') : onNavigate('register'))}
            />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((p) => (
                <div key={p.id} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="text-xs text-slate-500 flex items-center justify-between gap-2">
                      <span>{p.category} · HS {p.hsCode}</span>
                      <span>{p.countryOfOrigin}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{p.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{p.description}</p>
                    <div className="pt-2 grid grid-cols-2 gap-2 text-xs border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-slate-500">Unit Price:</span>{' '}
                        <span className="font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                          {p.currency} {p.pricePerUnit}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">MOQ:</span>{' '}
                        <span className="font-mono tabular-nums font-semibold">{p.moq} {p.moqUnit}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Lead Time:</span>{' '}
                        <span className="font-mono tabular-nums">{p.leadTimeDays}d</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Terms:</span> {p.preferredTradeTerms.join(', ')}
                      </div>
                    </div>
                    <div className="text-xs text-slate-500 pt-1 flex items-center gap-1.5">
                      <span>{p.companyName}</span>
                      {p.companyVerified && <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />}
                      <span>· {p.companyVerified ? 'Verified' : 'Unverified'}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setEnquiryProduct(p);
                        setEnquiryText(`Hello ${p.companyName}, we would like a quotation for ${p.title} (MOQ ${p.moq} ${p.moqUnit}).`);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-teal-600 rounded-lg cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Send Enquiry
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveProduct(p.id)}
                      title="Save product"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportProduct(p.id)}
                      title="Report listing"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {prodTotalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-4">
                <button
                  disabled={prodPage <= 1}
                  onClick={() => setProdPage((p) => p - 1)}
                  className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-xs font-mono tabular-nums">
                  Page {prodPage} of {prodTotalPages}
                </span>
                <button
                  disabled={prodPage >= prodTotalPages}
                  onClick={() => setProdPage((p) => p + 1)}
                  className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}

        {/* Enquiry Modal */}
        {enquiryProduct && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <form onSubmit={handleSendEnquiry} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-md w-full space-y-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Enquire: {enquiryProduct.title}</h3>
              <p className="text-xs text-slate-500">To: {enquiryProduct.companyName}</p>
              <textarea
                rows={4}
                required
                value={enquiryText}
                onChange={(e) => setEnquiryText(e.target.value)}
                className="w-full p-3 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEnquiryProduct(null)} className="px-4 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
                  Send Enquiry
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // --- FIND BUYERS / SUPPLIERS / MANUFACTURERS / CUSTOMS ---
  if (page === 'buyers' || page === 'suppliers' || page === 'manufacturers' || page === 'customs') {
    const titles: Record<string, string> = {
      buyers: 'Find International Buyers & Importers',
      suppliers: 'Find Global Suppliers & Exporters',
      manufacturers: 'Find Verified Manufacturers',
      customs: 'Authorized Customs Brokers Directory',
    };
    return (
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white font-display">{titles[page]}</h1>
            <p className="text-sm text-slate-500 mt-1">Registered platform partners. Verified badge indicates approved compliance review.</p>
          </div>
          <button
            onClick={() => (user ? onOpenWorkspace(page === 'customs' ? 'customs' : 'company') : onNavigate('register'))}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer"
          >
            {page === 'customs' ? 'Submit Clearance Request' : 'Register Your Company'}
          </button>
        </div>
        {companies.length === 0 ? (
          <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-10">
            <EmptyState
              title="No registered companies in this category yet"
              description="Companies appear here once registered on TradeBridge Global. Official verification badges are granted only after document approval."
              actionLabel="Register Company"
              onAction={() => onNavigate('register')}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {companies.map((c) => (
              <div key={c.id} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-teal-600 shrink-0" />
                    <span>{c.name}</span>
                  </div>
                  {c.verificationStatus === 'Verified' && <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" />}
                </div>
                <div className="text-xs text-slate-500">
                  {c.registrationCountry} · {c.verificationStatus} · {(c.businessTypes || []).join(', ')}
                </div>
                {c.description && <p className="text-xs text-slate-600 dark:text-slate-300">{c.description}</p>}
                <div className="text-xs text-slate-500">
                  Categories: {(c.productCategories || []).join(', ') || 'General Trade'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // --- BUYING REQUIREMENTS (RFQs) ---
  if (page === 'rfqs') {
    return (
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white font-display">Buying Requirements (RFQs)</h1>
            <p className="text-sm text-slate-500 mt-1">Active import requests posted by buyers. Sign in as a supplier or manufacturer to submit quotations.</p>
          </div>
          <button
            onClick={() => (user ? onOpenWorkspace('rfqs') : onNavigate('register'))}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer"
          >
            + Publish Buying RFQ
          </button>
        </div>

        {rfqs.length === 0 ? (
          <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-10">
            <EmptyState
              title="No open buying requirements yet"
              description="Importers can publish product specifications, quantity, target budget, and delivery deadlines to collect comparable quotations."
              actionLabel="Publish RFQ"
              onAction={() => (user ? onOpenWorkspace('rfqs') : onNavigate('register'))}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {rfqs.map((r) => (
              <div key={r.id} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{r.category} · {r.preferredTradeTerms}</span>
                  <span>Status: {r.status}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{r.productName}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">{r.specifications}</p>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div>
                    <div className="text-slate-500">Quantity</div>
                    <div className="font-mono font-semibold">{r.requiredQuantity} {r.unit}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Target Budget</div>
                    <div className="font-mono font-semibold text-teal-700 dark:text-teal-400">{r.currency} {r.budget.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Destination</div>
                    <div className="font-semibold">{r.destinationCountry}</div>
                  </div>
                </div>
                <button
                  onClick={() => (user ? onOpenWorkspace('rfqs') : onNavigate('login'))}
                  className="w-full py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-teal-600 rounded-lg cursor-pointer"
                >
                  Submit Quotation in Workspace
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // --- LOGISTICS SERVICES ---
  if (page === 'logistics') {
    return (
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white font-display">Logistics & Freight Marketplace</h1>
            <p className="text-sm text-slate-500 mt-1">Verified sea, air, road, rail, warehousing, and container forwarding services.</p>
          </div>
          <button
            onClick={() => (user ? onOpenWorkspace('logistics') : onNavigate('register'))}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer"
          >
            Request Freight Quote
          </button>
        </div>

        {logisticsServices.length === 0 ? (
          <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-10">
            <EmptyState
              title="No active logistics service profiles published yet"
              description="Verified logistics companies can publish lane rates and transit schedules, while importers/exporters can post shipping requests."
              actionLabel="Open Logistics Workspace"
              onAction={() => (user ? onOpenWorkspace('logistics') : onNavigate('register'))}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {logisticsServices.map((s) => (
              <div key={s.id} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{s.serviceType}</span>
                  <span className="font-mono">{s.transitTimeRange}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Ship className="w-4 h-4 text-teal-600" />
                  {s.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">{s.description}</p>
                <div className="text-xs text-slate-500">
                  Lanes: {s.originRegions.join(', ')} → {s.destinationRegions.join(', ')}
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="font-semibold">{s.companyName}</span>
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-400">From ${s.baseRateUsd} / {s.rateUnit}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // --- BUSINESS DIRECTORY & CLAIM BUSINESS ---
  if (page === 'directory') {
    return (
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white font-display">Public Business Directory</h1>
            <p className="text-sm text-slate-500 mt-1">
              Separate reference directory. Unclaimed listings are NOT verified platform partners until owners prove ownership and complete verification.
            </p>
          </div>
          <input
            type="text"
            placeholder="Search directory by company, category, or country..."
            value={dirQuery}
            onChange={(e) => setDirQuery(e.target.value)}
            className="w-full sm:w-80 px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>

        {directoryEntries.length === 0 ? (
          <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-10">
            <EmptyState
              title="No business directory entries added yet"
              description="Administrators can import permitted public business records via CSV or manual entry. Business owners can claim and verify their listings here."
              actionLabel="Register Your Business"
              onAction={() => onNavigate('register')}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {directoryEntries.map((d) => (
              <div key={d.id} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                <div className="text-xs text-slate-500 flex justify-between">
                  <span>{d.country} · {d.businessType}</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{d.status}</span>
                </div>
                <h3 className="font-bold text-slate-900 dark:text-white">{d.companyName}</h3>
                <div className="text-xs text-slate-500">Category: {d.productCategory}</div>
                {d.sourceUrl && (
                  <div className="text-xs text-slate-400 truncate">Source: {d.sourceUrl} · Checked {d.lastVerifiedDate}</div>
                )}
                <div className="flex items-center gap-2 pt-2">
                  {d.status === 'Unclaimed Business' && (
                    <button
                      onClick={() => setClaimEntry(d)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer"
                    >
                      Claim This Business
                    </button>
                  )}
                  <button
                    onClick={async () => {
                      await fetch(`/api/ecosystem/directory/${d.id}/removal-request`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ reason: 'Owner requested removal/correction' }),
                      });
                      notify('Removal/correction request submitted.', 'info');
                    }}
                    className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                  >
                    Request Correction
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {claimEntry && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <form onSubmit={handleClaimBusiness} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-md w-full space-y-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Claim {claimEntry.companyName}</h3>
              <p className="text-xs text-slate-500">
                Provide official corporate domain email, registration number, or authorization proof to claim ownership.
              </p>
              <textarea
                rows={4}
                required
                value={claimNotes}
                onChange={(e) => setClaimNotes(e.target.value)}
                placeholder="Enter official registration reference and corporate email proof..."
                className="w-full p-3 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setClaimEntry(null)} className="px-4 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
                  Submit Ownership Proof
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // --- PRICING ---
  if (page === 'pricing') {
    return (
      <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white font-display">Transparent Trade Subscriptions</h1>
          <p className="text-sm text-slate-500 mt-1">
            Registration and basic product listings remain free during launch. No transaction commissions are charged until compliant commercial payment rails are enabled.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {plans.map((p) => (
            <div key={p.id} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="font-bold text-lg text-slate-900 dark:text-white">{p.name}</div>
                <div className="text-xs text-slate-500">{p.targetAudience}</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                  {p.code === 'ENTERPRISE' ? 'Custom' : p.monthlyPrice === 0 ? 'Free' : `₹${p.monthlyPrice.toLocaleString()}/mo`}
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  {p.productLimit >= 99999 ? 'Unlimited' : p.productLimit} products · {p.teamMemberLimit} seats
                </div>
                <ul className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                  {p.benefits.map((b) => (
                    <li key={b} className="flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => (user ? onOpenWorkspace('subscription') : onNavigate('register'))}
                className="w-full py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-teal-600 rounded-lg cursor-pointer"
              >
                {p.code === 'ENTERPRISE' ? 'Contact Sales' : 'Select Plan'}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- COUNTRY GUIDE ---
  if (page === 'country-guide') {
    return (
      <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white font-display">Country-wise Import & Export Guide</h1>
        <p className="text-sm text-slate-500">{REFERENCE_DISCLAIMERS.countryChecklists}</p>
        <div className="space-y-4">
          {COUNTRY_CHECKLISTS.map((c: CountryDocChecklist) => (
            <div key={c.country} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{c.country}</h2>
                <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-teal-700 dark:text-teal-400 hover:underline">{c.officialPortal}</a>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{c.regulatoryNotes}</p>
              <div className="text-xs text-slate-500 pt-1">Common documents to verify: {c.commonDocs.join(' · ')}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- HOW IT WORKS ---
  if (page === 'how-it-works') {
    return (
      <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white font-display">How TradeBridge Global Works</h1>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
            <Package className="w-6 h-6 text-teal-600" />
            <h2 className="font-bold text-slate-900 dark:text-white">1. Discover & Publish</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Importers post structured RFQs with HS codes, MOQ, and target trade terms. Verified manufacturers and suppliers publish catalogs and submit itemized quotes.
            </p>
          </div>
          <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
            <FileCheck className="w-6 h-6 text-teal-600" />
            <h2 className="font-bold text-slate-900 dark:text-white">2. Negotiate & Document</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Accepted quotations convert into tracked orders with full audit trails. Generate Commercial Invoices, Packing Lists, and Purchase Orders as downloadable PDFs.
            </p>
          </div>
          <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
            <Ship className="w-6 h-6 text-teal-600" />
            <h2 className="font-bold text-slate-900 dark:text-white">3. Ship & Clear Customs</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Book freight forwarders, track containers with source attribution, submit clearance checklists to customs brokers, and manage multi-currency payments and expenses.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // --- ABOUT / CONTACT / HELP / PRIVACY / TERMS ---
  if (page === 'contact') {
    return (
      <div className="max-w-2xl mx-auto px-6 py-10 space-y-6">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white font-display">Contact TradeBridge Global</h1>
        {contactSubmitted ? (
          <div className="p-6 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-sm">
            Thank you. Your inquiry has been recorded for our trade operations desk.
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setContactSubmitted(true);
              notify('Inquiry received.', 'success');
            }}
            className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <input required placeholder="Your Name" className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input required type="email" placeholder="Business Email" className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <textarea required rows={4} placeholder="How can our enterprise trade team assist you?" className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <button type="submit" className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
              Send Message
            </button>
          </form>
        )}
      </div>
    );
  }

  const staticContent: Record<string, { title: string; body: string[] }> = {
    about: {
      title: 'About TradeBridge Global',
      body: [
        'TradeBridge Global is an end-to-end B2B international trade platform engineered to unify supplier discovery, RFQ negotiations, compliant document drafting, logistics booking, customs clearance coordination, and financial tracking.',
        'Companies can operate across multiple roles—Importer, Exporter, Manufacturer, Supplier, Logistics Company, Customs Broker, and Inspection Agency—under a single verified entity with granular team permissions.',
      ],
    },
    help: {
      title: 'Help Center & Compliance Standards',
      body: [
        'Verification: Upload business registration documents, Tax ID, GSTIN, or IEC inside Workspace -> Company & Verification. Sensitive documents are stored privately and never exposed publicly.',
        'Trade Documentation: User-generated Commercial Invoices, Proforma Invoices, and Packing Lists are clearly marked as user drafts. Official Bills of Lading, Air Waybills, and government certificates must be issued by licensed carriers or authorities.',
        'Developer API Docs: Interactive OpenAPI documentation is available at /api/docs.',
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      body: [
        'TradeBridge Global collects only business profile, trade transaction, and compliance information necessary to operate B2B workflows.',
        'Private verification records (Tax ID, GSTIN, IEC, incorporation files) and private conversation attachments are strictly access-controlled to authorized company members and compliance administrators.',
        'Directory removal or correction requests can be submitted directly from the Business Directory.',
      ],
    },
    terms: {
      title: 'Terms and Conditions',
      body: [
        'TradeBridge Global provides digital trade workflow tools, marketplace discovery, and document drafting utilities. TradeBridge Global does not hold customer escrow funds, act as a licensed customs broker, or issue sovereign government clearances.',
        'Users must provide truthful company registration details and comply with applicable export controls, customs tariffs, and anti-fraud rules.',
      ],
    },
  };

  const info = staticContent[page] || staticContent.about;
  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-5">
      <h1 className="text-3xl font-bold text-slate-900 dark:text-white font-display">{info.title}</h1>
      <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        {info.body.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </div>
  );
};

const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="text-center py-8 space-y-3">
    <div className="text-sm font-semibold text-slate-900 dark:text-white">{title}</div>
    <p className="text-xs text-slate-500 max-w-md mx-auto">{description}</p>
    <button
      type="button"
      onClick={onAction}
      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
    >
      {actionLabel}
    </button>
  </div>
);
