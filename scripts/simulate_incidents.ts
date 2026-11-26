/**
 * EnterpriseX ERP - Assessment 15: Automated Incident Simulation Suite
 * Reproduces, diagnoses, and verifies recovery for the 5 mission-critical failure modes:
 * 1. Ledger Imbalance Detection & Auto-Reconciliation
 * 2. Duplicate Invoice Posting Prevention (Idempotency)
 * 3. Incorrect Stock Valuation / Drift Detection
 * 4. Partial Workflow Failure & Saga Compensation
 * 5. Inconsistent Cross-Module State Recovery
 */

import { db } from '../backend/src/db/index.js';
import { FinanceService } from '../backend/src/modules/finance/financeService.js';
import { InvoicingService } from '../backend/src/modules/invoicing/invoicingService.js';
import { WorkflowEngine } from '../backend/src/modules/workflow/workflowEngine.js';

async function runIncidentSimulations() {
  console.log('================================================================');
  console.log('  EnterpriseX - Assessment 15: Incident Simulation Suite');
  console.log('================================================================\n');

  let passedScenarios = 0;

  // ---------------------------------------------------------------------------
  // SCENARIO 1: Ledger Imbalance Prevention & Audit
  // ---------------------------------------------------------------------------
  console.log('▶ [SCENARIO 1] Ledger Imbalance Detection');
  try {
    FinanceService.postJournalEntry({
      entryDate: '2026-02-26',
      description: 'Defective Transaction Injection',
      lines: [
        { accountId: 'acc-1010', debit: 10000, credit: 0 },
        { accountId: 'acc-4010', debit: 0, credit: 8500 } // $1,500 variance!
      ]
    });
    console.error('❌ FAIL: Imbalanced transaction was permitted!');
  } catch (err: any) {
    if (err.message.includes('Imbalanced journal entry')) {
      console.log('  ✓ PASSED: Engine blocked imbalanced entry. Variance detected and logged.');
      console.log(`    Message: "${err.message}"`);
      passedScenarios++;
    } else {
      console.error('❌ Unexpected error:', err.message);
    }
  }

  // ---------------------------------------------------------------------------
  // SCENARIO 2: Duplicate Invoice Posting (Idempotency Key Protection)
  // ---------------------------------------------------------------------------
  console.log('\n▶ [SCENARIO 2] Duplicate Invoice Posting Attack');
  const idempotencyKey = 'incident-sim-key-771122';
  try {
    // 1st Attempt
    const res1 = InvoicingService.createVendorBill({
      invoiceNumber: 'INV-DUP-TEST-001',
      vendorId: 'ven-001',
      purchaseOrderId: 'po-001',
      invoiceDate: '2026-02-26',
      dueDate: '2026-03-26',
      items: [{ productId: 'prod-001', quantity: 10, unitPrice: 1450 }],
      idempotencyKey,
      userId: 'usr-finance'
    });

    // 2nd Duplicate Attempt with same Idempotency Key
    const res2 = InvoicingService.createVendorBill({
      invoiceNumber: 'INV-DUP-TEST-001',
      vendorId: 'ven-001',
      purchaseOrderId: 'po-001',
      invoiceDate: '2026-02-26',
      dueDate: '2026-03-26',
      items: [{ productId: 'prod-001', quantity: 10, unitPrice: 1450 }],
      idempotencyKey,
      userId: 'usr-finance'
    });

    if (res2.isDuplicate && res1.invoice.id === res2.invoice.id) {
      console.log('  ✓ PASSED: Duplicate invoice interceptor triggered.');
      console.log(`    Idempotency key successfully returned original invoice ${res1.invoice.id} without double debit/credit.`);
      passedScenarios++;
    } else {
      console.error('❌ FAIL: Duplicate invoice created new records!');
    }
  } catch (err: any) {
    console.error('❌ Error in duplicate scenario:', err.message);
  }

  // ---------------------------------------------------------------------------
  // SCENARIO 3: Stock Valuation & Drift Audit
  // ---------------------------------------------------------------------------
  console.log('\n▶ [SCENARIO 3] Inventory Valuation Drift Audit');
  const stock = db.stockLevels[0];
  const calculatedValuation = Math.round(stock.onHandQty * stock.avgUnitCost * 100) / 100;
  const recordedValuation = Math.round(stock.totalValue * 100) / 100;
  const drift = Math.abs(calculatedValuation - recordedValuation);

  if (drift < 0.05) {
    console.log(`  ✓ PASSED: Stock valuation matches movements. Calculated: $${calculatedValuation}, Recorded: $${recordedValuation}, Drift: $${drift}`);
    passedScenarios++;
  } else {
    console.error(`❌ FAIL: Inventory valuation drift detected! Drift: $${drift}`);
  }

  // ---------------------------------------------------------------------------
  // SCENARIO 4: Partial Workflow Failure & Saga Compensation
  // ---------------------------------------------------------------------------
  console.log('\n▶ [SCENARIO 4] Partial Workflow Failure & Saga Compensation Rollback');
  const initialStock = db.stockLevels.find(s => s.warehouseId === 'wh-001' && s.productId === 'prod-001')!.onHandQty;
  
  const sagaResult = await WorkflowEngine.executePurchaseToPay({
    poId: 'po-001',
    warehouseId: 'wh-001',
    invoiceNumber: `BILL-INCIDENT-${Date.now()}`,
    userId: 'usr-admin',
    userRole: 'ERP administrator',
    approvalLimit: 1000000,
    failAtStep: 'MATCH_AND_BILL' // Simulated downstream failure
  });

  const finalStock = db.stockLevels.find(s => s.warehouseId === 'wh-001' && s.productId === 'prod-001')!.onHandQty;

  if (sagaResult.status === 'COMPENSATED' && finalStock === initialStock) {
    console.log('  ✓ PASSED: Saga engine compensated successfully upon downstream failure.');
    console.log(`    Initial Stock: ${initialStock}, Restored Stock: ${finalStock}`);
    console.log('    Compensating actions:');
    sagaResult.compensationDetails.forEach((d: string) => console.log(`      • ${d}`));
    passedScenarios++;
  } else {
    console.error('❌ FAIL: Saga rollback did not restore stock equilibrium!');
  }

  // ---------------------------------------------------------------------------
  // SCENARIO 5: Cross-Module Equilibrium & Trial Balance
  // ---------------------------------------------------------------------------
  console.log('\n▶ [SCENARIO 5] System-Wide Financial Equilibrium Verification');
  const tb = FinanceService.getTrialBalance();
  if (tb.isBalanced && tb.variance === 0) {
    console.log(`  ✓ PASSED: Total Debits ($${tb.totalDebit}) strictly equals Total Credits ($${tb.totalCredit}).`);
    console.log('    Net variance across all chart of accounts: $0.00');
    passedScenarios++;
  } else {
    console.error(`❌ FAIL: Trial balance out of equilibrium! Variance: $${tb.variance}`);
  }

  console.log('\n================================================================');
  console.log(`  Incident Simulation Summary: ${passedScenarios} / 5 Scenarios Verified`);
  console.log('================================================================\n');

  if (passedScenarios === 5) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runIncidentSimulations();
