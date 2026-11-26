import { Request, Response, Router } from 'express';
import { InventoryService } from './inventoryService.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

export const inventoryRouter = Router();

// GET /api/v1/inventory/warehouses
inventoryRouter.get('/warehouses', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: InventoryService.getWarehouses() });
});

// GET /api/v1/inventory/products
inventoryRouter.get('/products', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: InventoryService.getProducts() });
});

// GET /api/v1/inventory/stock-levels
inventoryRouter.get('/stock-levels', authenticate, (req: Request, res: Response) => {
  const warehouseId = req.query.warehouseId as string | undefined;
  return res.json({ success: true, data: InventoryService.getStockLevels(warehouseId) });
});

// GET /api/v1/inventory/receipts
inventoryRouter.get('/receipts', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: InventoryService.getGoodsReceipts() });
});

// GET /api/v1/inventory/movements
inventoryRouter.get('/movements', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: InventoryService.getStockMovements() });
});

// POST /api/v1/inventory/receipts
inventoryRouter.post('/receipts', authenticate, requireRole(['warehouse operator', 'ERP administrator']), (req: Request, res: Response) => {
  try {
    const grn = InventoryService.receiveGoods({
      ...req.body,
      userId: req.user!.id,
      correlationId: req.correlationId
    });
    return res.status(201).json({ success: true, data: grn });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: { code: 'GOODS_RECEIPT_FAILED', message: err.message } });
  }
});
