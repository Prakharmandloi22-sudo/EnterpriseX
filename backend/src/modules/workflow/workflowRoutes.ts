import { Request, Response, Router } from 'express';
import { WorkflowEngine } from './workflowEngine.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

export const workflowRouter = Router();

// GET /api/v1/workflows
workflowRouter.get('/', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: WorkflowEngine.getWorkflows() });
});

// GET /api/v1/workflows/:id/logs
workflowRouter.get('/:id/logs', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: WorkflowEngine.getWorkflowLogs(req.params.id) });
});

// POST /api/v1/workflows/purchase-to-pay
// Triggers the end-to-end Saga workflow with optional failure simulation injection
workflowRouter.post('/purchase-to-pay', authenticate, requireRole(['Procurement officer', 'finance officer', 'department manager', 'ERP administrator']), async (req: Request, res: Response) => {
  try {
    const result = await WorkflowEngine.executePurchaseToPay({
      poId: req.body.poId,
      warehouseId: req.body.warehouseId || 'wh-001',
      invoiceNumber: req.body.invoiceNumber || `BILL-${Date.now()}`,
      userId: req.user!.id,
      userRole: req.user!.role,
      approvalLimit: req.user!.approvalLimit,
      failAtStep: req.body.failAtStep, // Optional: 'APPROVE', 'GOODS_RECEIPT', 'MATCH_AND_BILL', 'SETTLE_PAYMENT'
      correlationId: req.correlationId
    });

    const httpStatus = result.status === 'COMPLETED' ? 200 : 422;
    return res.status(httpStatus).json({ success: result.status === 'COMPLETED', data: result });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: { code: 'WORKFLOW_EXECUTION_CRITICAL', message: err.message } });
  }
});
