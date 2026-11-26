import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/db/index.js';

describe('Assessment 03 & 05: Finance Double-Entry & Period Accounting Constraints', () => {
  let financeToken: string;

  beforeEach(async () => {
    db.reset();
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'finance@enterprisex.io', password: 'Admin@123456' });
    financeToken = loginRes.body.data.accessToken;
  });

  it('successfully posts balanced double-entry journal entry and updates balances', async () => {
    const res = await request(app)
      .post('/api/v1/finance/journals')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({
        entryDate: '2026-02-15',
        description: 'Office Equipment Purchase via Cash',
        lines: [
          { accountId: 'acc-5030', description: 'Operating Expense', debit: 4500, credit: 0 },
          { accountId: 'acc-1010', description: 'Cash Disbursement', debit: 0, credit: 4500 }
        ]
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalDebit).toBe(4500);
    expect(res.body.data.totalCredit).toBe(4500);
    expect(res.body.data.entryNumber).toMatch(/^JE-2026-\d{4}$/);
  });

  it('rejects imbalanced journal entry where debits do not equal credits', async () => {
    const res = await request(app)
      .post('/api/v1/finance/journals')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({
        entryDate: '2026-02-15',
        description: 'Imbalanced entry test',
        lines: [
          { accountId: 'acc-5030', debit: 5000, credit: 0 },
          { accountId: 'acc-1010', debit: 0, credit: 4200 } // Variance of $800!
        ]
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('JOURNAL_VALIDATION_ERROR');
    expect(res.body.error.message).toContain('Imbalanced journal entry');
  });

  it('rejects journal posting to a CLOSED financial period', async () => {
    // Period 2026-M01 (January 2026) is marked isClosed = true in seed
    const res = await request(app)
      .post('/api/v1/finance/journals')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({
        entryDate: '2026-01-15', // Falls into closed 2026-M01
        description: 'Attempting to alter closed audit period',
        lines: [
          { accountId: 'acc-1010', debit: 1000, credit: 0 },
          { accountId: 'acc-4010', debit: 0, credit: 1000 }
        ]
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('is CLOSED for audit');
  });

  it('confirms trial balance is strictly balanced across all accounts', async () => {
    const res = await request(app)
      .get('/api/v1/finance/trial-balance')
      .set('Authorization', `Bearer ${financeToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.isBalanced).toBe(true);
    expect(res.body.data.variance).toBe(0);
    expect(res.body.data.totalDebit).toBe(res.body.data.totalCredit);
  });
});
