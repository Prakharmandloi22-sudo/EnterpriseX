import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/db/index.js';

describe('Assessment 01 & 04: Authentication, RBAC & Approval Thresholds', () => {
  beforeEach(() => {
    db.reset();
  });

  it('authenticates user with valid credentials and issues JWT token', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@enterprisex.io', password: 'Admin@123456' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.role).toBe('ERP administrator');
    expect(res.body.data.user.approvalLimit).toBe(1000000);
  });

  it('rejects authentication with invalid credentials', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@enterprisex.io', password: 'WrongPassword999' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('enforces RBAC: prevents warehouse operator from posting finance journals', async () => {
    // 1. Login as warehouse operator
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'warehouse@enterprisex.io', password: 'Admin@123456' });

    const whToken = loginRes.body.data.accessToken;

    // 2. Attempt to post journal entry
    const journalRes = await request(app)
      .post('/api/v1/finance/journals')
      .set('Authorization', `Bearer ${whToken}`)
      .send({
        entryDate: '2026-02-15',
        description: 'Unauthorized Entry',
        lines: [
          { accountId: 'acc-1010', debit: 100, credit: 0 },
          { accountId: 'acc-4010', debit: 0, credit: 100 }
        ]
      });

    expect(journalRes.status).toBe(403);
    expect(journalRes.body.error.code).toBe('FORBIDDEN');
  });

  it('enforces approval limit: triggers approval request when PO exceeds user limit', async () => {
    // Procurement officer Marcus Chen has approvalLimit = $25,000
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'procurement@enterprisex.io', password: 'Admin@123456' });

    const token = loginRes.body.data.accessToken;

    // Create PO of 20 Blade servers * $1450 = $29,000 (+ tax = $31,320) > $25,000
    const poRes = await request(app)
      .post('/api/v1/procurement/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        vendorId: 'ven-001',
        warehouseId: 'wh-001',
        items: [{ productId: 'prod-001', quantityOrdered: 20, unitPrice: 1450 }]
      });

    expect(poRes.status).toBe(201);
    expect(poRes.body.data.status).toBe('PENDING_APPROVAL');

    // Verify approval request was logged for manager
    const aprRes = await request(app)
      .get('/api/v1/approvals/requests?status=PENDING')
      .set('Authorization', `Bearer ${token}`);

    expect(aprRes.status).toBe(200);
    const pendingPoReq = aprRes.body.data.find((r: any) => r.entityId === poRes.body.data.id);
    expect(pendingPoReq).toBeDefined();
    expect(pendingPoReq.amount).toBe(poRes.body.data.totalAmount);
  });
});
