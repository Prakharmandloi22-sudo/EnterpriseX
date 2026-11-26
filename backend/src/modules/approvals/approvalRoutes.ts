import { Request, Response, Router } from 'express';
import { db } from '../../db/index.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { ProcurementService } from '../procurement/procurementService.js';
import { AuditService } from '../audit/auditService.js';

export const approvalRouter = Router();

// GET /api/v1/approvals/requests
approvalRouter.get('/requests', authenticate, (req: Request, res: Response) => {
  const status = req.query.status as string | undefined;
  let requests = db.approvalRequests;
  if (status) {
    requests = requests.filter(r => r.status.toLowerCase() === status.toLowerCase());
  }

  const enriched = requests.map(r => {
    const requester = db.users.find(u => u.id === r.requestedBy);
    let details: any = null;
    if (r.entityType === 'PURCHASE_ORDER') {
      const po = db.purchaseOrders.find(p => p.id === r.entityId);
      details = po ? { number: po.poNumber, total: po.totalAmount } : null;
    }
    return {
      ...r,
      requesterName: requester ? `${requester.firstName} ${requester.lastName}` : 'Unknown',
      details
    };
  });

  return res.json({ success: true, data: enriched });
});

// POST /api/v1/approvals/requests/:id/decide
approvalRouter.post('/requests/:id/decide', authenticate, requireRole(['department manager', 'finance officer', 'ERP administrator']), (req: Request, res: Response) => {
  const { decision, comments } = req.body;
  if (!decision || !['APPROVE', 'REJECT'].includes(decision)) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_DECISION', message: "Decision must be 'APPROVE' or 'REJECT'" } });
  }

  const request = db.approvalRequests.find(r => r.id === req.params.id);
  if (!request) {
    return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Approval request not found' } });
  }

  if (request.status !== 'PENDING') {
    return res.status(400).json({ success: false, error: { code: 'ALREADY_DECIDED', message: `Request is already ${request.status}` } });
  }

  request.status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  request.approverId = req.user!.id;
  request.comments = comments || '';
  request.decidedAt = new Date().toISOString();

  // Apply to target entity
  if (request.entityType === 'PURCHASE_ORDER') {
    if (decision === 'APPROVE') {
      ProcurementService.approvePurchaseOrder(request.entityId, req.user!.id, req.user!.role, req.user!.approvalLimit, req.correlationId);
    } else {
      const po = db.purchaseOrders.find(p => p.id === request.entityId);
      if (po) po.status = 'REJECTED';
    }
  }

  AuditService.record({
    userId: req.user!.id,
    action: `APPROVAL_${decision}`,
    entityType: 'APPROVAL_REQUEST',
    entityId: request.id,
    newState: request,
    correlationId: req.correlationId
  });

  return res.json({ success: true, data: request });
});
