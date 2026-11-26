import pytest
from decimal import Decimal
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_and_readiness():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "UP"

    res_ready = client.get("/readiness")
    assert res_ready.status_code == 200
    assert res_ready.json()["status"] == "READY"

def test_validate_journal_balanced():
    payload = {
        "entry_number": "JE-TEST-001",
        "period_code": "2026-M02",
        "is_period_closed": False,
        "lines": [
            {
                "account_id": "acc-1010",
                "account_code": "1010",
                "account_name": "Cash",
                "debit": 2500.50,
                "credit": 0.00
            },
            {
                "account_id": "acc-4010",
                "account_code": "4010",
                "account_name": "Revenue",
                "debit": 0.00,
                "credit": 2500.50
            }
        ]
    }
    res = client.post("/api/v1/finance/validate-journal", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["is_valid"] is True
    assert Decimal(str(data["variance"])) == Decimal("0.00")
    assert len(data["errors"]) == 0

def test_validate_journal_imbalanced():
    payload = {
        "entry_number": "JE-TEST-002",
        "period_code": "2026-M02",
        "is_period_closed": False,
        "lines": [
            {
                "account_id": "acc-1010",
                "account_code": "1010",
                "account_name": "Cash",
                "debit": 3000.00,
                "credit": 0.00
            },
            {
                "account_id": "acc-4010",
                "account_code": "4010",
                "account_name": "Revenue",
                "debit": 0.00,
                "credit": 2800.00 # $200 imbalance
            }
        ]
    }
    res = client.post("/api/v1/finance/validate-journal", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["is_valid"] is False
    assert Decimal(str(data["variance"])) == Decimal("200.00")
    assert any("Ledger Imbalance" in err for err in data["errors"])

def test_validate_journal_closed_period():
    payload = {
        "entry_number": "JE-TEST-003",
        "period_code": "2026-M01",
        "is_period_closed": True,
        "lines": [
            {"account_id": "acc-1010", "account_code": "1010", "account_name": "Cash", "debit": 100, "credit": 0},
            {"account_id": "acc-4010", "account_code": "4010", "account_name": "Revenue", "debit": 0, "credit": 100}
        ]
    }
    res = client.post("/api/v1/finance/validate-journal", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["is_valid"] is False
    assert any("closed" in err.lower() for err in data["errors"])

def test_calculate_tax_jurisdiction_and_exemption():
    payload = {
        "jurisdiction": "US_NY", # 8.875%
        "items": [
            {"sku": "SKU-SVR-X1", "amount": 2000.00, "category": "Hardware", "is_exempt": False},
            {"sku": "SKU-EDU-01", "amount": 500.00, "category": "education", "is_exempt": True}
        ]
    }
    res = client.post("/api/v1/finance/calculate-tax", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert Decimal(str(data["subtotal"])) == Decimal("2500.00")
    assert Decimal(str(data["taxable_amount"])) == Decimal("2000.00")
    assert Decimal(str(data["exempt_amount"])) == Decimal("500.00")
    # 2000 * 0.08875 = 177.50
    assert Decimal(str(data["tax_amount"])) == Decimal("177.50")
    assert Decimal(str(data["total_with_tax"])) == Decimal("2677.50")

def test_bank_statement_reconciliation():
    payload = {
        "statement_lines": [
            {"statement_id": "st-01", "date": "2026-02-10", "reference": "ACH PAY VEND-ACME", "amount": 15660.00, "direction": "DEBIT"},
            {"statement_id": "st-02", "date": "2026-02-12", "reference": "WIRE CUST-TITAN", "amount": 4200.00, "direction": "CREDIT"}
        ],
        "ledger_lines": [
            {"ledger_id": "led-01", "date": "2026-02-10", "reference": "PO-2026-001 ACME", "amount": 15660.00, "direction": "DEBIT"},
            {"ledger_id": "led-02", "date": "2026-02-12", "reference": "INV-TITAN-88", "amount": 4200.00, "direction": "CREDIT"}
        ]
    }
    res = client.post("/api/v1/finance/reconcile-statement", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["matched_count"] == 2
    assert data["unmatched_statement_count"] == 0
    assert Decimal(str(data["unreconciled_variance"])) == Decimal("0.00")

def test_executive_kpis_and_analytics():
    res = client.get("/api/v1/analytics/executive-kpis")
    assert res.status_code == 200
    data = res.json()
    assert "kpis" in data
    assert data["kpis"]["working_capital"] > 0
    assert data["kpis"]["quick_ratio"] > 1.0

def test_performance_benchmark():
    res = client.get("/api/v1/benchmark?iterations=2000")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "PASSED"
    assert data["is_valid"] is True
    assert data["duration_ms"] < 2000 # Under 2 seconds for 2,000 double-entry lines
