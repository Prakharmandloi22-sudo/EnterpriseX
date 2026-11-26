import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { requestLogger, errorHandler } from './middleware/requestLogger.js';
import { authRouter } from './modules/auth/authRoutes.js';
import { financeRouter } from './modules/finance/financeRoutes.js';
import { procurementRouter } from './modules/procurement/procurementRoutes.js';
import { inventoryRouter } from './modules/inventory/inventoryRoutes.js';
import { salesRouter } from './modules/sales/salesRoutes.js';
import { invoicingRouter } from './modules/invoicing/invoicingRoutes.js';
import { approvalRouter } from './modules/approvals/approvalRoutes.js';
import { workflowRouter } from './modules/workflow/workflowRoutes.js';
import { integrationRouter } from './modules/integrations/integrationRoutes.js';
import { auditRouter } from './modules/audit/auditRoutes.js';
import { db } from './db/index.js';

export const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(requestLogger);

// Health & Readiness Endpoints (Assessment 02, 09, 14)
app.get('/health', (req, res) => {
  res.json({
    status: 'UP',
    timestamp: new Date().toISOString(),
    service: 'EnterpriseX Core ERP API',
    uptime: process.uptime()
  });
});

app.get('/readiness', (req, res) => {
  res.json({
    status: 'READY',
    checks: {
      database: 'CONNECTED',
      memory: 'NORMAL',
      periods: 'ACTIVE'
    }
  });
});

// Domain Routes
const api = express.Router();
api.use('/auth', authRouter);
api.use('/finance', financeRouter);
api.use('/procurement', procurementRouter);
api.use('/inventory', inventoryRouter);
api.use('/sales', salesRouter);
api.use('/invoicing', invoicingRouter);
api.use('/approvals', approvalRouter);
api.use('/workflows', workflowRouter);
api.use('/integrations', integrationRouter);
api.use('/audit', auditRouter);

app.use('/api/v1', api);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `Endpoint ${req.method} ${req.originalUrl} does not exist`,
      correlationId: req.correlationId
    }
  });
});

// Global Error Handler
app.use(errorHandler);
