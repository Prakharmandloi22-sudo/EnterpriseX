import { db } from '../../db/index.js';
import { v4 as uuidv4 } from 'uuid';
import { AuditService } from '../audit/auditService.js';

export class ProcurementService {
  static getVendors() {
    return db.vendors;
  }

  static getVendorById(id: string) {
    return db.vendors.find(v => v.id === id);
  }

  static getPurchaseOrders() {
    return db.purchaseOrders.map(po => {
      const vendor = db.vendors.find(v => v.id === po.vendorId);
      const warehouse = db.warehouses.find(w => w.id === po.warehouseId);
      return {
        ...po,
        vendorName: vendor?.name || 'Unknown Vendor',
        warehouseName: warehouse?.name || 'Unknown Warehouse'
      };
    });
  }

  static getPurchaseOrderById(id: string) {
    const po = db.purchaseOrders.find(p => p.id === id);
    if (!po) return null;
    const vendor = db.vendors.find(v => v.id === po.vendorId);
    const warehouse = db.warehouses.find(w => w.id === po.warehouseId);
    return {
      ...po,
      vendorName: vendor?.name,
      warehouseName: warehouse?.name
    };
  }

  static createPurchaseOrder(input: {
    vendorId: string;
    warehouseId: string;
    items: Array<{ productId: string; quantityOrdered: number; unitPrice: number }>;
    notes?: string;
    userId: string;
    userRole: string;
    approvalLimit: number;
    correlationId?: string;
  }) {
    const vendor = db.vendors.find(v => v.id === input.vendorId);
    if (!vendor) throw new Error('Vendor not found');
    if (!vendor.isApproved) throw new Error(`Vendor ${vendor.name} is not approved for procurement`);

    const warehouse = db.warehouses.find(w => w.id === input.warehouseId);
    if (!warehouse) throw new Error('Warehouse not found');

    if (!input.items || input.items.length === 0) {
      throw new Error('Purchase order must contain at least one item');
    }

    let subtotal = 0;
    const orderItems = input.items.map((item, index) => {
      const product = db.products.find(p => p.id === item.productId);
      if (!product) throw new Error(`Product ${item.productId} not found`);
      if (item.quantityOrdered <= 0) throw new Error(`Quantity ordered must be greater than zero for ${product.name}`);
      if (item.unitPrice < 0) throw new Error(`Unit price cannot be negative for ${product.name}`);

      const lineTotal = Math.round(item.quantityOrdered * item.unitPrice * 100) / 100;
      subtotal += lineTotal;

      return {
        id: `poi-${uuidv4().substring(0, 8)}`,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        lineNumber: index + 1,
        quantityOrdered: item.quantityOrdered,
        quantityReceived: 0,
        unitPrice: item.unitPrice,
        taxRate: 8.0,
        totalAmount: lineTotal
      };
    });

    const taxAmount = Math.round(subtotal * 0.08 * 100) / 100;
    const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;

    const poSeq = db.purchaseOrders.length + 1;
    const poNumber = `PO-2026-${String(poSeq).padStart(4, '0')}`;

    // Check approval threshold:
    // If total exceeds user's approval limit, mark PENDING_APPROVAL and create approval request
    const needsApproval = totalAmount > input.approvalLimit && input.userRole.toLowerCase() !== 'erp administrator';
    const status = needsApproval ? 'PENDING_APPROVAL' : 'APPROVED';

    const newPo = {
      id: `po-${uuidv4().substring(0, 8)}`,
      organizationId: 'org-001',
      vendorId: vendor.id,
      warehouseId: warehouse.id,
      poNumber,
      orderDate: new Date().toISOString().split('T')[0],
      status,
      subtotal,
      taxAmount,
      totalAmount,
      currency: 'USD',
      createdBy: input.userId,
      approvedBy: needsApproval ? null : input.userId,
      approvedAt: needsApproval ? null : new Date().toISOString(),
      notes: input.notes,
      createdAt: new Date().toISOString(),
      items: orderItems
    };

    db.purchaseOrders.unshift(newPo);

    if (needsApproval) {
      db.approvalRequests.unshift({
        id: `apr-${uuidv4().substring(0, 8)}`,
        entityType: 'PURCHASE_ORDER',
        entityId: newPo.id,
        requestedBy: input.userId,
        status: 'PENDING',
        amount: totalAmount,
        reason: `PO amount $${totalAmount.toFixed(2)} exceeds creator limit of $${input.approvalLimit.toFixed(2)}`,
        createdAt: new Date().toISOString()
      });
    }

    AuditService.record({
      userId: input.userId,
      action: 'CREATE_PURCHASE_ORDER',
      entityType: 'PURCHASE_ORDER',
      entityId: newPo.id,
      newState: newPo,
      correlationId: input.correlationId
    });

    return newPo;
  }

  static approvePurchaseOrder(poId: string, userId: string, approverRole: string, approverLimit: number, correlationId?: string) {
    const po = db.purchaseOrders.find(p => p.id === poId);
    if (!po) throw new Error('Purchase order not found');

    if (po.status !== 'PENDING_APPROVAL') {
      throw new Error(`PO cannot be approved in status '${po.status}'`);
    }

    if (po.totalAmount > approverLimit && approverRole.toLowerCase() !== 'erp administrator') {
      throw new Error(`Approval failed: PO total $${po.totalAmount} exceeds your authorized limit of $${approverLimit}`);
    }

    const oldState = { ...po };
    po.status = 'APPROVED';
    po.approvedBy = userId;
    po.approvedAt = new Date().toISOString();

    // Mark pending approval request as approved
    const req = db.approvalRequests.find(r => r.entityType === 'PURCHASE_ORDER' && r.entityId === poId && r.status === 'PENDING');
    if (req) {
      req.status = 'APPROVED';
      req.approverId = userId;
      req.decidedAt = new Date().toISOString();
    }

    AuditService.record({
      userId,
      action: 'APPROVE_PURCHASE_ORDER',
      entityType: 'PURCHASE_ORDER',
      entityId: po.id,
      oldState,
      newState: po,
      correlationId
    });

    return po;
  }
}
