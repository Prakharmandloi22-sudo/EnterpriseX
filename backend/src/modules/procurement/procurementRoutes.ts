import { Request, Response, Router } from 'express';
import { ProcurementService } from './procurementService.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

export const procurementRouter = Router();

// GET /api/v1/procurement/vendors
procurementRouter.get('/vendors', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: ProcurementService.getVendors() });
});

// GET /api/v1/procurement/orders
procurementRouter.get('/orders', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: ProcurementService.getPurchaseOrders() });
});

// GET /api/v1/procurement/orders/:id
procurementRouter.get('/orders/:id', authenticate, (req: Request, res: Response) => {
  const po = ProcurementService.getPurchaseOrderById(req.params.id);
  if (!po) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'PO not found' } });
  return res.json({ success: true, data: po });
});

// POST /api/v1/procurement/orders
procurementRouter.post('/orders', authenticate, requireRole(['Procurement officer', 'department manager', 'ERP administrator']), (req: Request, res: Response) => {
  try {
    const po = ProcurementService.createPurchaseOrder({
      ...req.body,
      userId: req.user!.id,
      userRole: req.user!.role,
      approvalLimit: req.user!.approvalLimit,
      correlationId: req.correlationId
    });
    return res.status(201).json({ success: true, data: po });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: { code: 'PO_CREATION_FAILED', message: err.message } });
  }
});

// POST /api/v1/procurement/orders/:id/approve
procurementRouter.post('/orders/:id/approve', authenticate, requireRole(['department manager', 'finance officer', 'ERP administrator']), (req: Request, res: Response) => {
  try {
    const po = ProcurementService.approvePurchaseOrder(
      req.params.id,
      req.user!.id,
      req.user!.role,
      req.user!.approvalLimit,
      req.correlationId
    );
    return res.json({ success: true, data: po });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: { code: 'PO_APPROVAL_FAILED', message: err.message } });
  }
});
