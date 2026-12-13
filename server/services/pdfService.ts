import PDFDocument from 'pdfkit';
import type { DocumentRecord } from '../../src/types/trade.ts';

export async function generateTradeDocumentPdf(docRecord: DocumentRecord): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks: Buffer[] = [];
    pdf.on('data', (chunk) => chunks.push(chunk));
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);

    const payload = (docRecord.payload || {}) as Record<string, any>;

    // Header band
    pdf.rect(0, 0, pdf.page.width, 84).fill('#0F172A');
    pdf.fillColor('#FFFFFF').fontSize(18).font('Helvetica-Bold').text('TRADEBRIDGE GLOBAL', 48, 26);
    pdf.fillColor('#5EEAD4').fontSize(10).font('Helvetica').text(docRecord.category.toUpperCase(), 48, 49);

    pdf
      .fillColor('#CBD5E1')
      .fontSize(9)
      .text(
        docRecord.issuanceType === 'user_draft'
          ? 'USER-GENERATED TRADE DRAFT'
          : 'EXTERNALLY ISSUED RECORD',
        pdf.page.width - 230,
        34,
        { width: 182, align: 'right' }
      );

    pdf.moveDown(3);
    pdf.fillColor('#0F172A').fontSize(14).font('Helvetica-Bold').text(docRecord.title || docRecord.category, 48, 108);

    pdf.fontSize(9).font('Helvetica').fillColor('#475569');
    pdf.text(`Document No: ${docRecord.documentNumber}`, 48, 130);
    pdf.text(`Created Date: ${new Date(docRecord.createdAt).toISOString().slice(0, 10)}`, 48, 144);
    if (docRecord.orderId) {
      pdf.text(`Order Ref: ${docRecord.orderId}`, 320, 130);
    }
    if (docRecord.shipmentId) {
      pdf.text(`Shipment Ref: ${docRecord.shipmentId}`, 320, 144);
    }

    pdf.moveTo(48, 166).lineTo(pdf.page.width - 48, 166).strokeColor('#CBD5E1').stroke();

    // Parties
    let y = 182;
    pdf.fontSize(10).font('Helvetica-Bold').fillColor('#0F172A').text('Exporter / Seller', 48, y);
    pdf.text('Importer / Buyer', 310, y);
    y += 16;
    pdf.fontSize(9).font('Helvetica').fillColor('#334155');
    pdf.text(String(payload.sellerName || 'Specified in Trade Record'), 48, y, { width: 230 });
    pdf.text(String(payload.buyerName || 'Specified in Trade Record'), 310, y, { width: 230 });
    y += 18;
    if (payload.sellerAddress || payload.buyerAddress) {
      pdf.text(String(payload.sellerAddress || ''), 48, y, { width: 230 });
      pdf.text(String(payload.buyerAddress || ''), 310, y, { width: 230 });
      y += 28;
    }

    // Trade terms
    y += 10;
    pdf.fontSize(9).font('Helvetica-Bold').fillColor('#0F172A');
    pdf.text(`Trade Terms (Incoterms): ${String(payload.tradeTerms || 'FOB')}`, 48, y);
    pdf.text(`Currency: ${String(payload.currency || 'USD')}`, 250, y);
    pdf.text(`Port of Loading / Discharge: ${String(payload.route || 'See Order')}`, 380, y, { width: 170 });

    y += 24;
    // Table Header
    pdf.rect(48, y, pdf.page.width - 96, 22).fill('#F1F5F9');
    pdf.fillColor('#0F172A').fontSize(9).font('Helvetica-Bold');
    pdf.text('Description / Item', 56, y + 7);
    pdf.text('HS Code', 245, y + 7);
    pdf.text('Qty', 330, y + 7, { width: 50, align: 'right' });
    pdf.text('Unit Price', 390, y + 7, { width: 70, align: 'right' });
    pdf.text('Total', 468, y + 7, { width: 70, align: 'right' });
    y += 28;

    const items = Array.isArray(payload.items) && payload.items.length > 0
      ? payload.items
      : [{ title: payload.summary || docRecord.title, hsCode: payload.hsCode || '-', quantity: payload.quantity || 1, unitPrice: payload.totalAmount || 0, total: payload.totalAmount || 0 }];

    let grandTotal = 0;
    pdf.font('Helvetica').fillColor('#1E293B').fontSize(9);
    for (const item of items) {
      const qty = Number(item.quantity || 1);
      const unitPrice = Number(item.unitPrice || 0);
      const total = Number(item.total ?? qty * unitPrice);
      grandTotal += total;
      pdf.text(String(item.title || 'Goods'), 56, y, { width: 180 });
      pdf.text(String(item.hsCode || '-'), 245, y, { width: 75 });
      pdf.text(String(qty), 330, y, { width: 50, align: 'right' });
      pdf.text(unitPrice.toFixed(2), 390, y, { width: 70, align: 'right' });
      pdf.text(total.toFixed(2), 468, y, { width: 70, align: 'right' });
      y += 22;
      pdf.moveTo(48, y - 4).lineTo(pdf.page.width - 48, y - 4).strokeColor('#E2E8F0').stroke();
    }

    y += 10;
    pdf.font('Helvetica-Bold').fontSize(11).fillColor('#0F172A');
    pdf.text(
      `Total Value (${String(payload.currency || 'USD')}): ${Number(payload.totalAmount ?? grandTotal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      48,
      y,
      { align: 'right', width: pdf.page.width - 96 }
    );

    if (payload.notes) {
      y += 28;
      pdf.fontSize(9).font('Helvetica-Bold').text('Notes & Declarations:', 48, y);
      y += 14;
      pdf.font('Helvetica').fillColor('#475569').text(String(payload.notes), 48, y, { width: pdf.page.width - 96 });
    }

    // Disclaimer footer
    pdf
      .fontSize(8)
      .fillColor('#64748B')
      .text(
        'Disclaimer: User-generated draft created on TradeBridge Global for trade coordination. Official government filings, customs clearances, and carrier Bills of Lading must be issued by authorized authorities or licensed carriers.',
        48,
        pdf.page.height - 64,
        { width: pdf.page.width - 96, align: 'center' }
      );

    pdf.end();
  });
}
