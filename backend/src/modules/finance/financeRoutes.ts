import { Request, Response, Router } from 'express';
import { FinanceService } from './financeService.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

export const financeRouter = Router();

// GET /api/v1/finance/coa
financeRouter.get('/coa', authenticate, (req: Request, res: Response) => {
  const accounts = FinanceService.getChartOfAccounts();
  return res.json({ success: true, data: accounts });
});

// GET /api/v1/finance/periods
financeRouter.get('/periods', authenticate, (req: Request, res: Response) => {
  const periods = FinanceService.getFinancialPeriods();
  return res.json({ success: true, data: periods });
});

// POST /api/v1/finance/periods/:id/close
financeRouter.post('/periods/:id/close', authenticate, requireRole(['finance officer', 'ERP administrator']), (req: Request, res: Response) => {
  try {
    const closed = FinanceService.closeFinancialPeriod(req.params.id, req.user!.id, req.correlationId);
    return res.json({ success: true, data: closed });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: { code: 'PERIOD_CLOSE_FAILED', message: err.message } });
  }
});

// GET /api/v1/finance/journals
financeRouter.get('/journals', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: (FinanceService as any).db?.journalEntries || [] });
});

// POST /api/v1/finance/journals
financeRouter.post('/journals', authenticate, requireRole(['finance officer', 'ERP administrator']), (req: Request, res: Response) => {
  try {
    const entry = FinanceService.postJournalEntry({
      ...req.body,
      userId: req.user?.id,
      correlationId: req.correlationId
    });
    return res.status(201).json({ success: true, data: entry });
  } catch (err: any) {
    return res.status(400).json({
      success: false,
      error: { code: 'JOURNAL_VALIDATION_ERROR', message: err.message, correlationId: req.correlationId }
    });
  }
});

// GET /api/v1/finance/trial-balance
financeRouter.get('/trial-balance', authenticate, (req: Request, res: Response) => {
  const tb = FinanceService.getTrialBalance();
  return res.json({ success: true, data: tb });
});
