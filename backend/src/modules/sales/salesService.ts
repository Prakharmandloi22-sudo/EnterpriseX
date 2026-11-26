import { db } from '../../db/index.js';
import { v4 as uuidv4 } from 'uuid';
import { FinanceService } from '../finance/financeService.js';
import { AuditService } from '../audit/auditService.js';

export class SalesService {
  static getCustomers() {
    return db.customers;
  }

  static getCustomerById(id: string) {
    return db.customers.find(c => c.id === id);
  }

  static getSalesOrders() {
    return db.salesOrders.map(so => {
      const customer = db.customers.find(c => c.id === so.customerId);
      const warehouse = db.warehouses.find(w => w.id === so.warehouseId);
      return {
        ...so,
        customerName: customer?.name,
        warehouseName: warehouse?.name
      };
    });
  }

  static createSalesOrder(input: {
    customerId: string;
    warehouseId: string;
    items: Array<{ productId: string; quantity: number; unitPrice: number }>;
    userId: string;
    correlationId?: string;
  }) {
    const customer = db.customers.find(c => c.id === input.customerId);
    if (!customer) throw new Error('Customer not found');

    const warehouse = db.warehouses.find(w => w.id === input.warehouseId);
    if (!warehouse) throw new Error('Warehouse not found');

    if (!input.items || input.items.length === 0) {
      throw new Error('Sales order must contain at least one line item');
    }

    let subtotal = 0;
    const orderItems: any[] = [];

    // Check inventory availability and customer credit limit
    for (const item of input.items) {
      const product = db.products.find(p => p.id === item.productId);
      if (!product) throw new Error(`Product ${item.productId} not found`);

      const stock = db.stockLevels.find(s => s.warehouseId === warehouse.id && s.productId === product.id);
      const available = stock ? stock.onHandQty - stock.reservedQty : 0;
      if (item.quantity > available) {
        throw new Error(`Insufficient inventory: Product '${product.name}' only has ${available} units available in ${warehouse.name} (requested: ${item.quantity})`);
      }

      const lineTotal = Math.round(item.quantity * item.unitPrice * 100) / 100;
      subtotal += lineTotal;

      orderItems.push({
        id: `soi-${uuidv4().substring(0, 8)}`,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        quantityOrdered: item.quantity,
        quantityShipped: 0,
        unitPrice: item.unitPrice,
        taxRate: 8.0,
        totalAmount: lineTotal
      });
    }

    const taxAmount = Math.round(subtotal * 0.08 * 100) / 100;
    const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;

    // Credit limit check
    if (customer.outstandingBalance + totalAmount > customer.creditLimit) {
      throw new Error(`Credit Limit Exceeded: Customer '${customer.name}' has credit limit $${customer.creditLimit}, outstanding balance $${customer.outstandingBalance}, new order total $${totalAmount}`);
    }

    // Reserve stock
    for (const item of input.items) {
      const stock = db.stockLevels.find(s => s.warehouseId === warehouse.id && s.productId === item.productId)!;
      stock.reservedQty += item.quantity;
    }

    const soSeq = db.salesOrders.length + 1;
    const soNumber = `SO-2026-${String(soSeq).padStart(4, '0')}`;
    const soId = `so-${uuidv4().substring(0, 8)}`;

    const newSo = {
      id: soId,
      organizationId: 'org-001',
      customerId: customer.id,
      warehouseId: warehouse.id,
      soNumber,
      orderDate: new Date().toISOString().split('T')[0],
      status: 'CONFIRMED',
      subtotal,
      taxAmount,
      totalAmount,
      createdBy: input.userId,
      createdAt: new Date().toISOString(),
      items: orderItems
    };

    db.salesOrders.unshift(newSo);

    AuditService.record({
      userId: input.userId,
      action: 'CREATE_SALES_ORDER',
      entityType: 'SALES_ORDER',
      entityId: newSo.id,
      newState: newSo,
      correlationId: input.correlationId
    });

    return newSo;
  }

  static shipSalesOrder(soId: string, userId: string, correlationId?: string) {
    const so = db.salesOrders.find(s => s.id === soId);
    if (!so) throw new Error('Sales order not found');

    if (so.status !== 'CONFIRMED') {
      throw new Error(`Cannot ship order in status '${so.status}'. Must be CONFIRMED.`);
    }

    let totalCogs = 0;

    // Decrement inventory and record stock movements
    for (const item of so.items) {
      const stock = db.stockLevels.find(s => s.warehouseId === so.warehouseId && s.productId === item.productId);
      if (!stock) throw new Error(`Stock record missing for product ${item.productId}`);

      const costTotal = Math.round(item.quantityOrdered * stock.avgUnitCost * 100) / 100;
      totalCogs += costTotal;

      stock.onHandQty -= item.quantityOrdered;
      stock.reservedQty -= item.quantityOrdered;
      stock.totalValue = Math.round(stock.onHandQty * stock.avgUnitCost * 100) / 100;
      item.quantityShipped = item.quantityOrdered;

      const movSeq = db.stockMovements.length + 1;
      db.stockMovements.unshift({
        id: `mov-${uuidv4().substring(0, 8)}`,
        movementNumber: `MOV-2026-${String(movSeq).padStart(4, '0')}`,
        warehouseId: so.warehouseId,
        productId: item.productId,
        movementType: 'SALES_SHIPMENT',
        quantity: -item.quantityOrdered,
        unitCost: stock.avgUnitCost,
        totalCost: costTotal,
        referenceType: 'SALES_ORDER',
        referenceId: so.id,
        notes: `Shipped for ${so.soNumber}`,
        createdAt: new Date().toISOString()
      });
    }

    totalCogs = Math.round(totalCogs * 100) / 100;

    // Post COGS Journal Entry:
    // Debit: COGS (acc-5010)
    // Credit: Inventory Asset (acc-1030)
    FinanceService.postJournalEntry({
      entryDate: new Date().toISOString().split('T')[0],
      description: `COGS for Shipment of ${so.soNumber}`,
      referenceType: 'SALES_SHIPMENT',
      referenceId: so.id,
      userId,
      correlationId,
      lines: [
        {
          accountId: 'acc-5010', // Cost of Goods Sold
          description: `COGS for ${so.soNumber}`,
          debit: totalCogs,
          credit: 0
        },
        {
          accountId: 'acc-1030', // Inventory reduction
          description: `Inventory reduction for ${so.soNumber}`,
          debit: 0,
          credit: totalCogs
        }
      ]
    });

    so.status = 'SHIPPED';

    AuditService.record({
      userId,
      action: 'SHIP_SALES_ORDER',
      entityType: 'SALES_ORDER',
      entityId: so.id,
      newState: so,
      correlationId
    });

    return so;
  }
}
