import { Request, Response, Router } from 'express';
import { AuditService } from './auditService.js';
import { authenticate } from '../../middleware/auth.js';

export const auditRouter = Router();

// GET /api/v1/audit/logs
auditRouter.get('/logs', authenticate, (req: Request, res: Response) => {
  const entityType = req.query.entityType as string | undefined;
  const entityId = req.query.entityId as string | undefined;
  const history = AuditService.getHistory(entityType, entityId);
  return res.json({ success: true, data: history });
});
