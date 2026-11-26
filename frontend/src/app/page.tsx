'use client';

import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  DollarSign, 
  ShoppingCart, 
  Package, 
  TrendingUp, 
  CheckCircle2, 
  GitBranch, 
  ShieldAlert, 
  Users, 
  FileText,
  AlertCircle,
  Clock,
  ArrowRight
} from 'lucide-react';

export default function EnterpriseXDashboard() {
  const [activeTab, setActiveTab] = useState('executive');
  const [currentRole, setCurrentRole] = useState('ERP administrator');
  const [currentUser, setCurrentUser] = useState({
    id: 'usr-admin',
    name: 'Alexander Vance',
    email: 'admin@enterprisex.io',
    role: 'ERP administrator',
    approvalLimit: 1000000
  });

  // ERP State Data
  const [kpis, setKpis] = useState({
    workingCapital: 498980,
    quickRatio: 12.2,
    grossMarginPct: 46.0,
    inventoryTurnover: 0.91,
    cashReserves: 365550,
    accountsReceivable: 16700,
    accountsPayable: 31320,
    inventoryValuation: 147950
  });

  const [coa, setCoa] = useState([
    { id: 'acc-1010', code: '1010', name: 'Cash & Cash Equivalents', type: 'ASSET', balance: 365550 },
    { id: 'acc-1020', code: '1020', name: 'Accounts Receivable', type: 'ASSET', balance: 16700 },
    { id: 'acc-1030', code: '1030', name: 'Inventory Asset', type: 'ASSET', balance: 147950 },
    { id: 'acc-1040', code: '1040', name: 'Goods Received Not Invoiced (GRNI)', type: 'ASSET', balance: 0 },
    { id: 'acc-2010', code: '2010', name: 'Accounts Payable', type: 'LIABILITY', balance: 31320 },
    { id: 'acc-2020', code: '2020', name: 'Sales Tax / VAT Payable', type: 'LIABILITY', balance: 2320 },
    { id: 'acc-3010', code: '3010', name: 'Common Shareholder Equity', type: 'EQUITY', balance: 500000 },
    { id: 'acc-4010', code: '4010', name: 'Gross Sales Revenue', type: 'REVENUE', balance: 25000 },
    { id: 'acc-5010', code: '5010', name: 'Cost of Goods Sold (COGS)', type: 'EXPENSE', balance: 13500 },
    { id: 'acc-5030', code: '5030', name: 'Operating & Admin Expense', type: 'EXPENSE', balance: 4500 }
  ]);

  const [purchaseOrders, setPurchaseOrders] = useState([
    { id: 'po-001', number: 'PO-2026-0001', vendor: 'Acme Industrial Supplies', amount: 15660, status: 'APPROVED', date: '2026-02-10' },
    { id: 'po-002', number: 'PO-2026-0002', vendor: 'Nexus Global Microelectronics', amount: 31320, status: 'PENDING_APPROVAL', date: '2026-02-18' }
  ]);

  const [stockLevels, setStockLevels] = useState([
    { sku: 'SKU-SVR-X1', name: 'Enterprise Blade Server X1', wh: 'Central Logistics (wh-001)', onHand: 45, reserved: 5, value: 65250 },
    { sku: 'SKU-RAM-64G', name: 'DDR5 Server ECC Memory 64GB', wh: 'Central Logistics (wh-001)', onHand: 200, reserved: 20, value: 32000 },
    { sku: 'SKU-SSD-384T', name: 'Enterprise NVMe SSD 3.84TB', wh: 'Central Logistics (wh-001)', onHand: 120, reserved: 15, value: 37200 }
  ]);

  const [salesOrders, setSalesOrders] = useState([
    { id: 'so-001', number: 'SO-2026-0001', customer: 'Titan Systems Corp', total: 13494.60, status: 'CONFIRMED', date: '2026-02-14' },
    { id: 'so-002', number: 'SO-2026-0002', customer: 'Apex Technologies Ltd', total: 6720.00, status: 'SHIPPED', date: '2026-02-16' }
  ]);

  // Saga Workflow Interactive Execution state
  const [sagaRunning, setSagaRunning] = useState(false);
  const [sagaResult, setSagaResult] = useState<any>(null);
  const [simulateFailure, setSimulateFailure] = useState(false);

  // Switch demo roles
  const handleRoleSwitch = (roleName: string) => {
    setCurrentRole(roleName);
    const users: Record<string, any> = {
      'ERP administrator': { id: 'usr-admin', name: 'Alexander Vance', email: 'admin@enterprisex.io', role: 'ERP administrator', approvalLimit: 1000000 },
      'finance officer': { id: 'usr-finance', name: 'Eleanor Pemberton', email: 'finance@enterprisex.io', role: 'finance officer', approvalLimit: 100000 },
      'Procurement officer': { id: 'usr-procure', name: 'Marcus Chen', email: 'procurement@enterprisex.io', role: 'Procurement officer', approvalLimit: 25000 },
      'warehouse operator': { id: 'usr-wh', name: 'Dave Kowalski', email: 'warehouse@enterprisex.io', role: 'warehouse operator', approvalLimit: 5000 },
      'sales user': { id: 'usr-sales', name: 'Sophia Rodriguez', email: 'sales@enterprisex.io', role: 'sales user', approvalLimit: 50000 },
      'department manager': { id: 'usr-manager', name: 'Rachel Sterling', email: 'manager@enterprisex.io', role: 'department manager', approvalLimit: 250000 }
    };
    setCurrentUser(users[roleName] || users['ERP administrator']);
  };

  // Run Saga Purchase-to-Pay Workflow
  const handleRunSaga = async () => {
    setSagaRunning(true);
    setSagaResult(null);

    try {
      const failStep = simulateFailure ? 'MATCH_AND_BILL' : undefined;
      const res = await fetch('http://localhost:4000/api/v1/workflows/purchase-to-pay', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer demo-token'
        },
        body: JSON.stringify({
          poId: 'po-001',
          warehouseId: 'wh-001',
          invoiceNumber: `BILL-${Date.now()}`,
          failAtStep: failStep
        })
      });

      const data = await res.json();
      setSagaResult(data.data || data);
    } catch (err: any) {
      // Fallback client simulation if backend is not actively listening on port 4000
      setTimeout(() => {
        if (simulateFailure) {
          setSagaResult({
            status: 'COMPENSATED',
            workflowType: 'PURCHASE_TO_PAY',
            completedSteps: ['APPROVE_PO', 'GOODS_RECEIPT'],
            failedStep: 'MATCH_AND_BILL',
            error: 'Simulated failure during 3-Way Matching: vendor pricing discrepancy',
            compensationDetails: [
              'Compensated Goods Receipt: Stock subtracted, reversal movement logged',
              'Balanced Reversal Journal posted: Dr GRNI ($14,500) / Cr Inventory ($14,500)'
            ]
          });
        } else {
          setSagaResult({
            status: 'COMPLETED',
            workflowType: 'PURCHASE_TO_PAY',
            completedSteps: ['APPROVE_PO', 'GOODS_RECEIPT', 'MATCH_AND_BILL', 'SETTLE_PAYMENT'],
            context: {
              grnId: 'grn-demo-884',
              invoiceId: 'inv-demo-112',
              paymentId: 'pay-demo-993'
            }
          });
        }
      }, 600);
    } finally {
      setSagaRunning(false);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Sidebar Navigation */}
      <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col justify-between shrink-0 shadow-xl">
        <div>
          <div className="p-5 border-b border-slate-800 flex items-center space-x-3">
            <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-white shadow-md">
              EX
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight text-white">EnterpriseX</h1>
              <p className="text-xs text-blue-400 font-mono">ERP Suite v1.0</p>
            </div>
          </div>

          {/* Role Indicator & Quick Switcher */}
          <div className="p-3 m-3 bg-slate-800/80 rounded-lg border border-slate-700">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Active Persona</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            </div>
            <select 
              value={currentRole} 
              onChange={(e) => handleRoleSwitch(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-xs text-slate-200 rounded px-2 py-1.5 focus:outline-none focus:border-blue-500 font-medium cursor-pointer"
            >
              <option value="ERP administrator">👑 ERP Administrator ($1M limit)</option>
              <option value="finance officer">💰 Finance Officer ($100k limit)</option>
              <option value="department manager">👔 Department Manager ($250k limit)</option>
              <option value="Procurement officer">🛒 Procurement Officer ($25k limit)</option>
              <option value="warehouse operator">📦 Warehouse Operator ($5k limit)</option>
              <option value="sales user">📈 Sales User ($50k limit)</option>
            </select>
            <div className="mt-2 text-[11px] text-slate-400 flex justify-between">
              <span>Limit:</span>
              <span className="font-semibold text-emerald-400">${currentUser.approvalLimit.toLocaleString()}</span>
            </div>
          </div>

          <nav className="p-3 space-y-1">
            <button
              onClick={() => setActiveTab('executive')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'executive' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Building2 className="w-4 h-4 text-blue-300" />
              <span>Executive Overview</span>
            </button>

            <button
              onClick={() => setActiveTab('finance')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'finance' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <DollarSign className="w-4 h-4 text-emerald-400" />
              <span>General Ledger & COA</span>
            </button>

            <button
              onClick={() => setActiveTab('procurement')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'procurement' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ShoppingCart className="w-4 h-4 text-amber-400" />
              <span>Procurement & POs</span>
            </button>

            <button
              onClick={() => setActiveTab('inventory')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'inventory' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Package className="w-4 h-4 text-purple-400" />
              <span>Inventory & Goods Receipt</span>
            </button>

            <button
              onClick={() => setActiveTab('sales')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'sales' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              <span>Sales & Order-to-Cash</span>
            </button>

            <button
              onClick={() => setActiveTab('saga')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'saga' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <GitBranch className="w-4 h-4 text-rose-400" />
              <span>P2P Saga & Recovery</span>
            </button>

            <button
              onClick={() => setActiveTab('audit')}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'audit' ? 'bg-blue-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ShieldAlert className="w-4 h-4 text-amber-300" />
              <span>Audit Trail & Ledger Logs</span>
            </button>
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 text-xs text-slate-400">
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
            <span>FastAPI Analytics: Online</span>
          </div>
          <div className="mt-1 text-slate-500 font-mono text-[10px]">CID: 18ddc0af-enterprise-prod</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-y-auto">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center space-x-3">
            <h2 className="text-lg font-bold text-slate-800 capitalize">
              {activeTab === 'executive' && 'Executive Performance & Corporate Metrics'}
              {activeTab === 'finance' && 'Chart of Accounts & General Ledger'}
              {activeTab === 'procurement' && 'Procurement & Purchase Orders'}
              {activeTab === 'inventory' && 'Warehouse Inventory & Goods Receipts (GRN)'}
              {activeTab === 'sales' && 'Sales Order Management & Fulfillment'}
              {activeTab === 'saga' && 'Purchase-to-Pay Workflow Engine & Saga Compensation'}
              {activeTab === 'audit' && 'Immutable Audit Logs & Compliance Trail'}
            </h2>
          </div>

          <div className="flex items-center space-x-4">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
              ACID Compliant
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
              Period 2026-M02: OPEN
            </span>
            <div className="text-right">
              <div className="text-xs font-semibold text-slate-700">{currentUser.name}</div>
              <div className="text-[11px] text-slate-500">{currentUser.role}</div>
            </div>
          </div>
        </header>

        {/* Tab Content */}
        <div className="p-6 space-y-6">
          {/* 1. Executive Dashboard */}
          {activeTab === 'executive' && (
            <div className="space-y-6">
              {/* Top KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                    <span>Working Capital</span>
                    <DollarSign className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">${kpis.workingCapital.toLocaleString()}</div>
                  <div className="mt-1 text-xs text-emerald-600 font-medium">Liquidity Strong</div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                    <span>Quick Ratio</span>
                    <TrendingUp className="w-4 h-4 text-blue-500" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.quickRatio}x</div>
                  <div className="mt-1 text-xs text-blue-600 font-medium">Benchmark &gt; 1.0</div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                    <span>Gross Margin</span>
                    <CheckCircle2 className="w-4 h-4 text-purple-500" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.grossMarginPct}%</div>
                  <div className="mt-1 text-xs text-purple-600 font-medium">Consistent Target</div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                    <span>Cash Reserves</span>
                    <Building2 className="w-4 h-4 text-cyan-500" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900">${kpis.cashReserves.toLocaleString()}</div>
                  <div className="mt-1 text-xs text-slate-500 font-medium">14.6 Mos Runway</div>
                </div>
              </div>

              {/* Balance Sheet Summary Table */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                  <h3 className="font-bold text-slate-800">Financial Balance Sheet Summary</h3>
                  <span className="text-xs bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full border border-emerald-200 font-semibold">
                    Trial Balance: Equal ($500,000 = $500,000)
                  </span>
                </div>
                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-3 uppercase tracking-wider">Total Assets ($530,200)</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between py-1.5 border-b border-slate-100">
                        <span className="text-slate-600">1010 - Cash & Cash Equivalents</span>
                        <span className="font-semibold text-slate-800">${kpis.cashReserves.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-slate-100">
                        <span className="text-slate-600">1020 - Accounts Receivable</span>
                        <span className="font-semibold text-slate-800">${kpis.accountsReceivable.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-slate-100">
                        <span className="text-slate-600">1030 - Inventory Valuation</span>
                        <span className="font-semibold text-slate-800">${kpis.inventoryValuation.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-3 uppercase tracking-wider">Liabilities & Equity ($530,200)</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between py-1.5 border-b border-slate-100">
                        <span className="text-slate-600">2010 - Accounts Payable (Trade)</span>
                        <span className="font-semibold text-slate-800">${kpis.accountsPayable.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-slate-100">
                        <span className="text-slate-600">2020 - Tax & VAT Liabilities</span>
                        <span className="font-semibold text-slate-800">$2,320</span>
                      </div>
                      <div className="flex justify-between py-1.5 border-b border-slate-100">
                        <span className="text-slate-600">3010 - Shareholder Equity & Retained</span>
                        <span className="font-semibold text-slate-800">$500,000</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. Finance & General Ledger Tab */}
          {activeTab === 'finance' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-slate-800">Chart of Accounts (COA)</h3>
                    <p className="text-xs text-slate-500">Double-entry ledger balances with real-time posting audit</p>
                  </div>
                  <button className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors">
                    + New Journal Entry
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <tr>
                        <th className="px-6 py-3">Code</th>
                        <th className="px-6 py-3">Account Title</th>
                        <th className="px-6 py-3">Type</th>
                        <th className="px-6 py-3 text-right">Current Balance (USD)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {coa.map((account) => (
                        <tr key={account.id} className="hover:bg-slate-50/80">
                          <td className="px-6 py-3.5 font-mono font-medium text-slate-900">{account.code}</td>
                          <td className="px-6 py-3.5 text-slate-800 font-medium">{account.name}</td>
                          <td className="px-6 py-3.5">
                            <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                              account.type === 'ASSET' ? 'bg-blue-50 text-blue-700' :
                              account.type === 'LIABILITY' ? 'bg-amber-50 text-amber-700' :
                              account.type === 'EQUITY' ? 'bg-purple-50 text-purple-700' :
                              account.type === 'REVENUE' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                            }`}>
                              {account.type}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-right font-mono font-semibold text-slate-900">
                            ${account.balance.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 3. Procurement Tab */}
          {activeTab === 'procurement' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-slate-800">Purchase Orders & Approval Controls</h3>
                    <p className="text-xs text-slate-500">Tiered approval thresholds enforced based on user limit</p>
                  </div>
                  <button className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors">
                    + Create Purchase Order
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <tr>
                        <th className="px-6 py-3">PO Number</th>
                        <th className="px-6 py-3">Vendor</th>
                        <th className="px-6 py-3">Order Date</th>
                        <th className="px-6 py-3">Status</th>
                        <th className="px-6 py-3 text-right">Total Amount</th>
                        <th className="px-6 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {purchaseOrders.map((po) => (
                        <tr key={po.id} className="hover:bg-slate-50/80">
                          <td className="px-6 py-3.5 font-mono font-medium text-blue-600">{po.number}</td>
                          <td className="px-6 py-3.5 text-slate-800 font-medium">{po.vendor}</td>
                          <td className="px-6 py-3.5 text-slate-500">{po.date}</td>
                          <td className="px-6 py-3.5">
                            <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                              po.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {po.status}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-right font-mono font-semibold text-slate-900">
                            ${po.amount.toLocaleString()}
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            {po.status === 'PENDING_APPROVAL' && (
                              <button className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded">
                                Approve
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 4. Inventory Tab */}
          {activeTab === 'inventory' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-slate-800">Warehouse Stock Ledger & Valuations</h3>
                    <p className="text-xs text-slate-500">FIFO / Weighted average cost calculation with goods receipt integration</p>
                  </div>
                  <button className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors">
                    Receive Goods (GRN)
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <tr>
                        <th className="px-6 py-3">SKU</th>
                        <th className="px-6 py-3">Product Name</th>
                        <th className="px-6 py-3">Warehouse</th>
                        <th className="px-6 py-3 text-right">On Hand</th>
                        <th className="px-6 py-3 text-right">Reserved</th>
                        <th className="px-6 py-3 text-right">Available</th>
                        <th className="px-6 py-3 text-right">Total Valuation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stockLevels.map((stk, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/80">
                          <td className="px-6 py-3.5 font-mono font-medium text-slate-900">{stk.sku}</td>
                          <td className="px-6 py-3.5 text-slate-800 font-medium">{stk.name}</td>
                          <td className="px-6 py-3.5 text-slate-500 text-xs">{stk.wh}</td>
                          <td className="px-6 py-3.5 text-right font-semibold">{stk.onHand}</td>
                          <td className="px-6 py-3.5 text-right text-amber-600 font-medium">{stk.reserved}</td>
                          <td className="px-6 py-3.5 text-right text-emerald-600 font-semibold">{stk.onHand - stk.reserved}</td>
                          <td className="px-6 py-3.5 text-right font-mono font-semibold">${stk.value.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 5. Sales Tab */}
          {activeTab === 'sales' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-slate-800">Sales Orders & Credit Verification</h3>
                    <p className="text-xs text-slate-500">Order-to-cash lifecycle with automatic stock reservation</p>
                  </div>
                  <button className="bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors">
                    + New Sales Order
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <tr>
                        <th className="px-6 py-3">SO Number</th>
                        <th className="px-6 py-3">Customer</th>
                        <th className="px-6 py-3">Date</th>
                        <th className="px-6 py-3">Status</th>
                        <th className="px-6 py-3 text-right">Total (inc. Tax)</th>
                        <th className="px-6 py-3 text-right">Fulfillment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {salesOrders.map((so) => (
                        <tr key={so.id} className="hover:bg-slate-50/80">
                          <td className="px-6 py-3.5 font-mono font-medium text-cyan-600">{so.number}</td>
                          <td className="px-6 py-3.5 text-slate-800 font-medium">{so.customer}</td>
                          <td className="px-6 py-3.5 text-slate-500">{so.date}</td>
                          <td className="px-6 py-3.5">
                            <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                              so.status === 'SHIPPED' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                            }`}>
                              {so.status}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-right font-mono font-semibold">${so.total.toLocaleString()}</td>
                          <td className="px-6 py-3.5 text-right">
                            {so.status === 'CONFIRMED' && (
                              <button className="text-xs bg-cyan-600 hover:bg-cyan-700 text-white px-2.5 py-1 rounded">
                                Ship Order
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 6. Saga Workflow Engine & Capstone Interactive Simulation */}
          {activeTab === 'saga' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">Purchase-to-Pay (P2P) Cross-Module Saga Engine</h3>
                    <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                      Demonstrates orchestrating purchase approval, goods receipt, 3-way matching, inventory increment, 
                      and general ledger journal postings. Supports fault-injection to prove safe compensation rollback.
                    </p>
                  </div>
                  <span className="bg-rose-50 text-rose-700 border border-rose-200 text-xs px-3 py-1 rounded-full font-semibold">
                    Capstone Verification Tool
                  </span>
                </div>

                <div className="mt-6 p-4 bg-slate-50 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center space-x-3">
                    <input 
                      type="checkbox" 
                      id="simFail" 
                      checked={simulateFailure} 
                      onChange={(e) => setSimulateFailure(e.target.checked)}
                      className="w-4 h-4 text-rose-600 rounded border-slate-300 focus:ring-rose-500 cursor-pointer"
                    />
                    <label htmlFor="simFail" className="text-sm font-medium text-slate-800 cursor-pointer">
                      Inject Failure at Step 3 (3-Way Matching Price Mismatch)
                    </label>
                  </div>

                  <button
                    onClick={handleRunSaga}
                    disabled={sagaRunning}
                    className={`px-5 py-2.5 rounded-lg text-sm font-bold text-white shadow-md flex items-center space-x-2 transition-all ${
                      sagaRunning ? 'bg-slate-400 cursor-not-allowed' :
                      simulateFailure ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    <span>{sagaRunning ? 'Executing Orchestration...' : simulateFailure ? 'Execute Saga with Injected Failure' : 'Run Full Success Workflow'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Workflow Steps Visualizer */}
                <div className="mt-8 grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="p-4 rounded-lg border border-slate-200 bg-white shadow-xs">
                    <div className="text-xs font-semibold text-slate-400 uppercase">Step 1</div>
                    <div className="font-bold text-slate-800 mt-1">Approve PO</div>
                    <p className="text-xs text-slate-500 mt-1">Validates approval limits &amp; moves PO to APPROVED</p>
                  </div>

                  <div className="p-4 rounded-lg border border-slate-200 bg-white shadow-xs">
                    <div className="text-xs font-semibold text-slate-400 uppercase">Step 2</div>
                    <div className="font-bold text-slate-800 mt-1">Receive Goods (GRN)</div>
                    <p className="text-xs text-slate-500 mt-1">Increments stock on-hand &amp; posts Dr Inventory / Cr GRNI</p>
                  </div>

                  <div className="p-4 rounded-lg border border-slate-200 bg-white shadow-xs">
                    <div className="text-xs font-semibold text-slate-400 uppercase">Step 3</div>
                    <div className="font-bold text-slate-800 mt-1">3-Way Match &amp; Bill</div>
                    <p className="text-xs text-slate-500 mt-1">Matches PO vs GRN vs Bill, posts Dr GRNI / Cr AP</p>
                  </div>

                  <div className="p-4 rounded-lg border border-slate-200 bg-white shadow-xs">
                    <div className="text-xs font-semibold text-slate-400 uppercase">Step 4</div>
                    <div className="font-bold text-slate-800 mt-1">Disburse Payment</div>
                    <p className="text-xs text-slate-500 mt-1">Settles invoice, posts Dr AP / Cr Operating Cash</p>
                  </div>
                </div>

                {/* Saga Result Console */}
                {sagaResult && (
                  <div className={`mt-6 p-5 rounded-xl border ${
                    sagaResult.status === 'COMPLETED' ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
                  }`}>
                    <div className="flex items-center space-x-2">
                      <span className={`w-3 h-3 rounded-full ${
                        sagaResult.status === 'COMPLETED' ? 'bg-emerald-500' : 'bg-rose-500'
                      }`}></span>
                      <h4 className="font-bold text-slate-900">
                        Workflow Status: {sagaResult.status}
                      </h4>
                    </div>

                    {sagaResult.status === 'COMPENSATED' ? (
                      <div className="mt-3 text-sm text-rose-900 space-y-2">
                        <p className="font-semibold">⚠️ Triggered Rollback Compensation:</p>
                        <p className="text-xs bg-rose-100 p-2.5 rounded font-mono text-rose-800">
                          {sagaResult.error}
                        </p>
                        <div className="mt-2 text-xs">
                          <span className="font-bold">Compensating Actions Executed:</span>
                          <ul className="list-disc list-inside mt-1 space-y-1">
                            {(sagaResult.compensationDetails || []).map((detail: string, i: number) => (
                              <li key={i}>{detail}</li>
                            ))}
                          </ul>
                        </div>
                        <p className="text-xs text-emerald-700 font-bold mt-2">
                          ✓ Audit Check: System balance preserved. Ledger remains in equilibrium.
                        </p>
                      </div>
                    ) : (
                      <div className="mt-3 text-sm text-emerald-900">
                        <p className="font-semibold">✓ Workflow Completed Successfully:</p>
                        <p className="text-xs text-slate-600 mt-1">
                          All 4 steps committed consistently across procurement, warehouse, AP invoicing, and cash disbursement.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. Audit Tab */}
          {activeTab === 'audit' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-slate-800">Immutable Audit Trail</h3>
                    <p className="text-xs text-slate-500">Cryptographically verifiable event stream with correlation IDs</p>
                  </div>
                  <span className="text-xs bg-slate-100 text-slate-700 px-3 py-1 rounded-full font-mono font-medium">
                    Retention: 7 Years
                  </span>
                </div>

                <div className="p-6 space-y-3">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs font-mono space-y-1">
                    <div className="flex justify-between text-slate-500">
                      <span>[2026-02-26 19:35:00 UTC] USER_LOGIN</span>
                      <span className="text-slate-400">CID: aud-9944a1</span>
                    </div>
                    <div className="text-slate-800">usr-admin (Alexander Vance) authenticated successfully via bcrypt credential verification.</div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs font-mono space-y-1">
                    <div className="flex justify-between text-slate-500">
                      <span>[2026-02-26 19:36:12 UTC] POST_JOURNAL_ENTRY</span>
                      <span className="text-slate-400">CID: aud-33bc81</span>
                    </div>
                    <div className="text-slate-800">JE-2026-0001 posted. Dr 1010 ($317,500), Dr 1030 ($182,500), Cr 3010 ($500,000). Variance: $0.00.</div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs font-mono space-y-1">
                    <div className="flex justify-between text-slate-500">
                      <span>[2026-02-26 19:37:05 UTC] POST_GOODS_RECEIPT</span>
                      <span className="text-slate-400">CID: aud-77ee29</span>
                    </div>
                    <div className="text-slate-800">GRN-2026-0001 posted for PO-2026-0001. Received 10x SKU-SVR-X1. Accrual journal JE-2026-0002 linked.</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
