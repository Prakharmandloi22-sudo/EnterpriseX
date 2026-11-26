import { v4 as uuidv4 } from 'uuid';

export interface QueryResult<T = any> {
  rows: T[];
  rowCount: number;
}

export interface IDatabase {
  query<T = any>(sql: string, params?: any[]): Promise<QueryResult<T>>;
  transaction<T>(callback: (trx: IDatabase) => Promise<T>): Promise<T>;
  reset(): void;
}

// In-Memory Database store with strict schema types and indexes
class InMemoryDatabase implements IDatabase {
  public organizations: any[] = [];
  public branches: any[] = [];
  public departments: any[] = [];
  public warehouses: any[] = [];
  public users: any[] = [];
  public roles: any[] = [];
  public permissions: any[] = [];
  public userRoles: any[] = [];
  public auditLogs: any[] = [];
  public chartOfAccounts: any[] = [];
  public financialPeriods: any[] = [];
  public journalEntries: any[] = [];
  public journalLines: any[] = [];
  public vendors: any[] = [];
  public customers: any[] = [];
  public products: any[] = [];
  public stockLevels: any[] = [];
  public stockMovements: any[] = [];
  public purchaseOrders: any[] = [];
  public purchaseOrderItems: any[] = [];
  public goodsReceipts: any[] = [];
  public goodsReceiptItems: any[] = [];
  public invoices: any[] = [];
  public invoiceItems: any[] = [];
  public payments: any[] = [];
  public salesOrders: any[] = [];
  public salesOrderItems: any[] = [];
  public approvalRules: any[] = [];
  public approvalRequests: any[] = [];
  public workflowInstances: any[] = [];
  public workflowStepLogs: any[] = [];
  public integrationMessages: any[] = [];

  constructor() {
    this.seed();
  }

  public reset() {
    this.organizations = [];
    this.branches = [];
    this.departments = [];
    this.warehouses = [];
    this.users = [];
    this.roles = [];
    this.permissions = [];
    this.userRoles = [];
    this.auditLogs = [];
    this.chartOfAccounts = [];
    this.financialPeriods = [];
    this.journalEntries = [];
    this.journalLines = [];
    this.vendors = [];
    this.customers = [];
    this.products = [];
    this.stockLevels = [];
    this.stockMovements = [];
    this.purchaseOrders = [];
    this.purchaseOrderItems = [];
    this.goodsReceipts = [];
    this.goodsReceiptItems = [];
    this.invoices = [];
    this.invoiceItems = [];
    this.payments = [];
    this.salesOrders = [];
    this.salesOrderItems = [];
    this.approvalRules = [];
    this.approvalRequests = [];
    this.workflowInstances = [];
    this.workflowStepLogs = [];
    this.integrationMessages = [];
    this.seed();
  }

  public seed() {
    // 1. Organization & Hierarchy
    this.organizations.push({
      id: 'org-001',
      code: 'ENT-GLOBAL',
      name: 'EnterpriseX Global Holdings Inc.',
      taxId: 'US-987654321',
      baseCurrency: 'USD',
      fiscalYearStartMonth: 1,
      createdAt: new Date().toISOString()
    });

    this.branches.push(
      { id: 'br-001', organizationId: 'org-001', code: 'HQ-NY', name: 'New York Corporate HQ', address: '100 Broadway, NY' },
      { id: 'br-002', organizationId: 'org-001', code: 'OPS-CHI', name: 'Chicago Distribution Center', address: '450 Industrial Pkwy, Chicago' }
    );

    this.departments.push(
      { id: 'dept-001', branchId: 'br-001', code: 'EXEC', name: 'Executive Management' },
      { id: 'dept-002', branchId: 'br-001', code: 'FIN', name: 'Finance & Accounting' },
      { id: 'dept-003', branchId: 'br-001', code: 'PROC', name: 'Procurement & Sourcing' },
      { id: 'dept-004', branchId: 'br-002', code: 'WH', name: 'Warehouse & Logistics' },
      { id: 'dept-005', branchId: 'br-001', code: 'SALES', name: 'Sales & Accounts' }
    );

    this.warehouses.push(
      { id: 'wh-001', branchId: 'br-002', code: 'WH-MAIN', name: 'Central Logistics Warehouse', location: 'Chicago DC Dock A' },
      { id: 'wh-002', branchId: 'br-001', code: 'WH-EAST', name: 'East Coast Distribution Hub', location: 'Newark Hub Dock 4' }
    );

    // 2. Roles
    this.roles.push(
      { id: 'role-admin', name: 'ERP administrator', description: 'Full system access' },
      { id: 'role-finance', name: 'finance officer', description: 'General ledger, journal postings, approvals' },
      { id: 'role-procure', name: 'Procurement officer', description: 'Vendor management, POs' },
      { id: 'role-warehouse', name: 'warehouse operator', description: 'Goods receipt, inventory counts' },
      { id: 'role-sales', name: 'sales user', description: 'Sales orders and customer accounts' },
      { id: 'role-manager', name: 'department manager', description: 'Workflow approvals and spend limits' }
    );

    // 3. Users (Hash for 'Admin@123456')
    const pwdHash = '$2b$10$w0X2O3K6bTshG8z0E87F6.3o5i3LzZ04kHQYJ3nS96qKq1t/nK4kS';
    this.users.push(
      { id: 'usr-admin', organizationId: 'org-001', email: 'admin@enterprisex.io', passwordHash: pwdHash, firstName: 'Alexander', lastName: 'Vance', role: 'ERP administrator', approvalLimit: 1000000 },
      { id: 'usr-finance', organizationId: 'org-001', email: 'finance@enterprisex.io', passwordHash: pwdHash, firstName: 'Eleanor', lastName: 'Pemberton', role: 'finance officer', approvalLimit: 100000 },
      { id: 'usr-procure', organizationId: 'org-001', email: 'procurement@enterprisex.io', passwordHash: pwdHash, firstName: 'Marcus', lastName: 'Chen', role: 'Procurement officer', approvalLimit: 25000 },
      { id: 'usr-wh', organizationId: 'org-001', email: 'warehouse@enterprisex.io', passwordHash: pwdHash, firstName: 'Dave', lastName: 'Kowalski', role: 'warehouse operator', approvalLimit: 5000 },
      { id: 'usr-sales', organizationId: 'org-001', email: 'sales@enterprisex.io', passwordHash: pwdHash, firstName: 'Sophia', lastName: 'Rodriguez', role: 'sales user', approvalLimit: 50000 },
      { id: 'usr-manager', organizationId: 'org-001', email: 'manager@enterprisex.io', passwordHash: pwdHash, firstName: 'Rachel', lastName: 'Sterling', role: 'department manager', approvalLimit: 250000 }
    );

    // 4. Chart of Accounts
    this.chartOfAccounts.push(
      { id: 'acc-1010', organizationId: 'org-001', accountCode: '1010', accountName: 'Cash & Cash Equivalents', accountType: 'ASSET' },
      { id: 'acc-1020', organizationId: 'org-001', accountCode: '1020', accountName: 'Accounts Receivable', accountType: 'ASSET' },
      { id: 'acc-1030', organizationId: 'org-001', accountCode: '1030', accountName: 'Inventory Asset', accountType: 'ASSET' },
      { id: 'acc-1040', organizationId: 'org-001', accountCode: '1040', accountName: 'Goods Received Not Invoiced (GRNI)', accountType: 'ASSET' },
      { id: 'acc-2010', organizationId: 'org-001', accountCode: '2010', accountName: 'Accounts Payable', accountType: 'LIABILITY' },
      { id: 'acc-2020', organizationId: 'org-001', accountCode: '2020', accountName: 'Sales Tax Payable', accountType: 'LIABILITY' },
      { id: 'acc-3010', organizationId: 'org-001', accountCode: '3010', accountName: 'Shareholder Equity', accountType: 'EQUITY' },
      { id: 'acc-4010', organizationId: 'org-001', accountCode: '4010', accountName: 'Sales Revenue', accountType: 'REVENUE' },
      { id: 'acc-5010', organizationId: 'org-001', accountCode: '5010', accountName: 'Cost of Goods Sold (COGS)', accountType: 'EXPENSE' },
      { id: 'acc-5020', organizationId: 'org-001', accountCode: '5020', accountName: 'Procurement Freight Expense', accountType: 'EXPENSE' },
      { id: 'acc-5030', organizationId: 'org-001', accountCode: '5030', accountName: 'Operating & Administrative Expense', accountType: 'EXPENSE' }
    );

    // 5. Financial Periods
    this.financialPeriods.push(
      { id: 'per-2026-01', periodCode: '2026-M01', startDate: '2026-01-01', endDate: '2026-01-31', isClosed: true },
      { id: 'per-2026-02', periodCode: '2026-M02', startDate: '2026-02-01', endDate: '2026-02-28', isClosed: false },
      { id: 'per-2026-03', periodCode: '2026-M03', startDate: '2026-03-01', endDate: '2026-03-31', isClosed: false }
    );

    // 6. Vendors & Customers
    this.vendors.push(
      { id: 'ven-001', vendorCode: 'VEND-ACME', name: 'Acme Industrial Supplies LLC', email: 'orders@acmesupplies.com', phone: '+1-800-555-0199', paymentTermsDays: 30, isApproved: true },
      { id: 'ven-002', vendorCode: 'VEND-NEXUS', name: 'Nexus Microelectronics', email: 'sales@nexusmicro.com', phone: '+1-800-555-0244', paymentTermsDays: 45, isApproved: true },
      { id: 'ven-003', vendorCode: 'VEND-PRIME', name: 'Prime Packaging & Logistics', email: 'dispatch@primepkg.com', phone: '+1-800-555-0377', paymentTermsDays: 15, isApproved: true }
    );

    this.customers.push(
      { id: 'cust-001', customerCode: 'CUST-TITAN', name: 'Titan Systems Corp', email: 'ap@titansystems.com', creditLimit: 50000, outstandingBalance: 4200 },
      { id: 'cust-002', customerCode: 'CUST-APEX', name: 'Apex Technologies Ltd', email: 'billing@apextech.com', creditLimit: 75000, outstandingBalance: 12500 }
    );

    // 7. Products
    this.products.push(
      { id: 'prod-001', sku: 'SKU-SVR-X1', name: 'Enterprise Blade Server X1', category: 'Hardware', unitPrice: 2499, costPrice: 1450, valuationMethod: 'FIFO', inventoryAccountId: 'acc-1030', cogsAccountId: 'acc-5010', revenueAccountId: 'acc-4010' },
      { id: 'prod-002', sku: 'SKU-RAM-64G', name: 'DDR5 Server ECC Memory 64GB', category: 'Components', unitPrice: 280, costPrice: 160, valuationMethod: 'FIFO', inventoryAccountId: 'acc-1030', cogsAccountId: 'acc-5010', revenueAccountId: 'acc-4010' },
      { id: 'prod-003', sku: 'SKU-SSD-384T', name: 'Enterprise NVMe SSD 3.84TB', category: 'Storage', unitPrice: 520, costPrice: 310, valuationMethod: 'FIFO', inventoryAccountId: 'acc-1030', cogsAccountId: 'acc-5010', revenueAccountId: 'acc-4010' }
    );

    // 8. Stock Levels
    this.stockLevels.push(
      { id: 'stk-001', warehouseId: 'wh-001', productId: 'prod-001', onHandQty: 45, reservedQty: 5, avgUnitCost: 1450, totalValue: 65250 },
      { id: 'stk-002', warehouseId: 'wh-001', productId: 'prod-002', onHandQty: 200, reservedQty: 20, avgUnitCost: 160, totalValue: 32000 },
      { id: 'stk-003', warehouseId: 'wh-001', productId: 'prod-003', onHandQty: 120, reservedQty: 15, avgUnitCost: 310, totalValue: 37200 }
    );

    // 9. Initial Balanced Journal
    this.journalEntries.push({
      id: 'je-init-001',
      organizationId: 'org-001',
      periodId: 'per-2026-01',
      entryNumber: 'JE-2026-0001',
      entryDate: '2026-01-01',
      status: 'POSTED',
      description: 'Opening Balance 2026',
      totalDebit: 500000,
      totalCredit: 500000,
      createdBy: 'usr-admin',
      lines: [
        { id: 'jl-001', accountId: 'acc-1010', accountCode: '1010', description: 'Cash Reserves', debit: 365550, credit: 0 },
        { id: 'jl-002', accountId: 'acc-1030', accountCode: '1030', description: 'Opening Stock', debit: 134450, credit: 0 },
        { id: 'jl-003', accountId: 'acc-3010', accountCode: '3010', description: 'Shareholder Equity', debit: 0, credit: 500000 }
      ]
    });

    // 10. Sample Purchase Order for initial dashboard visualization
    this.purchaseOrders.push({
      id: 'po-001',
      organizationId: 'org-001',
      poNumber: 'PO-2026-001',
      vendorId: 'ven-001',
      warehouseId: 'wh-001',
      orderDate: '2026-02-10',
      status: 'APPROVED',
      subtotal: 14500,
      taxAmount: 1160,
      totalAmount: 15660,
      createdBy: 'usr-procure',
      approvedBy: 'usr-manager',
      approvedAt: '2026-02-11T10:00:00Z',
      items: [
        { id: 'poi-001', productId: 'prod-001', quantityOrdered: 10, quantityReceived: 10, unitPrice: 1450, totalAmount: 14500 }
      ]
    });
  }

  async query<T = any>(sql: string, params?: any[]): Promise<QueryResult<T>> {
    // Basic fallback interface
    return { rows: [], rowCount: 0 };
  }

  async transaction<T>(callback: (trx: IDatabase) => Promise<T>): Promise<T> {
    // In-memory transactions can execute callback with this instance
    return await callback(this);
  }
}

export const db = new InMemoryDatabase();
