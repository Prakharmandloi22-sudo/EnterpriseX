import { Request, Response, Router } from 'express';
import { db } from '../../db/index.js';
import { v4 as uuidv4 } from 'uuid';
import { authenticate } from '../../middleware/auth.js';
import { FinanceService } from '../finance/financeService.js';
import { AuditService } from '../audit/auditService.js';

export const integrationRouter = Router();

// 1. Email Mock Service with Retry Tracking
integrationRouter.post('/email/send', authenticate, (req: Request, res: Response) => {
  const { to, subject, template, payload } = req.body;
  if (!to || !subject) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_INPUT', message: 'Recipient "to" and "subject" required' } });
  }

  const message = {
    id: `msg-${uuidv4().substring(0, 8)}`,
    channel: 'EMAIL',
    referenceId: to,
    payload: { to, subject, template, payload },
    status: 'SENT',
    attempts: 1,
    createdAt: new Date().toISOString()
  };
  db.integrationMessages.unshift(message);

  return res.json({ success: true, message: 'Email queued and dispatched successfully', data: message });
});

// 2. Document Storage Mock with Metadata & Validation
integrationRouter.post('/storage/upload', authenticate, (req: Request, res: Response) => {
  const { filename, mimeType, documentType, entityId, sizeBytes } = req.body;
  if (!filename || !documentType) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_INPUT', message: 'filename and documentType required' } });
  }

  // Validate allowed extensions
  const allowedExtensions = ['.pdf', '.png', '.jpg', '.jpeg', '.csv', '.xlsx'];
  const hasValidExt = allowedExtensions.some(ext => filename.toLowerCase().endsWith(ext));
  if (!hasValidExt) {
    return res.status(400).json({
      success: false,
      error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: `Only ${allowedExtensions.join(', ')} files are permitted` }
    });
  }

  const fileDoc = {
    id: `doc-${uuidv4().substring(0, 8)}`,
    channel: 'STORAGE',
    referenceId: entityId || 'general',
    payload: {
      filename,
      mimeType: mimeType || 'application/octet-stream',
      documentType,
      sizeBytes: sizeBytes || 10240,
      url: `/uploads/${uuidv4()}-${filename}`
    },
    status: 'SENT',
    attempts: 1,
    createdAt: new Date().toISOString()
  };
  db.integrationMessages.unshift(fileDoc);

  return res.status(201).json({ success: true, data: fileDoc });
});

// 3. Vendor API Mock with Simulated Network Retry Handling
integrationRouter.post('/vendor-api/dispatch-order', authenticate, async (req: Request, res: Response) => {
  const { poId, simulateError } = req.body;
  const po = db.purchaseOrders.find(p => p.id === poId);
  if (!po) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'PO not found' } });

  // Simulate transient network error and retry logic
  let attempts = 0;
  let succeeded = false;
  let lastError = null;

  while (attempts < 3 && !succeeded) {
    attempts++;
    if (simulateError && attempts < 3) {
      lastError = `Attempt ${attempts}: Vendor gateway 503 Service Unavailable (retrying with exponential backoff)`;
      continue;
    }
    succeeded = true;
  }

  const message = {
    id: `vnd-${uuidv4().substring(0, 8)}`,
    channel: 'VENDOR_API',
    referenceId: po.poNumber,
    payload: { poNumber: po.poNumber, vendorId: po.vendorId, total: po.totalAmount },
    status: succeeded ? 'SENT' : 'FAILED',
    attempts,
    lastError: succeeded ? null : lastError,
    createdAt: new Date().toISOString()
  };
  db.integrationMessages.unshift(message);

  return res.json({
    success: succeeded,
    data: {
      dispatched: succeeded,
      totalAttempts: attempts,
      vendorAcknowledgment: succeeded ? `ACK-VEND-${uuidv4().substring(0, 8).toUpperCase()}` : null,
      message
    }
  });
});

// 4. Accounting Ledger Export (CSV & JSON)
integrationRouter.get('/accounting/export', authenticate, (req: Request, res: Response) => {
  const format = (req.query.format as string) || 'json';
  const entries = db.journalEntries;

  if (format === 'csv') {
    let csv = 'EntryNumber,EntryDate,Status,Description,TotalDebit,TotalCredit\n';
    entries.forEach(e => {
      csv += `"${e.entryNumber}","${e.entryDate}","${e.status}","${e.description}",${e.totalDebit},${e.totalCredit}\n`;
    });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="general_ledger_export.csv"');
    return res.send(csv);
  }

  return res.json({
    success: true,
    data: {
      exportTimestamp: new Date().toISOString(),
      organizationCode: 'ENT-GLOBAL',
      entryCount: entries.length,
      entries
    }
  });
});

// 5. Accounting Ledger Import with Double-Entry Validation
integrationRouter.post('/accounting/import', authenticate, (req: Request, res: Response) => {
  const { entries } = req.body;
  if (!entries || !Array.isArray(entries)) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_INPUT', message: 'Array of entries required' } });
  }

  const imported: any[] = [];
  const errors: any[] = [];

  for (let idx = 0; idx < entries.length; idx++) {
    const raw = entries[idx];
    try {
      const entry = FinanceService.postJournalEntry({
        entryDate: raw.entryDate || new Date().toISOString().split('T')[0],
        description: raw.description || `Imported Entry #${idx + 1}`,
        referenceType: 'DATA_IMPORT',
        lines: raw.lines,
        userId: req.user!.id,
        correlationId: req.correlationId
      });
      imported.push(entry);
    } catch (err: any) {
      errors.push({ index: idx, error: err.message, raw });
    }
  }

  AuditService.record({
    userId: req.user!.id,
    action: 'IMPORT_JOURNAL_ENTRIES',
    entityType: 'JOURNAL_ENTRY',
    entityId: `batch-${Date.now()}`,
    newState: { importedCount: imported.length, errorCount: errors.length },
    correlationId: req.correlationId
  });

  return res.json({
    success: errors.length === 0,
    data: {
      totalProcessed: entries.length,
      importedCount: imported.length,
      errorCount: errors.length,
      imported,
      errors
    }
  });
});

// GET /api/v1/integrations/logs
integrationRouter.get('/logs', authenticate, (req: Request, res: Response) => {
  return res.json({ success: true, data: db.integrationMessages });
});
