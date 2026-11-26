import { db } from '../../db/index.js';
import { v4 as uuidv4 } from 'uuid';
import { AuditService } from '../audit/auditService.js';

export interface JournalLineInput {
  accountId: string;
  description?: string;
  debit: number;
  credit: number;
}

export interface JournalEntryInput {
  periodId?: string;
  entryDate: string;
  description: string;
  referenceType?: string;
  referenceId?: string;
  lines: JournalLineInput[];
  userId?: string;
  correlationId?: string;
}

export class FinanceService {
  static getChartOfAccounts() {
    return db.chartOfAccounts.map(acc => {
      // Calculate real-time balance from journal lines
      let totalDebit = 0;
      let totalCredit = 0;
      for (const entry of db.journalEntries) {
        if (entry.status === 'POSTED') {
          for (const line of entry.lines || []) {
            if (line.accountId === acc.id) {
              totalDebit += Number(line.debit || 0);
              totalCredit += Number(line.credit || 0);
            }
          }
        }
      }
      
      let balance = 0;
      if (acc.accountType === 'ASSET' || acc.accountType === 'EXPENSE') {
        balance = totalDebit - totalCredit;
      } else {
        balance = totalCredit - totalDebit;
      }

      return {
        ...acc,
        totalDebit: Math.round(totalDebit * 100) / 100,
        totalCredit: Math.round(totalCredit * 100) / 100,
        currentBalance: Math.round(balance * 100) / 100
      };
    });
  }

  static getFinancialPeriods() {
    return db.financialPeriods;
  }

  static closeFinancialPeriod(periodId: string, userId: string, correlationId?: string) {
    const period = db.financialPeriods.find(p => p.id === periodId);
    if (!period) {
      throw new Error(`Financial period ${periodId} not found`);
    }
    if (period.isClosed) {
      throw new Error(`Financial period ${period.periodCode} is already closed`);
    }

    period.isClosed = true;
    period.closedAt = new Date().toISOString();
    period.closedBy = userId;

    AuditService.record({
      userId,
      action: 'CLOSE_FINANCIAL_PERIOD',
      entityType: 'FINANCIAL_PERIOD',
      entityId: period.id,
      newState: period,
      correlationId
    });

    return period;
  }

  static postJournalEntry(input: JournalEntryInput) {
    if (!input.lines || input.lines.length < 2) {
      throw new Error('A journal entry must contain at least two transaction lines (double-entry requirement)');
    }

    // Calculate debits and credits with cents precision
    let sumDebit = 0;
    let sumCredit = 0;

    // 1. Calculate debits and credits with cents precision and check balance first
    for (const line of input.lines) {
      const debit = Math.round(Number(line.debit || 0) * 100) / 100;
      const credit = Math.round(Number(line.credit || 0) * 100) / 100;

      if (debit < 0 || credit < 0) {
        throw new Error('Negative debit or credit amounts are not permitted');
      }
      if (debit > 0 && credit > 0) {
        throw new Error('A single journal line cannot contain both debit and credit amounts');
      }
      if (debit === 0 && credit === 0) {
        throw new Error('Journal line amount must be greater than zero');
      }

      sumDebit += debit;
      sumCredit += credit;
    }

    sumDebit = Math.round(sumDebit * 100) / 100;
    sumCredit = Math.round(sumCredit * 100) / 100;

    if (Math.abs(sumDebit - sumCredit) > 0.001) {
      throw new Error(`Imbalanced journal entry! Total Debits ($${sumDebit.toFixed(2)}) must equal Total Credits ($${sumCredit.toFixed(2)}). Net variance: $${Math.abs(sumDebit - sumCredit).toFixed(2)}`);
    }

    // 2. Validate all accounts exist
    for (const line of input.lines) {
      const account = db.chartOfAccounts.find(a => a.id === line.accountId);
      if (!account) {
        throw new Error(`Account ID ${line.accountId} does not exist in Chart of Accounts`);
      }
    }

    // Verify financial period is not closed
    const entryDate = new Date(input.entryDate);
    const activePeriod = db.financialPeriods.find(p => {
      const start = new Date(p.startDate);
      const end = new Date(p.endDate);
      return entryDate >= start && entryDate <= end;
    });

    if (activePeriod && activePeriod.isClosed) {
      throw new Error(`Cannot post transaction: Financial period ${activePeriod.periodCode} is CLOSED for audit`);
    }

    const nextSeq = db.journalEntries.length + 1;
    const year = entryDate.getFullYear() || 2026;
    const entryNumber = `JE-${year}-${String(nextSeq).padStart(4, '0')}`;

    const newEntry = {
      id: `je-${uuidv4().substring(0, 8)}`,
      organizationId: 'org-001',
      periodId: activePeriod?.id || 'per-2026-02',
      entryNumber,
      entryDate: input.entryDate,
      status: 'POSTED',
      description: input.description,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      totalDebit: sumDebit,
      totalCredit: sumCredit,
      createdBy: input.userId || 'system',
      createdAt: new Date().toISOString(),
      lines: input.lines.map((l, idx) => ({
        id: `jl-${uuidv4().substring(0, 8)}`,
        accountId: l.accountId,
        lineNumber: idx + 1,
        description: l.description || input.description,
        debit: Math.round(Number(l.debit || 0) * 100) / 100,
        credit: Math.round(Number(l.credit || 0) * 100) / 100
      }))
    };

    db.journalEntries.push(newEntry);

    AuditService.record({
      userId: input.userId,
      action: 'POST_JOURNAL_ENTRY',
      entityType: 'JOURNAL_ENTRY',
      entityId: newEntry.id,
      newState: newEntry,
      correlationId: input.correlationId
    });

    return newEntry;
  }

  static getTrialBalance() {
    const coa = this.getChartOfAccounts();
    let totalDebit = 0;
    let totalCredit = 0;

    const rows = coa.map(acc => {
      totalDebit += acc.totalDebit;
      totalCredit += acc.totalCredit;
      return {
        accountId: acc.id,
        accountCode: acc.accountCode,
        accountName: acc.accountName,
        accountType: acc.accountType,
        debit: acc.totalDebit,
        credit: acc.totalCredit,
        netBalance: acc.currentBalance
      };
    });

    return {
      asOfDate: new Date().toISOString().split('T')[0],
      isBalanced: Math.abs(totalDebit - totalCredit) < 0.01,
      totalDebit: Math.round(totalDebit * 100) / 100,
      totalCredit: Math.round(totalCredit * 100) / 100,
      variance: Math.round(Math.abs(totalDebit - totalCredit) * 100) / 100,
      accounts: rows
    };
  }
}
