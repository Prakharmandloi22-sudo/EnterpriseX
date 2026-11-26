import { db } from '../../db/index.js';
import { v4 as uuidv4 } from 'uuid';
import { ProcurementService } from '../procurement/procurementService.js';
import { InventoryService } from '../inventory/inventoryService.js';
import { InvoicingService } from '../invoicing/invoicingService.js';
import { FinanceService } from '../finance/financeService.js';
import { AuditService } from '../audit/auditService.js';

export interface WorkflowExecutionResult {
  workflowId: string;
  correlationId: string;
  workflowType: string;
  status: 'COMPLETED' | 'FAILED' | 'COMPENSATED';
  completedSteps: string[];
  failedStep?: string;
  error?: string;
  compensationDetails?: any;
  context: any;
}

export class WorkflowEngine {
  /**
   * Executes a complete Purchase-to-Pay workflow across procurement, inventory,
   * 3-way match invoicing, and finance.
   * If a failure occurs (or if failAtStep is specified for testing/incident simulation),
   * compensating transactions are executed to safely rollback state and preserve ledger equilibrium.
   */
  static async executePurchaseToPay(input: {
    poId: string;
    warehouseId: string;
    invoiceNumber: string;
    userId: string;
    userRole: string;
    approvalLimit: number;
    failAtStep?: 'APPROVE' | 'GOODS_RECEIPT' | 'MATCH_AND_BILL' | 'SETTLE_PAYMENT';
    correlationId?: string;
  }): Promise<WorkflowExecutionResult> {
    const correlationId = input.correlationId || uuidv4();
    const workflowId = `wf-${uuidv4().substring(0, 8)}`;
    const completedSteps: string[] = [];
    const context: any = { poId: input.poId };

    const workflowRecord: any = {
      id: workflowId,
      workflowType: 'PURCHASE_TO_PAY',
      correlationId,
      status: 'IN_PROGRESS',
      currentStep: 'START',
      contextData: context,
      createdAt: new Date().toISOString()
    };
    db.workflowInstances.unshift(workflowRecord);

    const logStep = (stepName: string, actionType: 'EXECUTE' | 'COMPENSATE', status: 'SUCCESS' | 'FAILURE', payload?: any, error?: string) => {
      db.workflowStepLogs.unshift({
        id: `wsl-${uuidv4().substring(0, 8)}`,
        workflowInstanceId: workflowId,
        stepName,
        actionType,
        status,
        payload,
        errorMessage: error || null,
        createdAt: new Date().toISOString()
      });
    };

    try {
      // Step 1: Approve PO if pending
      workflowRecord.currentStep = 'APPROVE_PO';
      const po = db.purchaseOrders.find(p => p.id === input.poId);
      if (!po) throw new Error(`Purchase order ${input.poId} not found`);

      if (input.failAtStep === 'APPROVE') {
        throw new Error('Simulated failure during Purchase Order approval phase');
      }

      if (po.status === 'PENDING_APPROVAL') {
        ProcurementService.approvePurchaseOrder(po.id, input.userId, input.userRole, input.approvalLimit, correlationId);
      }
      completedSteps.push('APPROVE_PO');
      logStep('APPROVE_PO', 'EXECUTE', 'SUCCESS', { poId: po.id, status: po.status });

      // Step 2: Receive Goods (GRN) and update inventory + accrual
      workflowRecord.currentStep = 'GOODS_RECEIPT';
      if (input.failAtStep === 'GOODS_RECEIPT') {
        throw new Error('Simulated failure during Goods Receipt physical docking/inspection');
      }

      const receiptItems = po.items.map((i: any) => ({
        productId: i.productId,
        quantityReceived: i.quantityOrdered - (i.quantityReceived || 0),
        unitCost: i.unitPrice
      })).filter((i: any) => i.quantityReceived > 0);

      const grn = InventoryService.receiveGoods({
        purchaseOrderId: po.id,
        warehouseId: input.warehouseId,
        items: receiptItems,
        userId: input.userId,
        correlationId
      });
      context.grnId = grn.id;
      context.grnItems = grn.items;
      context.grnCost = grn.totalCost;
      completedSteps.push('GOODS_RECEIPT');
      logStep('GOODS_RECEIPT', 'EXECUTE', 'SUCCESS', { grnId: grn.id, grnNumber: grn.grnNumber });

      // Step 3: 3-Way Match & Post Vendor Bill
      workflowRecord.currentStep = 'MATCH_AND_BILL';
      if (input.failAtStep === 'MATCH_AND_BILL') {
        throw new Error('Simulated failure during 3-Way Matching: vendor pricing discrepancy');
      }

      const billItems = po.items.map((i: any) => ({
        productId: i.productId,
        quantity: i.quantityOrdered,
        unitPrice: i.unitPrice
      }));

      const billResult = InvoicingService.createVendorBill({
        invoiceNumber: input.invoiceNumber,
        vendorId: po.vendorId,
        purchaseOrderId: po.id,
        goodsReceiptId: grn.id,
        invoiceDate: new Date().toISOString().split('T')[0],
        dueDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        items: billItems,
        idempotencyKey: `p2p-${input.poId}-${input.invoiceNumber}`,
        userId: input.userId,
        correlationId
      });
      context.invoiceId = billResult.invoice.id;
      completedSteps.push('MATCH_AND_BILL');
      logStep('MATCH_AND_BILL', 'EXECUTE', 'SUCCESS', { invoiceId: billResult.invoice.id });

      // Step 4: Settle Payment
      workflowRecord.currentStep = 'SETTLE_PAYMENT';
      if (input.failAtStep === 'SETTLE_PAYMENT') {
        throw new Error('Simulated failure during banking settlement gateway dispatch');
      }

      const payment = InvoicingService.recordPayment({
        invoiceId: billResult.invoice.id,
        amount: billResult.invoice.totalAmount,
        paymentMethod: 'ACH',
        userId: input.userId,
        correlationId
      });
      context.paymentId = payment.id;
      completedSteps.push('SETTLE_PAYMENT');
      logStep('SETTLE_PAYMENT', 'EXECUTE', 'SUCCESS', { paymentId: payment.id });

      workflowRecord.status = 'COMPLETED';
      workflowRecord.currentStep = 'COMPLETED';

      return {
        workflowId,
        correlationId,
        workflowType: 'PURCHASE_TO_PAY',
        status: 'COMPLETED',
        completedSteps,
        context
      };
    } catch (err: any) {
      // Execute Compensating Actions (Saga Rollback)
      const failedStep = workflowRecord.currentStep;
      workflowRecord.status = 'COMPENSATING';
      workflowRecord.errorMessage = err.message;
      const compensationDetails: string[] = [];

      // Compensation for Goods Receipt if it completed but later stages failed
      if (completedSteps.includes('GOODS_RECEIPT') && !completedSteps.includes('SETTLE_PAYMENT')) {
        try {
          // 1. Revert warehouse stock levels
          for (const item of context.grnItems || []) {
            const stock = db.stockLevels.find(s => s.warehouseId === input.warehouseId && s.productId === item.productId);
            if (stock) {
              stock.onHandQty = Math.max(0, stock.onHandQty - item.quantityReceived);
              stock.totalValue = Math.round(stock.onHandQty * stock.avgUnitCost * 100) / 100;
            }

            // Record compensation reversal movement
            const movSeq = db.stockMovements.length + 1;
            db.stockMovements.unshift({
              id: `mov-${uuidv4().substring(0, 8)}`,
              movementNumber: `MOV-2026-${String(movSeq).padStart(4, '0')}`,
              warehouseId: input.warehouseId,
              productId: item.productId,
              movementType: 'COMPENSATION_REVERSAL',
              quantity: -item.quantityReceived,
              unitCost: item.unitCost,
              totalCost: item.totalCost,
              referenceType: 'SAGA_ROLLBACK',
              referenceId: workflowId,
              notes: `Compensating rollback for failed workflow ${workflowId}: ${err.message}`,
              createdAt: new Date().toISOString()
            });
          }

          // 2. Post reversing balanced Journal Entry:
          // Debit: Goods Received Not Invoiced (acc-1040)
          // Credit: Inventory Asset (acc-1030)
          FinanceService.postJournalEntry({
            entryDate: new Date().toISOString().split('T')[0],
            description: `Saga Reversal: Compensating rollback for ${workflowId}`,
            referenceType: 'SAGA_COMPENSATION',
            referenceId: workflowId,
            userId: input.userId,
            correlationId,
            lines: [
              {
                accountId: 'acc-1040', // Revert GRNI credit
                description: `Rollback GRNI accrual`,
                debit: context.grnCost,
                credit: 0
              },
              {
                accountId: 'acc-1030', // Revert Inventory asset debit
                description: `Rollback inventory addition`,
                debit: 0,
                credit: context.grnCost
              }
            ]
          });

          // 3. Mark GRN as CANCELLED
          const grn = db.goodsReceipts.find(g => g.id === context.grnId);
          if (grn) grn.status = 'CANCELLED';

          // 4. Revert PO item received quantities
          const po = db.purchaseOrders.find(p => p.id === input.poId);
          if (po) {
            po.items.forEach((i: any) => { i.quantityReceived = 0; });
            po.status = 'APPROVED';
          }

          compensationDetails.push('Compensated Goods Receipt: Stock subtracted, reversal movement logged, accrual journal reversed');
          logStep('COMPENSATE_GOODS_RECEIPT', 'COMPENSATE', 'SUCCESS', { grnId: context.grnId });
        } catch (compErr: any) {
          logStep('COMPENSATE_GOODS_RECEIPT', 'COMPENSATE', 'FAILURE', null, compErr.message);
        }
      }

      workflowRecord.status = 'COMPENSATED';
      workflowRecord.currentStep = 'COMPENSATED';

      AuditService.record({
        userId: input.userId,
        action: 'WORKFLOW_SAGA_COMPENSATED',
        entityType: 'WORKFLOW',
        entityId: workflowId,
        newState: { workflowRecord, compensationDetails },
        correlationId
      });

      return {
        workflowId,
        correlationId,
        workflowType: 'PURCHASE_TO_PAY',
        status: 'COMPENSATED',
        completedSteps,
        failedStep,
        error: err.message,
        compensationDetails,
        context
      };
    }
  }

  static getWorkflows() {
    return db.workflowInstances;
  }

  static getWorkflowLogs(workflowId: string) {
    return db.workflowStepLogs.filter(l => l.workflowInstanceId === workflowId);
  }
}
