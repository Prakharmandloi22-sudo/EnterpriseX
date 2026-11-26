import { db } from '../../db/index.js';
import { v4 as uuidv4 } from 'uuid';
import { FinanceService } from '../finance/financeService.js';
import { AuditService } from '../audit/auditService.js';

export class InventoryService {
  static getWarehouses() {
    return db.warehouses;
  }

  static getProducts() {
    return db.products;
  }

  static getStockLevels(warehouseId?: string) {
    let levels = db.stockLevels;
    if (warehouseId) {
      levels = levels.filter(s => s.warehouseId === warehouseId);
    }
    return levels.map(s => {
      const product = db.products.find(p => p.id === s.productId);
      const warehouse = db.warehouses.find(w => w.id === s.warehouseId);
      return {
        ...s,
        productName: product?.name || 'Unknown Product',
        sku: product?.sku || 'UNKNOWN',
        category: product?.category,
        warehouseName: warehouse?.name || 'Unknown Warehouse',
        availableQty: s.onHandQty - s.reservedQty
      };
    });
  }

  static getGoodsReceipts() {
    return db.goodsReceipts.map(grn => {
      const po = db.purchaseOrders.find(p => p.id === grn.purchaseOrderId);
      const warehouse = db.warehouses.find(w => w.id === grn.warehouseId);
      return {
        ...grn,
        poNumber: po?.poNumber,
        warehouseName: warehouse?.name
      };
    });
  }

  static getStockMovements() {
    return db.stockMovements.map(m => {
      const product = db.products.find(p => p.id === m.productId);
      const warehouse = db.warehouses.find(w => w.id === m.warehouseId);
      return {
        ...m,
        productName: product?.name,
        sku: product?.sku,
        warehouseName: warehouse?.name
      };
    });
  }

  static receiveGoods(input: {
    purchaseOrderId: string;
    warehouseId: string;
    items: Array<{ productId: string; quantityReceived: number; unitCost: number }>;
    carrierInfo?: string;
    trackingNumber?: string;
    userId: string;
    correlationId?: string;
  }) {
    const po = db.purchaseOrders.find(p => p.id === input.purchaseOrderId);
    if (!po) throw new Error('Purchase order not found');

    if (po.status !== 'APPROVED' && po.status !== 'ORDERED' && po.status !== 'PARTIALLY_RECEIVED') {
      throw new Error(`Cannot receive goods for PO in '${po.status}' status. PO must be APPROVED or ORDERED.`);
    }

    const warehouse = db.warehouses.find(w => w.id === input.warehouseId);
    if (!warehouse) throw new Error('Warehouse not found');

    if (!input.items || input.items.length === 0) {
      throw new Error('Goods receipt must specify at least one received item');
    }

    let totalReceiptCost = 0;
    const grnSeq = db.goodsReceipts.length + 1;
    const grnNumber = `GRN-2026-${String(grnSeq).padStart(4, '0')}`;
    const grnId = `grn-${uuidv4().substring(0, 8)}`;

    const grnItems: any[] = [];

    // Process each line item, check quantities against PO
    for (const item of input.items) {
      const poItem = po.items.find((i: any) => i.productId === item.productId);
      if (!poItem) {
        throw new Error(`Product ${item.productId} was not part of PO ${po.poNumber}`);
      }

      const pendingQty = poItem.quantityOrdered - (poItem.quantityReceived || 0);
      if (item.quantityReceived > pendingQty) {
        throw new Error(`Overshipment violation: Cannot receive ${item.quantityReceived} units. Only ${pendingQty} units remaining on PO line.`);
      }

      const lineTotal = Math.round(item.quantityReceived * item.unitCost * 100) / 100;
      totalReceiptCost += lineTotal;

      grnItems.push({
        id: `gri-${uuidv4().substring(0, 8)}`,
        goodsReceiptId: grnId,
        productId: item.productId,
        quantityReceived: item.quantityReceived,
        unitCost: item.unitCost,
        totalCost: lineTotal
      });

      // Update PO item received quantity
      poItem.quantityReceived = (poItem.quantityReceived || 0) + item.quantityReceived;

      // Update or create Stock Level in warehouse
      let stock = db.stockLevels.find(s => s.warehouseId === warehouse.id && s.productId === item.productId);
      if (!stock) {
        stock = {
          id: `stk-${uuidv4().substring(0, 8)}`,
          warehouseId: warehouse.id,
          productId: item.productId,
          onHandQty: 0,
          reservedQty: 0,
          avgUnitCost: item.unitCost,
          totalValue: 0
        };
        db.stockLevels.push(stock);
      }

      // Calculate Weighted Average Cost
      const oldQty = stock.onHandQty;
      const oldValue = stock.totalValue;
      const newQty = oldQty + item.quantityReceived;
      const newValue = Math.round((oldValue + lineTotal) * 100) / 100;
      const newAvgCost = newQty > 0 ? Math.round((newValue / newQty) * 10000) / 10000 : item.unitCost;

      stock.onHandQty = newQty;
      stock.totalValue = newValue;
      stock.avgUnitCost = newAvgCost;

      // Record stock movement
      const movSeq = db.stockMovements.length + 1;
      db.stockMovements.unshift({
        id: `mov-${uuidv4().substring(0, 8)}`,
        movementNumber: `MOV-2026-${String(movSeq).padStart(4, '0')}`,
        warehouseId: warehouse.id,
        productId: item.productId,
        movementType: 'PURCHASE_RECEIPT',
        quantity: item.quantityReceived,
        unitCost: item.unitCost,
        totalCost: lineTotal,
        referenceType: 'GOODS_RECEIPT',
        referenceId: grnId,
        notes: `Received against ${po.poNumber}`,
        createdAt: new Date().toISOString()
      });
    }

    // Check if PO is completely received
    const allReceived = po.items.every((i: any) => (i.quantityReceived || 0) >= i.quantityOrdered);
    po.status = allReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED';

    totalReceiptCost = Math.round(totalReceiptCost * 100) / 100;

    // Automatic General Ledger Accrual:
    // Debit: Inventory Asset (acc-1030)
    // Credit: Goods Received Not Invoiced (acc-1040)
    const journalEntry = FinanceService.postJournalEntry({
      entryDate: new Date().toISOString().split('T')[0],
      description: `Inventory Accrual for ${grnNumber} (PO: ${po.poNumber})`,
      referenceType: 'GOODS_RECEIPT',
      referenceId: grnId,
      userId: input.userId,
      correlationId: input.correlationId,
      lines: [
        {
          accountId: 'acc-1030', // Inventory Asset
          description: `Inventory received on ${grnNumber}`,
          debit: totalReceiptCost,
          credit: 0
        },
        {
          accountId: 'acc-1040', // GRNI Clearing
          description: `GRNI liability for ${grnNumber}`,
          debit: 0,
          credit: totalReceiptCost
        }
      ]
    });

    const grnRecord = {
      id: grnId,
      purchaseOrderId: po.id,
      warehouseId: warehouse.id,
      grnNumber,
      receiptDate: new Date().toISOString().split('T')[0],
      carrierInfo: input.carrierInfo || 'Standard Freight',
      trackingNumber: input.trackingNumber || 'TRK-DEFAULT',
      status: 'POSTED',
      totalCost: totalReceiptCost,
      journalEntryId: journalEntry.id,
      receivedBy: input.userId,
      createdAt: new Date().toISOString(),
      items: grnItems
    };

    db.goodsReceipts.unshift(grnRecord);

    AuditService.record({
      userId: input.userId,
      action: 'POST_GOODS_RECEIPT',
      entityType: 'GOODS_RECEIPT',
      entityId: grnRecord.id,
      newState: grnRecord,
      correlationId: input.correlationId
    });

    return grnRecord;
  }
}
