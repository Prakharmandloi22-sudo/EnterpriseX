# EnterpriseX - Integrated Finance, Procurement, Inventory & Sales ERP
[![CI Pipeline](https://github.com/enterprise-x/erp/actions/workflows/ci.yml/badge.svg)](https://github.com/enterprise-x/erp/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Status: Production-Grade](https://img.shields.io/badge/Status-Evaluation%20Complete-green.svg)](#)

EnterpriseX is an enterprise-grade, modular Enterprise Resource Planning (ERP) platform designed for mission-critical operations across **Procurement, Inventory, Sales, Invoicing, Finance, and Executive Reporting**.

---

## 🏛️ System Architecture

```mermaid
flowchart TB
    subgraph ClientLayer [Presentation Tier]
        WebClient["Next.js App Router (TypeScript, Tailwind CSS, TanStack Query)"]
    end

    subgraph GatewayLayer [Edge & Security]
        ReverseProxy["Nginx / Caddy Reverse Proxy (HTTPS, Rate Limiting)"]
    end

    subgraph BackendTier [Business Logic & Orchestration]
        ExpressCore["Node.js / Express Core ERP Engine (REST API, RBAC, Sagas)"]
        FastAPIService["Python FastAPI Service (Deterministic Finance, Taxes, Reporting)"]
    end

    subgraph DataStorage [Storage & State Tier]
        PostgresDB[("PostgreSQL 16 (System of Record, ACID Transactions)")]
        RedisStore[("Redis 7 (Caching, Locks & Idempotency)")]
        FileStore["Document & Invoice Attachment Store"]
    end

    WebClient -->|HTTPS / WSS| ReverseProxy
    ReverseProxy -->|API Requests /api/v1| ExpressCore
    ReverseProxy -->|Analytics /api/v1/analytics| FastAPIService
    ExpressCore <-->|S2S Internal RPC / Tax Calc| FastAPIService
    ExpressCore -->|SQL / ACID Transactions| PostgresDB
    FastAPIService -->|Analytical Queries (Read)| PostgresDB
    ExpressCore <-->|Cache / Token Blacklist| RedisStore
    ExpressCore -->|Document Storage| FileStore
```

---

## 📦 Core Modules Delivered
1. **Chart of Accounts & General Ledger**: Multi-tier accounts, double-entry validation, financial periods, journal entry audit.
2. **Vendors & Procurement**: Vendor catalog, RFQ/PO generation, tiered multi-level approvals, status lifecycle.
3. **Inventory & Goods Receipt**: Multi-warehouse stock tracking, 3-way matching goods receipt (GRN), FIFO/weighted average valuation, batch tracking.
4. **Sales Orders & Fulfillment**: Customer management, order-to-cash pipeline, pick-pack-ship, stock reservation.
5. **Invoicing & Payments**: Accounts Payable (AP) and Accounts Receivable (AR), credit notes, partial/full payment reconciliations.
6. **Cross-Module Saga Engine**: Purchase-to-Pay (P2P) workflow with compensating rollbacks on partial failure.
7. **Role-Based Access Control (RBAC)**: Fine-grained permissions (Procurement Officer, Warehouse Operator, Sales User, Finance Officer, Department Manager, ERP Admin).
8. **Python Finance & Tax Processor**: Exact decimal double-entry balance verification, configurable tax engine (GST/VAT/Sales tax), bank statement reconciliation.
9. **FastAPI Reporting & Analytics**: Executive KPI dashboards, aging reports (AP/AR), stock turnover, gross margin analysis.
10. **External Integrations**: Email notifications, secure document repository, mock vendor API with retry/backoff, standard CSV/JSON accounting ledger export/import.
11. **Incident Recovery & Health Monitoring**: Ledger audit checks, duplicate invoice interceptor, idempotency keys, compensation recovery.

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js >= 20.x
- Python >= 3.10
- PostgreSQL >= 15 (or Docker)
- Redis >= 7 (optional for local in-memory fallback)
- Docker & Docker Compose (optional for full container stack)

### 1. Environment Setup
```bash
cp .env.example .env
```

### 2. Run Database Migrations & Seeds
```bash
cd database
# Run migrations and seed synthetic enterprise dataset
npm run migrate
npm run seed
```

### 3. Launch Core Backend (Express)
```bash
cd backend
npm install
npm run dev
# Running on http://localhost:4000
```

### 4. Launch Python Finance & Analytics Service (FastAPI)
```bash
cd python-service
python -m venv venv
# On Windows: .\venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000 --reload
# Running on http://localhost:8000 (Docs: http://localhost:8000/docs)
```

### 5. Launch Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
# Running on http://localhost:3000
```

---

## 🧪 Testing Suite
EnterpriseX includes end-to-end and unit test suites:
```bash
# Run backend test suite (unit, integration, sagas, RBAC)
cd backend && npm test

# Run Python financial validation tests
cd python-service && pytest

# Run end-to-end integration scenario (Purchase-to-Pay, Rollback, Duplicate prevention)
npm run test:e2e
```

---

## 📋 Evaluation Handbook & Assessments
For detailed walkthroughs and evidence for all 15 cohort assessments:
- [Assessment 01: ERP Frontend Architecture](docs/assessments/assessment-01.md)
- [Assessment 02: ERP Backend Architecture](docs/assessments/assessment-02.md)
- [Assessment 03: ERP Database Design](docs/assessments/assessment-03.md)
- [Assessment 04: ERP Authorization & RBAC](docs/assessments/assessment-04.md)
- [Assessment 05: Python Finance Processing](docs/assessments/assessment-05.md)
- [Assessment 06: FastAPI Business Reporting](docs/assessments/assessment-06.md)
- [Assessment 07: Cross-Module Workflow Engine](docs/assessments/assessment-07.md)
- [Assessment 08: ERP Integrations](docs/assessments/assessment-08.md)
- [Assessment 09: Docker ERP Infrastructure](docs/assessments/assessment-09.md)
- [Assessment 10: Git & Domain Governance](docs/assessments/assessment-10.md)
- [Assessment 11: ERP CI/CD Pipelines](docs/assessments/assessment-11.md)
- [Assessment 12: End-to-End Testing Matrix](docs/assessments/assessment-12.md)
- [Assessment 13: ERP API Documentation](docs/assessments/assessment-13.md)
- [Assessment 14: ERP Deployment & Production Hardening](docs/assessments/assessment-14.md)
- [Assessment 15: Incident Simulation & Runbooks](docs/assessments/assessment-15.md)
