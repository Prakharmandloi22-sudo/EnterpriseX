import { Request, Response, Router } from 'express';
import { SalesService } from './salesService.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

export const salesRouter = Router();

// GET /api/v1/sales/customers
salesRouter.get('/customers', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: SalesService.getCustomers() });
});

// GET /api/v1/sales/orders
salesRouter.get('/orders', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: SalesService.getSalesOrders() });
});

// POST /api/v1/sales/orders
salesRouter.post('/orders', authenticate, requireRole(['sales user', 'department manager', 'ERP administrator']), (req: Request, res: Response) => {
  try {
    const order = SalesService.createSalesOrder({
      ...req.body,
      userId: req.user!.id,
      correlationId: req.correlationId
    });
    return res.status(201).json({ success: true, data: order });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: { code: 'SALES_ORDER_FAILED', message: err.message } });
  }
});

// POST /api/v1/sales/orders/:id/ship
salesRouter.post('/orders/:id/ship', authenticate, requireRole(['warehouse operator', 'ERP administrator']), (req: Request, res: Response) => {
  try {
    const shipped = SalesService.shipSalesOrder(req.params.id, req.user!.id, req.correlationId);
    return res.json({ success: true, data: shipped });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: { code: 'SHIPMENT_FAILED', message: err.message } });
  }
});
