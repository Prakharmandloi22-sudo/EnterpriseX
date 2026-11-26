import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/db/index.js';

describe('Assessment 08 & 15: Invoicing Idempotency, 3-Way Match & Incident Prevention', () => {
  let financeToken: string;

  beforeEach(async () => {
    db.reset();
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'finance@enterprisex.io', password: 'Admin@123456' });
    financeToken = loginRes.body.data.accessToken;
  });

  it('prevents duplicate invoice postings using Idempotency-Key', async () => {
    // Receive goods for existing po-001
    await request(app)
      .post('/api/v1/inventory/receipts')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({
        purchaseOrderId: 'po-001',
        warehouseId: 'wh-001',
        items: [{ productId: 'prod-001', quantityReceived: 10, unitCost: 1450 }]
      });

    const idempotencyKey = 'unique-key-inv-tx-999888';

    // First Bill Posting
    const res1 = await request(app)
      .post('/api/v1/invoicing/bills')
      .set('Authorization', `Bearer ${financeToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({
        invoiceNumber: 'INV-ACME-888',
        vendorId: 'ven-001',
        purchaseOrderId: 'po-001',
        invoiceDate: '2026-02-16',
        dueDate: '2026-03-16',
        items: [{ productId: 'prod-001', quantity: 10, unitPrice: 1450 }]
      });

    expect(res1.status).toBe(201);
    expect(res1.body.data.idempotencyKey).toBe(idempotencyKey);
    const invoiceId = res1.body.data.id;

    // Duplicate Bill Posting with same idempotency key
    const res2 = await request(app)
      .post('/api/v1/invoicing/bills')
      .set('Authorization', `Bearer ${financeToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({
        invoiceNumber: 'INV-ACME-888',
        vendorId: 'ven-001',
        purchaseOrderId: 'po-001',
        invoiceDate: '2026-02-16',
        dueDate: '2026-03-16',
        items: [{ productId: 'prod-001', quantity: 10, unitPrice: 1450 }]
      });

    // Should return 200 with idempotent replay flag and the SAME invoice ID
    expect(res2.status).toBe(200);
    expect(res2.body.isIdempotentReplay).toBe(true);
    expect(res2.body.data.id).toBe(invoiceId);

    // Verify only ONE invoice was saved
    const allInvoices = db.invoices.filter(i => i.idempotencyKey === idempotencyKey);
    expect(allInvoices.length).toBe(1);
  });
});
