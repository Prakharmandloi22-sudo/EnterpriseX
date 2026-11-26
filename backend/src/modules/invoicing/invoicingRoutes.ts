import { Request, Response, Router } from 'express';
import { InvoicingService } from './invoicingService.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

export const invoicingRouter = Router();

// GET /api/v1/invoicing/invoices
invoicingRouter.get('/invoices', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: InvoicingService.getInvoices() });
});

// GET /api/v1/invoicing/invoices/:id
invoicingRouter.get('/invoices/:id', authenticate, (req: Request, res: Response) => {
  const inv = InvoicingService.getInvoiceById(req.params.id);
  if (!inv) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Invoice not found' } });
  return res.json({ success: true, data: inv });
});

// POST /api/v1/invoicing/bills (Vendor Bill creation with 3-Way Matching & Idempotency)
invoicingRouter.post('/bills', authenticate, requireRole(['finance officer', 'Procurement officer', 'ERP administrator']), (req: Request, res: Response) => {
  const idempotencyKey = (req.headers['idempotency-key'] as string) || req.body.idempotencyKey;
  try {
    const result = InvoicingService.createVendorBill({
      ...req.body,
      idempotencyKey,
      userId: req.user!.id,
      correlationId: req.correlationId
    });

    if (result.isDuplicate) {
      return res.status(200).json({
        success: true,
        isIdempotentReplay: true,
        message: 'Idempotency key matched existing invoice; replaying original response.',
        data: result.invoice
      });
    }

    return res.status(201).json({ success: true, data: result.invoice });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: { code: 'BILL_POSTING_FAILED', message: err.message } });
  }
});

// GET /api/v1/invoicing/payments
invoicingRouter.get('/payments', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: InvoicingService.getPayments() });
});

// POST /api/v1/invoicing/payments
invoicingRouter.post('/payments', authenticate, requireRole(['finance officer', 'ERP administrator']), (req: Request, res: Response) => {
  try {
    const payment = InvoicingService.recordPayment({
      ...req.body,
      userId: req.user!.id,
      correlationId: req.correlationId
    });
    return res.status(201).json({ success: true, data: payment });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: { code: 'PAYMENT_FAILED', message: err.message } });
  }
});
