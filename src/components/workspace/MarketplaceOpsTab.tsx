import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Send, Paperclip, ShieldAlert, CheckCircle2, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  CategoryRecord,
  ConversationRecord,
  MessageRecord,
  ProductRecord,
  QuotationRecord,
  RFQRecord,
} from '../../types/trade';

export const ProductsManager: React.FC = () => {
  const { company, apiFetch, notify } = useAuth();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [showForm, setShowForm] = useState(false);

  // Form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Industrial Machinery & Equipment');
  const [hsCode, setHsCode] = useState('');
  const [moq, setMoq] = useState(100);
  const [moqUnit, setMoqUnit] = useState('Units');
  const [pricePerUnit, setPricePerUnit] = useState(25);
  const [currency, setCurrency] = useState('USD');
  const [countryOfOrigin, setCountryOfOrigin] = useState(company?.registrationCountry || 'India');
  const [leadTimeDays, setLeadTimeDays] = useState(14);
  const [packagingInfo, setPackagingInfo] = useState('Export seaworthy cartons / pallets');
  const [certifications, setCertifications] = useState('ISO 9001');
  const [tradeTerms, setTradeTerms] = useState('FOB, CIF');
  const [sampleAvailable, setSampleAvailable] = useState(true);

  const load = async () => {
    if (!company) return;
    const [pRes, cRes] = await Promise.all([
      apiFetch<{ products: ProductRecord[] }>(`/api/marketplace/products?companyId=${company.id}&includeUnpublished=true`),
      apiFetch<{ categories: CategoryRecord[] }>('/api/marketplace/categories'),
    ]);
    setProducts(pRes.products || []);
    setCategories(cRes.categories || []);
  };

  useEffect(() => {
    load();
  }, [company?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/marketplace/products', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          category,
          hsCode,
          moq: Number(moq),
          moqUnit,
          pricePerUnit: Number(pricePerUnit),
          currency,
          countryOfOrigin,
          leadTimeDays: Number(leadTimeDays),
          packagingInfo,
          sampleAvailable,
          certifications: certifications.split(',').map((s) => s.trim()).filter(Boolean),
          preferredTradeTerms: tradeTerms.split(',').map((s) => s.trim()).filter(Boolean),
          deliveryCountries: ['Worldwide'],
          published: true,
        }),
      });
      notify('Product published to global marketplace.', 'success');
      setShowForm(false);
      setTitle('');
      setDescription('');
      setHsCode('');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const togglePublish = async (p: ProductRecord) => {
    await apiFetch(`/api/marketplace/products/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ published: !p.published }),
    });
    load();
  };

  const removeProduct = async (id: string) => {
    await apiFetch(`/api/marketplace/products/${id}`, { method: 'DELETE' });
    notify('Product deleted.', 'info');
    load();
  };

  if (!company) {
    return <div className="p-6 text-sm text-slate-500">Complete your company registration in Company Profile first to publish products.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Product Catalog Management</h2>
          <p className="text-xs text-slate-500">Publish exportable products with HS codes, MOQ, certifications, and Incoterms.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'Close Form' : 'Add Product'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input required placeholder="Product Title *" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
              {categories.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
            <input required placeholder="HS Code (e.g. 73072100) *" value={hsCode} onChange={(e) => setHsCode(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
            <input required placeholder="Country of Origin *" value={countryOfOrigin} onChange={(e) => setCountryOfOrigin(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <div className="flex gap-2">
              <input type="number" required placeholder="MOQ" value={moq} onChange={(e) => setMoq(Number(e.target.value))} className="w-1/2 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
              <input placeholder="Unit (Pieces, MT)" value={moqUnit} onChange={(e) => setMoqUnit(e.target.value)} className="w-1/2 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            </div>
            <div className="flex gap-2">
              <input type="number" step="0.01" required placeholder="Price / Unit" value={pricePerUnit} onChange={(e) => setPricePerUnit(Number(e.target.value))} className="w-2/3 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
              <input placeholder="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-1/3 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            </div>
            <input placeholder="Certifications (comma-separated)" value={certifications} onChange={(e) => setCertifications(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input placeholder="Preferred Trade Terms (FOB, CIF...)" value={tradeTerms} onChange={(e) => setTradeTerms(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          </div>
          <textarea required rows={3} placeholder="Technical specifications & product description *" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={sampleAvailable} onChange={(e) => setSampleAvailable(e.target.checked)} />
              Samples available
            </label>
            <button type="submit" className="px-5 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
              Publish Listing
            </button>
          </div>
        </form>
      )}

      {products.length === 0 ? (
        <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
          No products published under {company.name} yet. Click "Add Product" to list your first export product.
        </div>
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">HS Code</th>
                <th className="py-3 px-4 text-right">Price</th>
                <th className="py-3 px-4 text-right">MOQ</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{p.title}</td>
                  <td className="py-3 px-4 font-mono text-xs">{p.hsCode}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{p.currency} {p.pricePerUnit}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{p.moq} {p.moqUnit}</td>
                  <td className="py-3 px-4 text-xs">{p.published ? 'Published' : 'Draft'}</td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button onClick={() => togglePublish(p)} className="text-xs text-teal-700 dark:text-teal-400 hover:underline cursor-pointer">
                      {p.published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button onClick={() => removeProduct(p.id)} className="text-xs text-rose-600 hover:underline cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const RFQsWorkspace: React.FC<{ onOrderCreated: () => void }> = ({ onOrderCreated }) => {
  const { company, apiFetch, notify } = useAuth();
  const [rfqs, setRfqs] = useState<RFQRecord[]>([]);
  const [selectedRfq, setSelectedRfq] = useState<RFQRecord | null>(null);
  const [quotes, setQuotes] = useState<QuotationRecord[]>([]);
  const [showNewRfq, setShowNewRfq] = useState(false);

  // New RFQ fields
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Metals, Alloys & Minerals');
  const [specifications, setSpecifications] = useState('');
  const [requiredQuantity, setRequiredQuantity] = useState(500);
  const [unit, setUnit] = useState('Units');
  const [budget, setBudget] = useState(15000);
  const [currency, setCurrency] = useState('USD');
  const [destinationCountry, setDestinationCountry] = useState('');
  const [deliveryDeadline, setDeliveryDeadline] = useState(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [preferredTradeTerms, setPreferredTradeTerms] = useState('CIF');

  // Quote submission fields
  const [qUnitPrice, setQUnitPrice] = useState(22);
  const [qMoq, setQMoq] = useState(100);
  const [qLeadDays, setQLeadDays] = useState(15);
  const [qTerms, setQTerms] = useState('FOB');
  const [qNotes, setQNotes] = useState('');

  const loadRfqs = async () => {
    const res = await apiFetch<{ rfqs: RFQRecord[] }>('/api/marketplace/rfqs');
    setRfqs(res.rfqs || []);
  };

  useEffect(() => {
    loadRfqs();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const selectRfq = async (r: RFQRecord) => {
    setSelectedRfq(r);
    try {
      const res = await apiFetch<{ quotations: QuotationRecord[] }>(`/api/marketplace/rfqs/${r.id}/quotations`);
      setQuotes(res.quotations || []);
    } catch {
      setQuotes([]);
    }
  };

  const createRfq = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/marketplace/rfqs', {
        method: 'POST',
        body: JSON.stringify({
          productName,
          category,
          specifications,
          requiredQuantity: Number(requiredQuantity),
          unit,
          budget: Number(budget),
          currency,
          destinationCountry,
          deliveryDeadline,
          preferredTradeTerms,
        }),
      });
      notify('Buying requirement (RFQ) published.', 'success');
      setShowNewRfq(false);
      setProductName('');
      setSpecifications('');
      loadRfqs();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const submitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRfq) return;
    try {
      await apiFetch(`/api/marketplace/rfqs/${selectedRfq.id}/quotations`, {
        method: 'POST',
        body: JSON.stringify({
          unitPrice: Number(qUnitPrice),
          currency: selectedRfq.currency,
          moq: Number(qMoq),
          leadTimeDays: Number(qLeadDays),
          tradeTerms: qTerms,
          validityDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
          notes: qNotes,
        }),
      });
      notify('Quotation submitted to buyer.', 'success');
      setQNotes('');
      selectRfq(selectedRfq);
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const acceptQuote = async (quoteId: string) => {
    try {
      const res = await apiFetch<{ order: { orderNumber: string } }>(`/api/marketplace/quotations/${quoteId}/accept`, {
        method: 'POST',
        body: JSON.stringify({ paymentTerms: '30% Advance, 70% Against BL Copy' }),
      });
      notify(`Quotation accepted! Order ${res.order.orderNumber} created.`, 'success');
      loadRfqs();
      onOrderCreated();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">RFQs & Quotation Comparison</h2>
          <p className="text-xs text-slate-500">Publish buying requirements, submit supplier quotes, negotiate, and convert accepted quotes into orders.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewRfq((v) => !v)}
          className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg cursor-pointer"
        >
          {showNewRfq ? 'Close Form' : '+ Create RFQ'}
        </button>
      </div>

      {showNewRfq && (
        <form onSubmit={createRfq} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input required placeholder="Product Name *" value={productName} onChange={(e) => setProductName(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input required placeholder="Category *" value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input required placeholder="Destination Country *" value={destinationCountry} onChange={(e) => setDestinationCountry(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input type="number" required placeholder="Quantity" value={requiredQuantity} onChange={(e) => setRequiredQuantity(Number(e.target.value))} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
            <input placeholder="Unit (MT, Units)" value={unit} onChange={(e) => setUnit(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <div className="flex gap-2">
              <input type="number" required placeholder="Budget" value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="w-2/3 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
              <input placeholder="USD" value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-1/3 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            </div>
            <input type="date" value={deliveryDeadline} onChange={(e) => setDeliveryDeadline(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input placeholder="Preferred Incoterms (FOB/CIF)" value={preferredTradeTerms} onChange={(e) => setPreferredTradeTerms(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          </div>
          <textarea required rows={3} placeholder="Detailed technical specifications, tolerances, and packaging requirements *" value={specifications} onChange={(e) => setSpecifications(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <button type="submit" className="px-5 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
            Publish RFQ
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          {rfqs.length === 0 ? (
            <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-sm text-slate-500">
              No RFQs published yet.
            </div>
          ) : (
            rfqs.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => selectRfq(r)}
                className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  selectedRfq?.id === r.id
                    ? 'border-teal-600 bg-teal-50/40 dark:bg-teal-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E33]'
                }`}
              >
                <div className="flex justify-between text-xs text-slate-500">
                  <span>{r.buyerCompanyName}</span>
                  <span>{r.status}</span>
                </div>
                <div className="font-semibold text-sm text-slate-900 dark:text-white mt-1">{r.productName}</div>
                <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {r.requiredQuantity} {r.unit} · Budget {r.currency} {r.budget.toLocaleString()} · {r.destinationCountry}
                </div>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          {!selectedRfq ? (
            <div className="text-sm text-slate-500 py-10 text-center">Select an RFQ on the left to inspect specifications, compare quotations, or submit an offer.</div>
          ) : (
            <div className="space-y-6">
              <div>
                <div className="text-xs text-slate-500">{selectedRfq.category} · {selectedRfq.preferredTradeTerms} · Deadline {selectedRfq.deliveryDeadline}</div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">{selectedRfq.productName}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">{selectedRfq.specifications}</p>
              </div>

              {/* Submit Quote if not the buyer */}
              {company && selectedRfq.buyerCompanyId !== company.id && selectedRfq.status === 'Open' && (
                <form onSubmit={submitQuote} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">Submit Supplier Quotation</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input type="number" step="0.01" required placeholder="Unit Price" value={qUnitPrice} onChange={(e) => setQUnitPrice(Number(e.target.value))} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                    <input type="number" required placeholder="MOQ" value={qMoq} onChange={(e) => setQMoq(Number(e.target.value))} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                    <input type="number" required placeholder="Lead Days" value={qLeadDays} onChange={(e) => setQLeadDays(Number(e.target.value))} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                    <input required placeholder="Incoterms" value={qTerms} onChange={(e) => setQTerms(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                  </div>
                  <input placeholder="Commercial terms & notes..." value={qNotes} onChange={(e) => setQNotes(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                  <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
                    Submit Quotation
                  </button>
                </form>
              )}

              {/* Quotations Comparison Table */}
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Received Quotations ({quotes.length})</div>
                {quotes.length === 0 ? (
                  <p className="text-xs text-slate-500">No quotations received yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                    {quotes.map((q) => (
                      <div key={q.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{q.sellerCompanyName}</div>
                          <div className="text-slate-500 font-mono tabular-nums mt-0.5">
                            {q.currency} {q.unitPrice}/unit · Total {q.currency} {q.totalPrice.toLocaleString()} · {q.leadTimeDays}d · {q.tradeTerms} · {q.status}
                          </div>
                          {q.notes && <div className="text-slate-500 mt-1">{q.notes}</div>}
                        </div>
                        <div className="flex items-center gap-2">
                          {company?.id === selectedRfq.buyerCompanyId && q.status !== 'Accepted' && q.status !== 'Rejected' && (
                            <>
                              <button
                                onClick={() => acceptQuote(q.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Accept & Create Order
                              </button>
                              <button
                                onClick={async () => {
                                  await apiFetch(`/api/marketplace/quotations/${q.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: 'Shortlisted' }),
                                  });
                                  selectRfq(selectedRfq);
                                }}
                                className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                              >
                                Shortlist
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const MessagingInbox: React.FC = () => {
  const { user, socket, onlineUserIds, apiFetch, notify } = useAuth();
  const [conversations, setConversations] = useState<Array<ConversationRecord & { unreadCount?: number }>>([]);
  const [activeConv, setActiveConv] = useState<ConversationRecord | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [msgText, setMsgText] = useState('');
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadConversations = async () => {
    const res = await apiFetch<{ conversations: Array<ConversationRecord & { unreadCount?: number }> }>(
      `/api/messaging/conversations?q=${encodeURIComponent(searchQ)}`
    );
    setConversations(res.conversations || []);
  };

  useEffect(() => {
    loadConversations();
  }, [searchQ]); // eslint-disable-line react-hooks/exhaustive-deps

  const openConversation = async (conv: ConversationRecord) => {
    setActiveConv(conv);
    const res = await apiFetch<{ messages: MessageRecord[] }>(`/api/messaging/conversations/${conv.id}/messages`);
    setMessages(res.messages || []);
    if (socket) {
      socket.emit('conversation:join', conv.id);
    }
    await apiFetch(`/api/messaging/conversations/${conv.id}/read`, { method: 'POST' });
    loadConversations();
  };

  useEffect(() => {
    if (!socket) return;
    const onNewMsg = (msg: MessageRecord) => {
      if (activeConv && msg.conversationId === activeConv.id) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      loadConversations();
    };
    const onTyping = (p: { conversationId: string; userId: string; name: string; isTyping: boolean }) => {
      if (activeConv && p.conversationId === activeConv.id && p.userId !== user?.id) {
        setTypingUser(p.isTyping ? p.name : null);
      }
    };
    socket.on('message:new', onNewMsg);
    socket.on('typing:update', onTyping);
    return () => {
      socket.off('message:new', onNewMsg);
      socket.off('typing:update', onTyping);
    };
  }, [socket, activeConv?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || (!msgText.trim() && !file)) return;
    try {
      const form = new FormData();
      form.append('body', msgText.trim());
      if (file) form.append('attachment', file);

      const res = await apiFetch<{ message: MessageRecord }>(`/api/messaging/conversations/${activeConv.id}/messages`, {
        method: 'POST',
        body: form,
      });
      setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      setMsgText('');
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      socket?.emit('typing:stop', { conversationId: activeConv.id });
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const toggleBlock = async () => {
    if (!activeConv) return;
    const res = await apiFetch<{ conversation: ConversationRecord }>(`/api/messaging/conversations/${activeConv.id}/block`, {
      method: 'POST',
    });
    setActiveConv(res.conversation);
    notify('Conversation block status updated.', 'info');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[640px] bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="lg:col-span-4 border-r border-slate-200 dark:border-slate-800 flex flex-col">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {conversations.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 text-center">No active conversations yet. Send a product enquiry or message a partner to begin.</div>
          ) : (
            conversations.map((c) => {
              const otherOnline = c.participantUserIds.some((uid) => uid !== user?.id && onlineUserIds.includes(uid));
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => openConversation(c)}
                  className={`w-full text-left p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer ${
                    activeConv?.id === c.id ? 'bg-slate-100 dark:bg-slate-800/70' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{c.subject}</span>
                    {c.unreadCount ? (
                      <span className="text-xs font-mono font-bold text-teal-700 dark:text-teal-400">{c.unreadCount}</span>
                    ) : null}
                  </div>
                  <div className="text-xs text-slate-500 truncate mt-1">{c.lastMessagePreview}</div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {otherOnline ? 'Online now' : 'Offline'} · {c.contextType || 'general'}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="lg:col-span-8 flex flex-col">
        {!activeConv ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500">Select a conversation to view real-time messages.</div>
        ) : (
          <>
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-sm text-slate-900 dark:text-white">{activeConv.subject}</div>
                <div className="text-xs text-slate-500">{typingUser ? `${typingUser} is typing...` : `Context: ${activeConv.contextType || 'general'}`}</div>
              </div>
              <button onClick={toggleBlock} className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline cursor-pointer">
                <ShieldAlert className="w-3.5 h-3.5" />
                {activeConv.blockedByCompanyIds.length > 0 ? 'Unblock' : 'Block'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {messages.map((m) => {
                const mine = m.senderUserId === user?.id;
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-md rounded-xl px-4 py-2.5 text-sm ${
                        mine ? 'bg-[#0F172A] dark:bg-teal-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      <div className="text-[11px] opacity-75 mb-1">{m.senderName}</div>
                      <div>{m.body}</div>
                      {m.attachment && (
                        <div className="text-xs underline mt-1">Attachment: {m.attachment.name}</div>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1 font-mono">
                      {new Date(m.createdAt).toLocaleTimeString()} · {m.readByUserIds.length > 1 ? 'Read' : 'Sent'}
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={sendMessage} className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
                id="chat-attach"
              />
              <label htmlFor="chat-attach" className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800" title="Attach file">
                <Paperclip className="w-4 h-4" />
              </label>
              <input
                type="text"
                value={msgText}
                onChange={(e) => {
                  setMsgText(e.target.value);
                  socket?.emit('typing:start', { conversationId: activeConv.id, name: user?.fullName || 'Partner' });
                }}
                placeholder={file ? `Attached: ${file.name}` : 'Write a message...'}
                className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
