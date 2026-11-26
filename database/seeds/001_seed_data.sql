-- ==============================================================================
-- EnterpriseX ERP - Synthetic Realistic Enterprise Seed Dataset
-- Includes: Default Org, Branches, Chart of Accounts, Users, Roles,
-- Vendors, Customers, Products, Warehouses, and Initial Balances
-- ==============================================================================

-- 1. Organizations & Branches
INSERT INTO organizations (id, code, name, tax_id, base_currency)
VALUES ('org-001', 'ENT-GLOBAL', 'EnterpriseX Global Holdings Inc.', 'US-987654321', 'USD')
ON CONFLICT (code) DO NOTHING;

INSERT INTO branches (id, organization_id, code, name, address)
VALUES 
('br-001', 'org-001', 'HQ-NY', 'New York Corporate HQ', '100 Broadway, New York, NY 10005'),
('br-002', 'org-001', 'OPS-CHI', 'Chicago Distribution Center', '450 Industrial Pkwy, Chicago, IL 60601')
ON CONFLICT (organization_id, code) DO NOTHING;

INSERT INTO departments (id, branch_id, code, name)
VALUES
('dept-001', 'br-001', 'EXEC', 'Executive Management'),
('dept-002', 'br-001', 'FIN', 'Finance & Accounting'),
('dept-003', 'br-001', 'PROC', 'Procurement & Sourcing'),
('dept-004', 'br-002', 'WH', 'Warehouse & Logistics'),
('dept-005', 'br-001', 'SALES', 'Sales & Accounts')
ON CONFLICT (branch_id, code) DO NOTHING;

INSERT INTO warehouses (id, branch_id, code, name, location)
VALUES
('wh-001', 'br-002', 'WH-MAIN', 'Central Logistics Warehouse', 'Chicago DC Dock A'),
('wh-002', 'br-001', 'WH-EAST', 'East Coast Distribution Hub', 'Newark Hub Dock 4')
ON CONFLICT (branch_id, code) DO NOTHING;

-- 2. Roles & Permissions
INSERT INTO roles (id, name, description)
VALUES
('role-admin', 'ERP administrator', 'Full system access, audit management, role delegation'),
('role-finance', 'finance officer', 'General ledger, journal postings, approvals, payments, taxes'),
('role-procure', 'Procurement officer', 'Vendor management, purchase orders, RFQ processing'),
('role-warehouse', 'warehouse operator', 'Goods receipt (GRN), inventory counts, shipments'),
('role-sales', 'sales user', 'Customer accounts, sales orders, quote generation'),
('role-manager', 'department manager', 'Workflow approvals, department budgets, spend authorization')
ON CONFLICT (name) DO NOTHING;

-- 3. Users (Default password for all demo accounts: 'Admin@123456')
-- Bcrypt hash for 'Admin@123456'
INSERT INTO users (id, organization_id, department_id, email, password_hash, first_name, last_name, approval_limit)
VALUES
('usr-admin', 'org-001', 'dept-001', 'admin@enterprisex.io', '$2b$10$w0X2O3K6bTshG8z0E87F6.3o5i3LzZ04kHQYJ3nS96qKq1t/nK4kS', 'Alexander', 'Vance', 1000000.00),
('usr-finance', 'org-001', 'dept-002', 'finance@enterprisex.io', '$2b$10$w0X2O3K6bTshG8z0E87F6.3o5i3LzZ04kHQYJ3nS96qKq1t/nK4kS', 'Eleanor', 'Pemberton', 100000.00),
('usr-procure', 'org-001', 'dept-003', 'procurement@enterprisex.io', '$2b$10$w0X2O3K6bTshG8z0E87F6.3o5i3LzZ04kHQYJ3nS96qKq1t/nK4kS', 'Marcus', 'Chen', 25000.00),
('usr-wh', 'org-001', 'dept-004', 'warehouse@enterprisex.io', '$2b$10$w0X2O3K6bTshG8z0E87F6.3o5i3LzZ04kHQYJ3nS96qKq1t/nK4kS', 'Dave', 'Kowalski', 5000.00),
('usr-sales', 'org-001', 'dept-005', 'sales@enterprisex.io', '$2b$10$w0X2O3K6bTshG8z0E87F6.3o5i3LzZ04kHQYJ3nS96qKq1t/nK4kS', 'Sophia', 'Rodriguez', 50000.00),
('usr-manager', 'org-001', 'dept-003', 'manager@enterprisex.io', '$2b$10$w0X2O3K6bTshG8z0E87F6.3o5i3LzZ04kHQYJ3nS96qKq1t/nK4kS', 'Rachel', 'Sterling', 250000.00)
ON CONFLICT (email) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
VALUES
('usr-admin', 'role-admin'),
('usr-finance', 'role-finance'),
('usr-procure', 'role-procure'),
('usr-wh', 'role-warehouse'),
('usr-sales', 'role-sales'),
('usr-manager', 'role-manager')
ON CONFLICT DO NOTHING;

-- 4. Standard Chart of Accounts (COA)
INSERT INTO chart_of_accounts (id, organization_id, account_code, account_name, account_type)
VALUES
-- Assets (1000s)
('acc-1010', 'org-001', '1010', 'Cash & Cash Equivalents (Operating Account)', 'ASSET'),
('acc-1020', 'org-001', '1020', 'Accounts Receivable (Trade)', 'ASSET'),
('acc-1030', 'org-001', '1030', 'Inventory Asset (Raw Materials & Finished Goods)', 'ASSET'),
('acc-1040', 'org-001', '1040', 'Goods Received Not Invoiced (GRNI Clearing)', 'ASSET'),
-- Liabilities (2000s)
('acc-2010', 'org-001', '2010', 'Accounts Payable (Trade)', 'LIABILITY'),
('acc-2020', 'org-001', '2020', 'Sales Tax / VAT Payable', 'LIABILITY'),
('acc-2030', 'org-001', '2030', 'Accrued Expenses & Payables', 'LIABILITY'),
-- Equity (3000s)
('acc-3010', 'org-001', '3010', 'Common Shareholder Equity', 'EQUITY'),
('acc-3020', 'org-001', '3020', 'Retained Earnings', 'EQUITY'),
-- Revenue (4000s)
('acc-4010', 'org-001', '4010', 'Gross Sales Revenue', 'REVENUE'),
('acc-4020', 'org-001', '4020', 'Discounts & Allowances', 'REVENUE'),
-- Expenses (5000s)
('acc-5010', 'org-001', '5010', 'Cost of Goods Sold (COGS)', 'EXPENSE'),
('acc-5020', 'org-001', '5020', 'Procurement & Freight Expense', 'EXPENSE'),
('acc-5030', 'org-001', '5030', 'Operating & Administrative Expense', 'EXPENSE')
ON CONFLICT (organization_id, account_code) DO NOTHING;

-- 5. Financial Periods
INSERT INTO financial_periods (id, organization_id, period_code, start_date, end_date, is_closed)
VALUES
('per-2026-01', 'org-001', '2026-M01', '2026-01-01', '2026-01-31', TRUE),
('per-2026-02', 'org-001', '2026-M02', '2026-02-01', '2026-02-28', FALSE),
('per-2026-03', 'org-001', '2026-M03', '2026-03-01', '2026-03-31', FALSE),
('per-2026-04', 'org-001', '2026-M04', '2026-04-01', '2026-04-30', FALSE)
ON CONFLICT (organization_id, period_code) DO NOTHING;

-- 6. Vendors
INSERT INTO vendors (id, organization_id, vendor_code, name, email, phone, tax_id, payment_terms_days)
VALUES
('ven-001', 'org-001', 'VEND-ACME', 'Acme Industrial Supplies LLC', 'orders@acmesupplies.com', '+1-800-555-0199', 'TAX-889911', 30),
('ven-002', 'org-001', 'VEND-NEXUS', 'Nexus Global Microelectronics', 'sales@nexusmicro.com', '+1-800-555-0244', 'TAX-443322', 45),
('ven-003', 'org-001', 'VEND-PRIME', 'Prime Packaging & Logistics', 'dispatch@primepkg.com', '+1-800-555-0377', 'TAX-112233', 15)
ON CONFLICT (organization_id, vendor_code) DO NOTHING;

-- 7. Customers
INSERT INTO customers (id, organization_id, customer_code, name, email, phone, credit_limit, outstanding_balance)
VALUES
('cust-001', 'org-001', 'CUST-TITAN', 'Titan Systems Corp', 'ap@titansystems.com', '+1-212-555-8800', 50000.00, 4200.00),
('cust-002', 'org-001', 'CUST-APEX', 'Apex Technologies Ltd', 'billing@apextech.com', '+1-312-555-7711', 75000.00, 12500.00),
('cust-003', 'org-001', 'CUST-GLOBAL', 'Global Dynamics International', 'invoices@globaldynamics.io', '+1-415-555-9922', 120000.00, 0.00)
ON CONFLICT (organization_id, customer_code) DO NOTHING;

-- 8. Products
INSERT INTO products (id, organization_id, sku, name, description, category, unit_of_measure, unit_price, cost_price, valuation_method, inventory_account_id, cogs_account_id, revenue_account_id)
VALUES
('prod-001', 'org-001', 'SKU-SVR-X1', 'Enterprise Blade Server X1', 'High-density compute rack server with dual XEON processors', 'Hardware', 'EA', 2499.00, 1450.00, 'FIFO', 'acc-1030', 'acc-5010', 'acc-4010'),
('prod-002', 'org-001', 'SKU-RAM-64G', 'DDR5 Server ECC Memory 64GB', 'Enterprise Grade Registered ECC RAM modules', 'Components', 'EA', 280.00, 160.00, 'FIFO', 'acc-1030', 'acc-5010', 'acc-4010'),
('prod-003', 'org-001', 'SKU-SSD-384T', 'Enterprise NVMe SSD 3.84TB', 'U.3 PCIe 4.0 high endurance enterprise SSD', 'Storage', 'EA', 520.00, 310.00, 'FIFO', 'acc-1030', 'acc-5010', 'acc-4010'),
('prod-004', 'org-001', 'SKU-RACK-42U', 'Standard 42U Server Cabinet', 'Server rack enclosure with integrated PDU and cable trays', 'Infrastructure', 'EA', 1200.00, 750.00, 'WEIGHTED_AVG', 'acc-1030', 'acc-5010', 'acc-4010')
ON CONFLICT (organization_id, sku) DO NOTHING;

-- 9. Stock Levels
INSERT INTO stock_levels (id, warehouse_id, product_id, on_hand_qty, reserved_qty, avg_unit_cost, total_value)
VALUES
('stk-001', 'wh-001', 'prod-001', 45.0000, 5.0000, 1450.0000, 65250.00),
('stk-002', 'wh-001', 'prod-002', 200.0000, 20.0000, 160.0000, 32000.00),
('stk-003', 'wh-001', 'prod-003', 120.0000, 15.0000, 310.0000, 37200.00),
('stk-004', 'wh-001', 'prod-004', 18.0000, 2.0000, 750.0000, 13500.00),
('stk-005', 'wh-002', 'prod-001', 15.0000, 0.0000, 1450.0000, 21750.00),
('stk-006', 'wh-002', 'prod-002', 80.0000, 0.0000, 160.0000, 12800.00)
ON CONFLICT (warehouse_id, product_id) DO NOTHING;

-- 10. Initial Opening Balance Journal Entry (Balanced Double-Entry)
INSERT INTO journal_entries (id, organization_id, period_id, entry_number, entry_date, status, description, total_debit, total_credit, created_by)
VALUES
('je-init-001', 'org-001', 'per-2026-01', 'JE-2026-0001', '2026-01-01', 'POSTED', 'Opening Balance 2026 - Initial Capital and Inventory', 500000.00, 500000.00, 'usr-admin')
ON CONFLICT (entry_number) DO NOTHING;

INSERT INTO journal_lines (id, journal_entry_id, account_id, line_number, description, debit, credit)
VALUES
('jl-001', 'je-init-001', 'acc-1010', 1, 'Operating Cash Reserves', 317500.00, 0.00),
('jl-002', 'je-init-001', 'acc-1030', 2, 'Initial Stock Valuation', 182500.00, 0.00),
('jl-003', 'je-init-001', 'acc-3010', 3, 'Paid-in Shareholder Equity', 0.00, 500000.00)
ON CONFLICT DO NOTHING;
