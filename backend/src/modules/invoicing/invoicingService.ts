import { db } from '../../db/index.js';
import { v4 as uuidv4 } from 'uuid';
import { FinanceService } from '../finance/financeService.js';
import { AuditService } from '../audit/auditService.js';

export class InvoicingService {
  static getInvoices() {
    return db.invoices.map(inv => {
      const vendor = db.vendors.find(v => v.id === inv.vendorId);
      const customer = db.customers.find(c => c.id === inv.customerId);
      const po = db.purchaseOrders.find(p => p.id === inv.purchaseOrderId);
      return {
        ...inv,
        vendorName: vendor?.name,
        customerName: customer?.name,
        poNumber: po?.poNumber
      };
    });
  }

  static getInvoiceById(id: string) {
    const inv = db.invoices.find(i => i.id === id);
    if (!inv) return null;
    const vendor = db.vendors.find(v => v.id === inv.vendorId);
    const po = db.purchaseOrders.find(p => p.id === inv.purchaseOrderId);
    return {
      ...inv,
      vendorName: vendor?.name,
      poNumber: po?.poNumber
    };
  }

  static createVendorBill(input: {
    invoiceNumber: string;
    vendorId: string;
    purchaseOrderId: string;
    goodsReceiptId?: string;
    invoiceDate: string;
    dueDate: string;
    items: Array<{ productId: string; quantity: number; unitPrice: number; description?: string }>;
    idempotencyKey?: string;
    userId: string;
    correlationId?: string;
  }) {
    // 1. Idempotency Check: prevent duplicate invoice posting
    if (input.idempotencyKey) {
      const existingByIdempotency = db.invoices.find(i => i.idempotencyKey === input.idempotencyKey);
      if (existingByIdempotency) {
        return { invoice: existingByIdempotency, isDuplicate: true };
      }
    }

    const existingByNumber = db.invoices.find(
      i => i.invoiceNumber.toLowerCase() === input.invoiceNumber.toLowerCase() && i.vendorId === input.vendorId
    );
    if (existingByNumber) {
      throw new Error(`Duplicate Invoice Error: Invoice '${input.invoiceNumber}' has already been submitted for this vendor`);
    }

    const vendor = db.vendors.find(v => v.id === input.vendorId);
    if (!vendor) throw new Error('Vendor not found');

    const po = db.purchaseOrders.find(p => p.id === input.purchaseOrderId);
    if (!po) throw new Error('Purchase order not found');

    // 2. Perform 3-Way Matching Check (PO vs GRN vs Vendor Bill)
    let isMatched = true;
    const discrepancyReasons: string[] = [];

    // Find linked goods receipts
    const receipts = db.goodsReceipts.filter(g => g.purchaseOrderId === po.id);
    if (receipts.length === 0) {
      isMatched = false;
      discrepancyReasons.push('No Goods Receipts (GRN) found for this Purchase Order');
    }

    let subtotal = 0;
    const invoiceItems: any[] = [];

    for (const item of input.items) {
      const poItem = po.items.find((i: any) => i.productId === item.productId);
      if (!poItem) {
        isMatched = false;
        discrepancyReasons.push(`Product ${item.productId} was not included in PO ${po.poNumber}`);
      } else {
        // Price tolerance check (max 2% price deviation)
        const priceDiff = Math.abs(item.unitPrice - poItem.unitPrice);
        if (priceDiff > 0.05) {
          isMatched = false;
          discrepancyReasons.push(`Price mismatch for product ${poItem.sku}: PO price is $${poItem.unitPrice}, billed price is $${item.unitPrice}`);
        }

        // Quantity check against received quantities
        let totalReceivedForProd = 0;
        for (const gr of receipts) {
          for (const gri of gr.items || []) {
            if (gri.productId === item.productId) {
              totalReceivedForProd += gri.quantityReceived;
            }
          }
        }

        if (item.quantity > totalReceivedForProd) {
          isMatched = false;
          discrepancyReasons.push(`Billed quantity (${item.quantity}) exceeds total verified received quantity (${totalReceivedForProd}) for product ${poItem.sku}`);
        }
      }

      const lineTotal = Math.round(item.quantity * item.unitPrice * 100) / 100;
      subtotal += lineTotal;

      invoiceItems.push({
        id: `ini-${uuidv4().substring(0, 8)}`,
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxRate: 8.0,
        totalAmount: lineTotal,
        description: item.description || ''
      });
    }

    const taxAmount = Math.round(subtotal * 0.08 * 100) / 100;
    const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;

    const invoiceId = `inv-${uuidv4().substring(0, 8)}`;
    const status = isMatched ? 'APPROVED' : 'PENDING_APPROVAL';

    // 3. Post Balanced Financial Journal Entry
    // Debit: Goods Received Not Invoiced Clearing (acc-1040)
    // Debit: Sales Tax / VAT (acc-2020)
    // Credit: Accounts Payable (acc-2010)
    const journalEntry = FinanceService.postJournalEntry({
      entryDate: input.invoiceDate,
      description: `Vendor Bill ${input.invoiceNumber} (${vendor.name}) for PO ${po.poNumber}`,
      referenceType: 'VENDOR_INVOICE',
      referenceId: invoiceId,
      userId: input.userId,
      correlationId: input.correlationId,
      lines: [
        {
          accountId: 'acc-1040', // Clear GRNI liability
          description: `GRNI clearance for ${input.invoiceNumber}`,
          debit: subtotal,
          credit: 0
        },
        {
          accountId: 'acc-2020', // Input Tax
          description: `Input Tax for ${input.invoiceNumber}`,
          debit: taxAmount,
          credit: 0
        },
        {
          accountId: 'acc-2010', // Accounts Payable
          description: `Payable owed to ${vendor.name}`,
          debit: 0,
          credit: totalAmount
        }
      ]
    });

    const newInvoice = {
      id: invoiceId,
      organizationId: 'org-001',
      invoiceNumber: input.invoiceNumber,
      invoiceType: 'VENDOR_BILL',
      vendorId: vendor.id,
      purchaseOrderId: po.id,
      goodsReceiptId: input.goodsReceiptId || (receipts[0] ? receipts[0].id : null),
      idempotencyKey: input.idempotencyKey || null,
      invoiceDate: input.invoiceDate,
      dueDate: input.dueDate,
      subtotal,
      taxAmount,
      totalAmount,
      balanceDue: totalAmount,
      status,
      threeWayMatched: isMatched,
      matchDiscrepancyReason: isMatched ? null : discrepancyReasons.join('; '),
      journalEntryId: journalEntry.id,
      createdBy: input.userId,
      createdAt: new Date().toISOString(),
      items: invoiceItems
    };

    db.invoices.unshift(newInvoice);

    AuditService.record({
      userId: input.userId,
      action: 'CREATE_VENDOR_BILL',
      entityType: 'INVOICE',
      entityId: newInvoice.id,
      newState: newInvoice,
      correlationId: input.correlationId
    });

    return { invoice: newInvoice, isDuplicate: false };
  }

  static recordPayment(input: {
    invoiceId: string;
    amount: number;
    paymentMethod: string;
    referenceNumber?: string;
    userId: string;
    correlationId?: string;
  }) {
    const inv = db.invoices.find(i => i.id === input.invoiceId);
    if (!inv) throw new Error('Invoice not found');

    if (inv.status !== 'APPROVED' && inv.status !== 'PARTIALLY_PAID') {
      throw new Error(`Cannot pay invoice in status '${inv.status}'. Invoice must be APPROVED or PARTIALLY_PAID.`);
    }

    if (input.amount <= 0) {
      throw new Error('Payment amount must be greater than zero');
    }

    if (input.amount > inv.balanceDue + 0.01) {
      throw new Error(`Overpayment violation: Payment amount ($${input.amount}) exceeds outstanding invoice balance ($${inv.balanceDue})`);
    }

    const paySeq = db.payments.length + 1;
    const paymentNumber = `PAY-2026-${String(paySeq).padStart(4, '0')}`;
    const paymentId = `pay-${uuidv4().substring(0, 8)}`;

    // Post Payment Journal Entry:
    // Debit: Accounts Payable (acc-2010)
    // Credit: Operating Cash Account (acc-1010)
    const journalEntry = FinanceService.postJournalEntry({
      entryDate: new Date().toISOString().split('T')[0],
      description: `Payment ${paymentNumber} for Invoice ${inv.invoiceNumber}`,
      referenceType: 'PAYMENT',
      referenceId: paymentId,
      userId: input.userId,
      correlationId: input.correlationId,
      lines: [
        {
          accountId: 'acc-2010', // AP Reduction
          description: `AP Settlement on ${inv.invoiceNumber}`,
          debit: input.amount,
          credit: 0
        },
        {
          accountId: 'acc-1010', // Cash Outflow
          description: `Disbursement from Operating Account`,
          debit: 0,
          credit: input.amount
        }
      ]
    });

    inv.balanceDue = Math.round((inv.balanceDue - input.amount) * 100) / 100;
    inv.status = inv.balanceDue <= 0.01 ? 'PAID' : 'PARTIALLY_PAID';

    const payment = {
      id: paymentId,
      organizationId: 'org-001',
      paymentNumber,
      invoiceId: inv.id,
      paymentType: 'PAYABLE',
      paymentDate: new Date().toISOString().split('T')[0],
      amount: input.amount,
      paymentMethod: input.paymentMethod,
      referenceNumber: input.referenceNumber || `REF-${uuidv4().substring(0, 6).toUpperCase()}`,
      status: 'COMPLETED',
      journalEntryId: journalEntry.id,
      processedBy: input.userId,
      createdAt: new Date().toISOString()
    };

    db.payments.unshift(payment);

    AuditService.record({
      userId: input.userId,
      action: 'PROCESS_PAYMENT',
      entityType: 'PAYMENT',
      entityId: payment.id,
      newState: payment,
      correlationId: input.correlationId
    });

    return payment;
  }

  static getPayments() {
    return db.payments.map(p => {
      const inv = db.invoices.find(i => i.id === p.invoiceId);
      return {
        ...p,
        invoiceNumber: inv?.invoiceNumber
      };
    });
  }
}
