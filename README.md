# PhantomPay

White-label fintech SaaS platform. Businesses sign up, customize their branding, and get their own payment system powered by PhantomPay infrastructure.

## Architecture

```
phantompay/
├── backend/          # Node.js/Express + TypeScript API
│   └── src/
│       ├── config/       # Database (SQLite)
│       ├── middleware/   # Auth (JWT), tenant resolution
│       ├── routes/       # API endpoints
│       ├── types/        # TypeScript interfaces
│       └── utils/        # Fee calculator, savings logic
├── frontend/         # React + TypeScript + Vite + Tailwind
│   └── src/
│       ├── contexts/     # Auth context
│       ├── pages/
│       │   ├── admin/    # Super admin dashboard
│       │   ├── business/ # Business (tenant) dashboard
│       │   └── app/      # White-label wallet UI
│       └── services/     # API client
└── assets/           # Logo and shared assets
```

## Features

- **Multi-tenant architecture** - each business gets isolated data, users, and wallets
- **White-label branding** - businesses customize colors, logo, and name
- **Wallet system** - send, receive, deposit, withdraw with real-time balance
- **Tiered fee engine** - P2P fees with premium tier discounts (Basic/Plus/VIP)
- **3-layer dashboards** - Super Admin, Business Portal, User Wallet
- **API key access** - businesses get API keys for integration
- **Revenue tracking** - platform-wide fee collection and analytics
- **Role-based access** - super_admin, tenant_admin, user

## Quick Start

### Backend

```bash
cd backend
npm install
cp .env.example .env
npm run dev
# API runs on http://localhost:4000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
# App runs on http://localhost:5173
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register-business` | Register a new business (creates tenant + admin) |
| POST | `/api/auth/register-user` | Register a user within a tenant |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user profile |
| GET | `/api/tenants/branding/:slug` | Get tenant branding (public) |
| PUT | `/api/tenants/branding` | Update tenant branding |
| GET | `/api/tenants/stats` | Get tenant stats |
| GET | `/api/wallets/balance` | Get wallet balance |
| POST | `/api/wallets/deposit` | Deposit money |
| POST | `/api/wallets/send` | Send money (P2P) |
| POST | `/api/wallets/withdraw` | Withdraw money |
| GET | `/api/transactions` | Get transactions |
| GET | `/api/admin/stats` | Platform-wide stats (super_admin) |
| GET | `/api/admin/tenants` | List all tenants (super_admin) |

## Tech Stack

- **Backend**: Node.js, Express, TypeScript, SQLite, JWT, bcrypt
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router
- **Database**: SQLite (upgradeable to PostgreSQL)
