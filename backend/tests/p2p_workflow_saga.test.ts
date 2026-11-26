import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/db/index.js';

describe('Assessment 07 & Capstone Challenge: Cross-Module Workflow Saga & Compensation', () => {
  let adminToken: string;

  beforeEach(async () => {
    db.reset();
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@enterprisex.io', password: 'Admin@123456' });
    adminToken = loginRes.body.data.accessToken;
  });

  it('successfully executes end-to-end Purchase-to-Pay workflow across all modules', async () => {
    // Create new PO
    const poRes = await request(app)
      .post('/api/v1/procurement/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        vendorId: 'ven-001',
        warehouseId: 'wh-001',
        items: [{ productId: 'prod-002', quantityOrdered: 50, unitPrice: 160 }]
      });

    const poId = poRes.body.data.id;

    // Execute complete P2P Saga
    const wfRes = await request(app)
      .post('/api/v1/workflows/purchase-to-pay')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        poId,
        warehouseId: 'wh-001',
        invoiceNumber: 'BILL-P2P-SUCCESS-001'
      });

    expect(wfRes.status).toBe(200);
    expect(wfRes.body.data.status).toBe('COMPLETED');
    expect(wfRes.body.data.completedSteps).toEqual([
      'APPROVE_PO',
      'GOODS_RECEIPT',
      'MATCH_AND_BILL',
      'SETTLE_PAYMENT'
    ]);

    // Verify trial balance remains 100% balanced after complete lifecycle
    const tbRes = await request(app)
      .get('/api/v1/finance/trial-balance')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(tbRes.body.data.isBalanced).toBe(true);
    expect(tbRes.body.data.variance).toBe(0);
  });

  it('safely compensates and rolls back inventory and ledger when failure occurs downstream', async () => {
    // Capture starting stock of prod-002 in wh-001
    const initialStock = db.stockLevels.find(s => s.warehouseId === 'wh-001' && s.productId === 'prod-002')!.onHandQty;

    // Create new PO
    const poRes = await request(app)
      .post('/api/v1/procurement/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        vendorId: 'ven-001',
        warehouseId: 'wh-001',
        items: [{ productId: 'prod-002', quantityOrdered: 30, unitPrice: 160 }]
      });

    const poId = poRes.body.data.id;

    // Execute P2P with injected failure at MATCH_AND_BILL
    const wfRes = await request(app)
      .post('/api/v1/workflows/purchase-to-pay')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        poId,
        warehouseId: 'wh-001',
        invoiceNumber: 'BILL-FAIL-TEST-002',
        failAtStep: 'MATCH_AND_BILL' // Simulated failure point
      });

    expect(wfRes.status).toBe(422);
    expect(wfRes.body.data.status).toBe('COMPENSATED');
    expect(wfRes.body.data.completedSteps).toContain('GOODS_RECEIPT');
    expect(wfRes.body.data.failedStep).toBe('MATCH_AND_BILL');

    // VERIFY SAGA COMPENSATION:
    // 1. Stock quantity must be restored to initial level
    const currentStock = db.stockLevels.find(s => s.warehouseId === 'wh-001' && s.productId === 'prod-002')!.onHandQty;
    expect(currentStock).toBe(initialStock);

    // 2. Compensation reversal stock movement must be present
    const revMovement = db.stockMovements.find(m => m.movementType === 'COMPENSATION_REVERSAL');
    expect(revMovement).toBeDefined();
    expect(revMovement?.quantity).toBe(-30);

    // 3. Accounting trial balance must still be in zero variance equilibrium
    const tbRes = await request(app)
      .get('/api/v1/finance/trial-balance')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(tbRes.body.data.isBalanced).toBe(true);
    expect(tbRes.body.data.variance).toBe(0);
  });
});
