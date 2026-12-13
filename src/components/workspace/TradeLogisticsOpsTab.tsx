import React, { useEffect, useState } from 'react';
import { Download, Plus, Ship, FileCheck2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  BookingRecord,
  CustomsRequestRecord,
  DocumentCategory,
  DocumentRecord,
  FreightQuotationRecord,
  LogisticsServiceRecord,
  OrderRecord,
  OrderStatus,
  ShipmentRecord,
  TrackingEventRecord,
} from '../../types/trade';

const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'Order Confirmed',
  'Documentation',
  'Logistics Booked',
  'Customs Clearance',
  'In Transit',
  'Delivered',
  'Completed',
  'Delayed',
  'Disputed',
  'Cancelled',
];

export const OrdersManager: React.FC = () => {
  const { apiFetch, notify } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('Documentation');
  const [statusNote, setStatusNote] = useState('');

  const load = async () => {
    const res = await apiFetch<{ orders: OrderRecord[] }>('/api/operations/orders');
    setOrders(res.orders || []);
  };

  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const updateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    try {
      const res = await apiFetch<{ order: OrderRecord }>(`/api/operations/orders/${selectedOrder.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, note: statusNote }),
      });
      setSelectedOrder(res.order);
      setStatusNote('');
      notify(`Order updated to ${nextStatus}`, 'success');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Import & Export Order Management</h2>
        <p className="text-xs text-slate-500">Full order workflow with immutable status history and audit trail.</p>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
          No trade orders yet. Accept an RFQ quotation to generate your first confirmed trade order.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            {orders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSelectedOrder(o)}
                className={`w-full text-left p-4 rounded-xl border cursor-pointer ${
                  selectedOrder?.id === o.id
                    ? 'border-teal-600 bg-teal-50/40 dark:bg-teal-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E33]'
                }`}
              >
                <div className="flex justify-between text-xs text-slate-500 font-mono">
                  <span>{o.orderNumber}</span>
                  <span className="font-semibold text-teal-700 dark:text-teal-400">{o.status}</span>
                </div>
                <div className="font-semibold text-sm text-slate-900 dark:text-white mt-1">
                  {o.sellerCompanyName} → {o.buyerCompanyName}
                </div>
                <div className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                  {o.currency} {o.totalAmount.toLocaleString()} · {o.tradeTerms} · {o.destinationCountry}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
            {!selectedOrder ? (
              <div className="text-sm text-slate-500 text-center py-10">Select an order to manage milestones and view audit history.</div>
            ) : (
              <>
                <div className="flex flex-wrap justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <div className="text-xs font-mono text-slate-500">{selectedOrder.orderNumber}</div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{selectedOrder.items[0]?.title}</h3>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Order Total ({selectedOrder.tradeTerms})</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                      {selectedOrder.currency} {selectedOrder.totalAmount.toLocaleString()}
                    </div>
                  </div>
                </div>

                <form onSubmit={updateStatus} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="text-xs font-semibold">Advance / Update Order Status</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value as OrderStatus)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                      {ORDER_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <input placeholder="Milestone note..." value={statusNote} onChange={(e) => setStatusNote(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                  </div>
                  <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
                    Record Status Change
                  </button>
                </form>

                <div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">Order Audit Timeline</div>
                  <div className="space-y-3 border-l border-slate-200 dark:border-slate-700 pl-4">
                    {selectedOrder.history.map((h, i) => (
                      <div key={i} className="text-xs">
                        <div className="font-semibold text-slate-900 dark:text-white">{h.status}</div>
                        <div className="text-slate-500">{h.note}</div>
                        <div className="text-[11px] font-mono text-slate-400">{new Date(h.timestamp).toLocaleString()}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const DocumentsStudio: React.FC = () => {
  const { accessToken, company, apiFetch, notify } = useAuth();
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [category, setCategory] = useState<DocumentCategory>('Commercial Invoice');
  const [title, setTitle] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [hsCode, setHsCode] = useState('');
  const [qty, setQty] = useState(100);
  const [unitPrice, setUnitPrice] = useState(25);
  const [currency, setCurrency] = useState('USD');
  const [tradeTerms, setTradeTerms] = useState('FOB');
  const [issuerName, setIssuerName] = useState('');
  const [extFile, setExtFile] = useState<File | null>(null);

  const load = async () => {
    const res = await apiFetch<{ documents: DocumentRecord[] }>('/api/operations/documents');
    setDocs(res.documents || []);
  };

  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const createDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const form = new FormData();
      form.append('category', category);
      form.append('title', title || `${category} - ${itemTitle || 'Trade Record'}`);
      if (issuerName) form.append('issuerName', issuerName);
      if (extFile) form.append('file', extFile);
      form.append(
        'payload',
        JSON.stringify({
          sellerName: company?.name || 'Seller',
          buyerName: buyerName || 'Buyer',
          tradeTerms,
          currency,
          items: [{ title: itemTitle || 'Goods', hsCode, quantity: qty, unitPrice, total: qty * unitPrice }],
          totalAmount: qty * unitPrice,
        })
      );

      await apiFetch('/api/operations/documents', { method: 'POST', body: form });
      notify('Trade document saved.', 'success');
      setTitle('');
      setExtFile(null);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const downloadPdf = async (doc: DocumentRecord) => {
    try {
      const res = await fetch(`/api/operations/documents/${doc.id}/pdf`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error('Unable to download PDF');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.documentNumber}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Trade Documentation & PDF Studio</h2>
        <p className="text-xs text-slate-500">
          Generate downloadable PDF trade drafts (Commercial Invoice, Packing List, PO, Contracts) or store externally issued carrier/government certificates.
        </p>
      </div>

      <form onSubmit={createDocument} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <select value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
            <optgroup label="User-Generated Drafts (PDFKit)">
              <option value="Commercial Invoice">Commercial Invoice</option>
              <option value="Proforma Invoice">Proforma Invoice</option>
              <option value="Packing List">Packing List</option>
              <option value="Purchase Order">Purchase Order</option>
              <option value="Sales Contract Draft">Sales Contract Draft</option>
              <option value="Quotation">Quotation</option>
              <option value="Shipping Instructions Draft">Shipping Instructions Draft</option>
              <option value="Delivery Note">Delivery Note</option>
              <option value="Expense Report">Expense Report</option>
              <option value="Trade Transaction Summary">Trade Transaction Summary</option>
            </optgroup>
            <optgroup label="Externally Issued Carrier / Official Docs">
              <option value="Bill of Lading">Bill of Lading (Carrier Issued)</option>
              <option value="Air Waybill">Air Waybill (Carrier Issued)</option>
              <option value="Certificate of Origin">Certificate of Origin (Chamber Issued)</option>
              <option value="Inspection Certificate">Inspection Certificate</option>
              <option value="Insurance Certificate">Insurance Certificate</option>
              <option value="Customs Declaration">Customs Declaration</option>
            </optgroup>
          </select>
          <input placeholder="Document Title" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <input placeholder="Counterparty / Buyer Name" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <input placeholder="Goods / Item Summary" value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <input placeholder="HS Code" value={hsCode} onChange={(e) => setHsCode(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
          <div className="flex gap-2">
            <input type="number" placeholder="Qty" value={qty} onChange={(e) => setQty(Number(e.target.value))} className="w-1/2 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
            <input type="number" step="0.01" placeholder="Price" value={unitPrice} onChange={(e) => setUnitPrice(Number(e.target.value))} className="w-1/2 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
          </div>
          <input placeholder="Currency (USD)" value={currency} onChange={(e) => setCurrency(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <input placeholder="Incoterms (FOB/CIF)" value={tradeTerms} onChange={(e) => setTradeTerms(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          <input type="file" onChange={(e) => setExtFile(e.target.files?.[0] || null)} className="text-xs py-1.5" />
        </div>
        {['Bill of Lading', 'Air Waybill', 'Certificate of Origin', 'Inspection Certificate', 'Insurance Certificate', 'Customs Declaration'].includes(category) && (
          <input placeholder="Issuing Carrier / Chamber / Authority Name *" value={issuerName} onChange={(e) => setIssuerName(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
        )}
        <button type="submit" className="px-5 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
          Save & Generate Document
        </button>
      </form>

      <div className="overflow-x-auto bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900 text-xs text-slate-500">
            <tr>
              <th className="py-3 px-4">Doc No.</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Classification</th>
              <th className="py-3 px-4">Title</th>
              <th className="py-3 px-4 text-right">PDF / File</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {docs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-xs text-slate-500">No trade documents stored yet.</td>
              </tr>
            ) : (
              docs.map((d) => (
                <tr key={d.id}>
                  <td className="py-3 px-4 font-mono text-xs">{d.documentNumber}</td>
                  <td className="py-3 px-4 font-medium">{d.category}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">
                    {d.issuanceType === 'user_draft' ? 'User-Generated Draft' : `Externally Issued (${d.issuerName || 'Recorded'})`}
                  </td>
                  <td className="py-3 px-4 text-xs">{d.title}</td>
                  <td className="py-3 px-4 text-right">
                    <button onClick={() => downloadPdf(d)} className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer">
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const LogisticsAndTrackingWorkspace: React.FC = () => {
  const { user, company, apiFetch, notify } = useAuth();
  const [services, setServices] = useState<LogisticsServiceRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [shipments, setShipments] = useState<ShipmentRecord[]>([]);
  const [selectedBooking, setSelectedBooking] = useState<BookingRecord | null>(null);
  const [freightQuotes, setFreightQuotes] = useState<FreightQuotationRecord[]>([]);
  const [selectedShipment, setSelectedShipment] = useState<ShipmentRecord | null>(null);
  const [trackingEvents, setTrackingEvents] = useState<TrackingEventRecord[]>([]);

  // New Booking
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [weightKg, setWeightKg] = useState(4500);
  const [dimensionsCm, setDimensionsCm] = useState('120x100x110');
  const [cargoType, setCargoType] = useState('Palletized Industrial Goods');
  const [containerType, setContainerType] = useState('20ft Standard');
  const [shipmentDate, setShipmentDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));

  // New Logistics Quote
  const [fqPrice, setFqPrice] = useState(1850);
  const [fqDays, setFqDays] = useState(22);
  const [fqCond, setFqCond] = useState('Port-to-port ocean freight excl. destination customs');

  // Tracking Update
  const [trkLoc, setTrkLoc] = useState('');
  const [trkStatus, setTrkStatus] = useState('In Transit');
  const [trkDesc, setTrkDesc] = useState('');

  // New Logistics Service
  const [svcTitle, setSvcTitle] = useState('');
  const [svcType, setSvcType] = useState<LogisticsServiceRecord['serviceType']>('Sea freight');
  const [svcRate, setSvcRate] = useState(120);

  const load = async () => {
    const [sRes, bRes, shpRes] = await Promise.all([
      apiFetch<{ services: LogisticsServiceRecord[] }>('/api/operations/logistics/services'),
      apiFetch<{ bookings: BookingRecord[] }>('/api/operations/logistics/bookings'),
      apiFetch<{ shipments: ShipmentRecord[] }>('/api/operations/shipments'),
    ]);
    setServices(sRes.services || []);
    setBookings(bRes.bookings || []);
    setShipments(shpRes.shipments || []);
  };

  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const selectBooking = async (b: BookingRecord) => {
    setSelectedBooking(b);
    const res = await apiFetch<{ quotes: FreightQuotationRecord[] }>(`/api/operations/logistics/bookings/${b.id}/quotes`);
    setFreightQuotes(res.quotes || []);
  };

  const selectShipment = async (s: ShipmentRecord) => {
    setSelectedShipment(s);
    const res = await apiFetch<{ events: TrackingEventRecord[] }>(`/api/operations/shipments/${s.id}/events`);
    setTrackingEvents(res.events || []);
  };

  const createBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/operations/logistics/bookings', {
        method: 'POST',
        body: JSON.stringify({
          origin,
          destination,
          cargoWeightKg: Number(weightKg),
          dimensionsCm,
          cargoType,
          containerType,
          shipmentDate,
        }),
      });
      notify('Shipping request posted to logistics partners.', 'success');
      setOrigin('');
      setDestination('');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const submitFreightQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBooking) return;
    try {
      await apiFetch(`/api/operations/logistics/bookings/${selectedBooking.id}/quotes`, {
        method: 'POST',
        body: JSON.stringify({
          price: Number(fqPrice),
          currency: 'USD',
          estimatedTransitDays: Number(fqDays),
          serviceConditions: fqCond,
          validUntil: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
        }),
      });
      notify('Freight quotation submitted.', 'success');
      selectBooking(selectedBooking);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const acceptFreightQuote = async (quoteId: string) => {
    try {
      const res = await apiFetch<{ shipment: ShipmentRecord }>(`/api/operations/logistics/freight-quotes/${quoteId}/accept`, {
        method: 'POST',
      });
      notify(`Booking confirmed! Shipment ${res.shipment.referenceNumber} created.`, 'success');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const postTrackingUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShipment) return;
    try {
      await apiFetch(`/api/operations/shipments/${selectedShipment.id}/events`, {
        method: 'POST',
        body: JSON.stringify({
          location: trkLoc,
          status: trkStatus,
          description: trkDesc,
        }),
      });
      notify('Tracking milestone recorded.', 'success');
      setTrkLoc('');
      setTrkDesc('');
      selectShipment(selectedShipment);
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const publishLogisticsService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/operations/logistics/services', {
        method: 'POST',
        body: JSON.stringify({
          serviceType: svcType,
          title: svcTitle,
          originRegions: ['Asia', 'Europe'],
          destinationRegions: ['Worldwide'],
          transitTimeRange: '14-28 days',
          baseRateUsd: Number(svcRate),
          description: `${svcType} operated by ${company?.name}`,
        }),
      });
      notify('Logistics service profile published.', 'success');
      setSvcTitle('');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Logistics Bookings & Shipment Tracking</h2>
        <p className="text-xs text-slate-500">
          Request freight quotations, compare carriers, confirm container bookings, and monitor tracking timelines with explicit source & update timestamps.
        </p>
      </div>

      {/* Create Shipping Request */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={createBooking} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-teal-600" />
            Request Freight & Shipping Quote
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Origin Port / City *" value={origin} onChange={(e) => setOrigin(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input required placeholder="Destination Port / City *" value={destination} onChange={(e) => setDestination(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input type="number" required placeholder="Weight (kg)" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
            <input required placeholder="Container (20ft FCL / LCL / Air)" value={containerType} onChange={(e) => setContainerType(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input required placeholder="Cargo Type" value={cargoType} onChange={(e) => setCargoType(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input type="date" value={shipmentDate} onChange={(e) => setShipmentDate(e.target.value)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          </div>
          <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
            Publish Freight Request
          </button>
        </form>

        {(user?.role === 'logistics_company' || user?.role === 'super_admin') && (
          <form onSubmit={publishLogisticsService} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Ship className="w-4 h-4 text-teal-600" />
              Publish Verified Logistics Service Profile ({services.length} active)
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select value={svcType} onChange={(e) => setSvcType(e.target.value as any)} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                <option value="Sea freight">Sea freight</option>
                <option value="Air freight">Air freight</option>
                <option value="Road transportation">Road transportation</option>
                <option value="Rail transportation">Rail transportation</option>
                <option value="Freight forwarding">Freight forwarding</option>
                <option value="Warehousing">Warehousing</option>
                <option value="Container transportation">Container transportation</option>
                <option value="Door-to-door delivery">Door-to-door delivery</option>
              </select>
              <input type="number" required placeholder="Base Rate USD" value={svcRate} onChange={(e) => setSvcRate(Number(e.target.value))} className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
            </div>
            <input required placeholder="Service Lane Title (e.g. Nhava Sheva to Rotterdam FCL)" value={svcTitle} onChange={(e) => setSvcTitle(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-teal-600 rounded-lg cursor-pointer">
              Publish Service
            </button>
          </form>
        )}
      </div>

      {/* Bookings & Quotes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-2">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Freight Requests & Bookings ({bookings.length})</div>
          {bookings.length === 0 ? (
            <div className="p-5 bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">No shipping requests yet.</div>
          ) : (
            bookings.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => selectBooking(b)}
                className={`w-full text-left p-3.5 rounded-xl border cursor-pointer ${
                  selectedBooking?.id === b.id ? 'border-teal-600 bg-teal-50/40 dark:bg-teal-950/20' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1E33]'
                }`}
              >
                <div className="flex justify-between text-xs text-slate-500">
                  <span>{b.containerType} · {b.cargoWeightKg} kg</span>
                  <span className="font-semibold text-teal-700 dark:text-teal-400">{b.status}</span>
                </div>
                <div className="font-semibold text-sm text-slate-900 dark:text-white mt-1">{b.origin} → {b.destination}</div>
                <div className="text-xs text-slate-500 mt-0.5">{b.requesterCompanyName} · Ship {b.shipmentDate}</div>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          {!selectedBooking ? (
            <div className="text-xs text-slate-500 py-8 text-center">Select a booking request to compare or submit freight quotations.</div>
          ) : (
            <>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {selectedBooking.origin} → {selectedBooking.destination} ({selectedBooking.status})
              </div>
              {(user?.role === 'logistics_company' || user?.role === 'super_admin') && selectedBooking.status !== 'Confirmed' && (
                <form onSubmit={submitFreightQuote} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-semibold">Submit Freight Quotation</div>
                  <div className="grid grid-cols-3 gap-2">
                    <input type="number" required placeholder="Price USD" value={fqPrice} onChange={(e) => setFqPrice(Number(e.target.value))} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                    <input type="number" required placeholder="Transit Days" value={fqDays} onChange={(e) => setFqDays(Number(e.target.value))} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                    <input placeholder="Conditions" value={fqCond} onChange={(e) => setFqCond(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                  </div>
                  <button type="submit" className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">Send Quote</button>
                </form>
              )}
              <div className="space-y-2">
                {freightQuotes.map((fq) => (
                  <div key={fq.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold">{fq.logisticsCompanyName}</div>
                      <div className="text-slate-500 font-mono">{fq.currency} {fq.price} · {fq.estimatedTransitDays} days · {fq.serviceConditions}</div>
                    </div>
                    {company?.id === selectedBooking.requesterCompanyId && fq.status === 'Submitted' && (
                      <button onClick={() => acceptFreightQuote(fq.id)} className="px-3 py-1.5 font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
                        Confirm Booking
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Shipment Tracking */}
      <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="text-sm font-bold text-slate-900 dark:text-white">Shipment Tracking Console ({shipments.length})</div>
        {shipments.length === 0 ? (
          <p className="text-xs text-slate-500">No active shipments yet. Confirm a freight quotation above to create a tracked shipment.</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-2">
              {shipments.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectShipment(s)}
                  className={`w-full text-left p-3.5 rounded-xl border cursor-pointer ${
                    selectedShipment?.id === s.id ? 'border-teal-600 bg-teal-50/40 dark:bg-teal-950/20' : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-bold">{s.referenceNumber}</span>
                    <span className="text-teal-700 dark:text-teal-400">{s.currentStatus}</span>
                  </div>
                  <div className="text-xs font-semibold mt-1">{s.origin} → {s.destination}</div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Source: {s.trackingSource} · Updated {new Date(s.lastSyncedAt).toLocaleString()}
                  </div>
                </button>
              ))}
            </div>
            <div className="lg:col-span-7 space-y-4">
              {selectedShipment ? (
                <>
                  <div className="text-xs text-slate-500">
                    Carrier: <span className="font-semibold text-slate-900 dark:text-white">{selectedShipment.carrierName}</span> · Source: {selectedShipment.trackingSource}
                  </div>
                  <form onSubmit={postTrackingUpdate} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="text-xs font-semibold">Post Authorized Tracking Update</div>
                    <div className="grid grid-cols-3 gap-2">
                      <input required placeholder="Location / Port" value={trkLoc} onChange={(e) => setTrkLoc(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                      <select value={trkStatus} onChange={(e) => setTrkStatus(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                        <option value="Gate In">Gate In</option>
                        <option value="Loaded on Vessel">Loaded on Vessel</option>
                        <option value="In Transit">In Transit</option>
                        <option value="Customs Hold">Customs Hold</option>
                        <option value="Customs Cleared">Customs Cleared</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Delayed">Delayed</option>
                      </select>
                      <input required placeholder="Milestone description" value={trkDesc} onChange={(e) => setTrkDesc(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                    </div>
                    <button type="submit" className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">Add Event</button>
                  </form>
                  <div className="space-y-2 border-l border-slate-200 dark:border-slate-700 pl-4">
                    {trackingEvents.map((ev) => (
                      <div key={ev.id} className="text-xs">
                        <div className="font-semibold">{ev.status} · {ev.location}</div>
                        <div className="text-slate-500">{ev.description}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{new Date(ev.eventTime).toLocaleString()} ({ev.source})</div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-xs text-slate-500 py-8 text-center">Select a shipment to inspect its tracking timeline.</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const CustomsWorkspace: React.FC = () => {
  const { user, apiFetch, notify } = useAuth();
  const [requests, setRequests] = useState<CustomsRequestRecord[]>([]);
  const [country, setCountry] = useState('United States');
  const [portOfEntry, setPortOfEntry] = useState('Los Angeles / Long Beach');
  const [hsCodes, setHsCodes] = useState('73072100');
  const [declaredValue, setDeclaredValue] = useState(25000);

  const load = async () => {
    const res = await apiFetch<{ requests: CustomsRequestRecord[] }>('/api/operations/customs/requests');
    setRequests(res.requests || []);
  };

  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const createRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/operations/customs/requests', {
        method: 'POST',
        body: JSON.stringify({
          country,
          portOfEntry,
          hsCodes: hsCodes.split(',').map((s) => s.trim()).filter(Boolean),
          declaredValue: Number(declaredValue),
          currency: 'USD',
        }),
      });
      notify('Customs clearance request submitted.', 'success');
      load();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const toggleDocUploaded = async (reqItem: CustomsRequestRecord, idx: number) => {
    const nextChecklist = reqItem.checklist.map((item, i) => (i === idx ? { ...item, uploaded: !item.uploaded } : item));
    await apiFetch(`/api/operations/customs/requests/${reqItem.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ checklist: nextChecklist }),
    });
    load();
  };

  const updateClearanceStatus = async (reqId: string, status: CustomsRequestRecord['status']) => {
    await apiFetch(`/api/operations/customs/requests/${reqId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    notify(`Clearance status updated to ${status}.`, 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Customs Clearance Management</h2>
        <p className="text-xs text-slate-500">
          Coordinate checklists and broker quotes. Official customs filings remain with licensed customs brokers and national customs portals.
        </p>
      </div>

      <form onSubmit={createRequest} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Destination Country</label>
          <input required value={country} onChange={(e) => setCountry(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Port of Entry</label>
          <input required value={portOfEntry} onChange={(e) => setPortOfEntry(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">HS Codes</label>
          <input required value={hsCodes} onChange={(e) => setHsCodes(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Declared Value (USD)</label>
          <input type="number" required value={declaredValue} onChange={(e) => setDeclaredValue(Number(e.target.value))} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
        </div>
        <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 rounded-lg cursor-pointer">
          Request Clearance
        </button>
      </form>

      <div className="space-y-4">
        {requests.length === 0 ? (
          <div className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
            No customs clearance requests created yet.
          </div>
        ) : (
          requests.map((r) => (
            <div key={r.id} className="bg-white dark:bg-[#0F1E33] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                    <FileCheck2 className="w-4 h-4 text-teal-600" />
                    {r.country} — {r.portOfEntry}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 font-mono">
                    {r.clientCompanyName} · HS: {r.hsCodes.join(', ')} · Value: {r.currency} {r.declaredValue.toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">{r.status}</span>
                  {(user?.role === 'customs_broker' || user?.role === 'super_admin') && (
                    <select
                      value={r.status}
                      onChange={(e) => updateClearanceStatus(r.id, e.target.value as any)}
                      className="px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="Requested">Requested</option>
                      <option value="Quoted">Quoted</option>
                      <option value="Documents Pending">Documents Pending</option>
                      <option value="Under Review">Under Review</option>
                      <option value="Filed with Customs">Filed with Customs</option>
                      <option value="Cleared">Cleared</option>
                      <option value="On Hold">On Hold</option>
                    </select>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {r.checklist.map((doc, idx) => (
                  <label key={doc.name} className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs cursor-pointer">
                    <input type="checkbox" checked={doc.uploaded} onChange={() => toggleDocUploaded(r, idx)} />
                    <span>{doc.name}</span>
                    {doc.uploaded && <ShieldCheck className="w-3.5 h-3.5 text-teal-600 ml-auto" />}
                  </label>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
