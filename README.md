# StockPilot - Inventory Management System

A comprehensive glass morphism-styled inventory and sales management application built for businesses in Ghana, with real-time data synchronization via Supabase.

## Table of Contents

- [Project Overview](#project-overview)
- [Tech Stack](#tech-stack)
- [Database Schema](#database-schema)
- [Architecture](#architecture)
- [Setup Instructions](#setup-instructions)
- [Feature Documentation](#feature-documentation)
- [API Routes & Utilities](#api-routes--utilities)
- [Future Updates & Maintenance](#future-updates--maintenance)

---

## Project Overview

**StockPilot** is an inventory management and sales tracking system specifically designed for small to medium-sized businesses in Ghana. It enables business owners to:

- Track inventory levels in real-time
- Record sales and monitor revenue (in Ghana Cedis - GHS)
- Manage worker assignments and activity
- Generate detailed reports and analytics
- Set low-stock alerts and manage reordering

### Key Features

1. **Role-Based Access Control**
   - Boss/Owner: Full dashboard access, worker management, reports, inventory control
   - Workers: View inventory, record sales, log activities

2. **Glass Morphism Design**
   - Modern, sleek UI with backdrop blur effects
   - Dark theme with emerald accents
   - Fully responsive (mobile, tablet, desktop)

3. **Real-Time Data Synchronization**
   - Supabase backend for live data
   - Instant updates across all users
   - Row-Level Security (RLS) for data privacy

4. **Multi-User Support**
   - Authentication via Supabase Auth
   - Business-based data isolation
   - Worker assignment and tracking

---

## Tech Stack

### Frontend
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4 with custom glass morphism components
- **Fonts**: DM Sans (body), Syne (display)
- **Icons**: Lucide React

### Backend
- **Database**: Supabase PostgreSQL
- **Authentication**: Supabase Auth (Email/Password)
- **Real-time Updates**: Supabase Realtime subscriptions
- **File Storage**: Supabase Storage (optional)

### Development
- **Package Manager**: pnpm
- **Build**: Next.js with Turbopack
- **Version Control**: Git + GitHub

---

## Database Schema

### Tables Overview

```
1. users               - User accounts and profiles
2. businesses         - Business information
3. worker_assignments - Worker-to-business relationships
4. categories         - Product categories
5. products           - Inventory items
6. stock_movements    - Stock increase/decrease tracking
7. sales              - Sales transactions
8. sale_items         - Line items in sales
9. daily_reports      - Daily aggregated metrics
10. activity_log      - User action tracking
```

### Detailed Schema

#### 1. **users** table
```sql
- id (UUID, PK)
- email (VARCHAR, UNIQUE)
- full_name (VARCHAR)
- role (ENUM: 'boss', 'worker')
- business_id (UUID, FK -> businesses.id)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

**RLS Policy**: Users can only view/update their own records or their business's workers.

#### 2. **businesses** table
```sql
- id (UUID, PK)
- name (VARCHAR)
- owner_id (UUID, FK -> users.id)
- currency (VARCHAR, default: 'GHS')
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

**RLS Policy**: Only the business owner can view/update their business.

#### 3. **categories** table
```sql
- id (UUID, PK)
- business_id (UUID, FK -> businesses.id)
- name (VARCHAR)
- created_at (TIMESTAMP)
```

**RLS Policy**: Users can only access categories for their business.

#### 4. **products** table
```sql
- id (UUID, PK)
- business_id (UUID, FK -> businesses.id)
- name (VARCHAR)
- category_id (UUID, FK -> categories.id)
- current_stock (INTEGER)
- restock_level (INTEGER)
- unit (VARCHAR) -- e.g., 'bag', 'bottle', 'box'
- cost_price (DECIMAL)
- selling_price (DECIMAL)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

**Indexes**: 
- `(business_id, category_id)`
- `(business_id, current_stock)` -- for low stock queries

**RLS Policy**: Users can only access products for their business.

#### 5. **stock_movements** table
```sql
- id (UUID, PK)
- product_id (UUID, FK -> products.id)
- business_id (UUID, FK -> businesses.id)
- worker_id (UUID, FK -> users.id)
- quantity_change (INTEGER)
- movement_type (ENUM: 'add', 'remove', 'sale', 'adjustment')
- notes (TEXT)
- created_at (TIMESTAMP)
```

**RLS Policy**: Workers can log movements, bosses can view all.

#### 6. **sales** table
```sql
- id (UUID, PK)
- business_id (UUID, FK -> businesses.id)
- worker_id (UUID, FK -> users.id)
- total_amount (DECIMAL)
- notes (TEXT, optional)
- created_at (TIMESTAMP)
```

**RLS Policy**: Workers can create sales, bosses can view all sales.

#### 7. **sale_items** table
```sql
- id (UUID, PK)
- sale_id (UUID, FK -> sales.id)
- product_id (UUID, FK -> products.id)
- quantity (INTEGER)
- unit_price (DECIMAL)
- line_total (DECIMAL)
```

**RLS Policy**: Inherits from sales table.

#### 8. **daily_reports** table
```sql
- id (UUID, PK)
- business_id (UUID, FK -> businesses.id)
- report_date (DATE)
- total_sales (DECIMAL)
- total_units_sold (INTEGER)
- items_in_stock (INTEGER)
- low_stock_count (INTEGER)
- created_at (TIMESTAMP)
```

**Purpose**: Pre-aggregated data for reporting performance.

#### 9. **activity_log** table
```sql
- id (UUID, PK)
- business_id (UUID, FK -> businesses.id)
- worker_id (UUID, FK -> users.id)
- worker_name (VARCHAR)
- action (VARCHAR) -- e.g., 'Added Stock', 'Recorded Sale'
- product_name (VARCHAR)
- product_id (UUID, optional)
- details (JSONB, optional)
- created_at (TIMESTAMP)
```

**RLS Policy**: Users can view activities for their business.

---

## Architecture

### Project Structure

```
stockpilot/
├── app/                          # Next.js App Router
│   ├── layout.tsx               # Root layout with fonts & theme
│   ├── globals.css              # Global styles & design tokens
│   ├── page.tsx                 # Landing page
│   ├── login/
│   │   └── page.tsx             # Login page (Supabase Auth)
│   ├── signup/
│   │   └── page.tsx             # Signup page (Boss only)
│   ├── dashboard/
│   │   └── page.tsx             # Boss dashboard (live data from sales/products)
│   ├── inventory/
│   │   └── page.tsx             # Inventory management (boss & worker)
│   ├── sales/
│   │   └── page.tsx             # Sales recording & tracking
│   ├── reports/
│   │   └── page.tsx             # Analytics & reports
│   ├── workers/
│   │   └── page.tsx             # Worker management
│   └── settings/
│       └── page.tsx             # App settings
├── components/                  # Reusable React components
│   ├── sidebar.tsx              # Navigation sidebar (glass)
│   ├── navbar.tsx               # Top navigation bar (glass)
│   ├── app-layout.tsx           # Common layout wrapper
│   ├── kpi-card.tsx             # KPI card component
│   └── ...                      # Other UI components
├── lib/
│   ├── supabase.ts              # Supabase client & types
│   ├── currency.ts              # Currency formatting utilities
│   └── utils.ts                 # General utilities
├── scripts/
│   └── 001_create_schema.sql    # Database schema migration
├── public/                      # Static assets
├── package.json
├── tailwind.config.ts
├── next.config.mjs
├── tsconfig.json
└── README.md
```

### Data Flow

```
User Login/Signup
    ↓
Supabase Auth (Email/Password)
    ↓
User record created with role & business_id
    ↓
App stores userId, businessId, userType in localStorage
    ↓
API calls filtered by businessId (RLS policies enforce)
    ↓
Real-time subscriptions for live updates
    ↓
UI renders user-specific data only
```

### Component Hierarchy

```
<RootLayout>
  ├── <Page> (Landing)
  ├── <LoginPage>
  ├── <SignupPage>
  └── <AppLayout>
      ├── <Sidebar> (glass-morphism, role-based nav)
      ├── <Navbar> (glass-morphism, user menu)
      └── <Content>
          ├── <DashboardPage> (KPI cards, charts, activity feed)
          ├── <InventoryPage> (product table, filters, add stock modal)
          ├── <SalesPage> (sales form, recent sales)
          ├── <ReportsPage> (charts, date range, export)
          ├── <WorkersPage> (worker cards, management modal)
          └── <SettingsPage> (profile, preferences)
```

---

## Setup Instructions

### Prerequisites

- Node.js 18+ and pnpm
- Supabase account (https://supabase.com)
- Git

### 1. Clone & Install

```bash
# Clone the repository
git clone <your-repo-url>
cd stockpilot

# Install dependencies
pnpm install
```

### 2. Supabase Setup

1. Create a new Supabase project at https://supabase.com
2. In Supabase console:
   - Go to **SQL Editor**
   - Create a new query
   - Copy the content from `scripts/001_create_schema.sql`
   - Run the query to create all tables and RLS policies

### 3. Environment Variables

Create a `.env.local` file in the project root:

```env
# Supabase (from Project Settings > API)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
```

Get these values from your Supabase project:
- **URL**: Settings > API > Project URL
- **ANON KEY**: Settings > API > Project API keys > anon/public

### 4. Database Initialization

The schema is applied during setup. To verify:

```bash
# The database tables should exist:
# - users, businesses, categories, products, sales, etc.
```

### 5. Run Development Server

```bash
pnpm dev
```

Visit http://localhost:3000

### 6. Test Accounts

Since auth is connected to Supabase, you need to create accounts:

1. Go to http://localhost:3000/signup
2. Create a boss/owner account
3. Business is automatically created
4. Log in to access the dashboard

---

## Feature Documentation

### 1. Authentication

**File**: `app/login/page.tsx`, `app/signup/page.tsx`

- Sign up creates:
  1. Supabase Auth user (via email/password)
  2. `businesses` record (owned by user)
  3. `users` record with role='boss'

- Log in retrieves:
  1. User role and business_id
  2. Stores in localStorage for quick access
  3. Routes to dashboard (boss) or inventory (worker)

### 2. Dashboard (Boss Only)

**File**: `app/dashboard/page.tsx`

**Live Data Queries:**
- Total products: `SELECT COUNT(*) FROM products WHERE business_id = ?`
- Sales today: `SUM(total_amount) FROM sales WHERE business_id = ? AND created_at >= today`
- Weekly revenue: `SUM(total_amount) FROM sales WHERE created_at >= 7 days ago`
- Low stock items: `SELECT * FROM products WHERE current_stock < restock_level`
- Activity feed: `SELECT * FROM activity_log WHERE business_id = ? ORDER BY created_at DESC LIMIT 5`

**KPI Cards:**
- Total Products count
- Sales Today (GHS currency)
- Weekly Revenue (GHS currency)
- Low Stock Alerts count

**Activity Feed**: Shows recent worker actions (stock additions, sales, adjustments)

### 3. Inventory Management

**File**: `app/inventory/page.tsx`

**Features:**
- View all products with current stock vs. restock levels
- Filter by category
- Search by product name
- Status badges (In Stock, Low Stock, Out of Stock)
- Add stock modal (workers can add, bosses can manage)

**Live Queries:**
- `SELECT * FROM products WHERE business_id = ? ORDER BY name`
- `SELECT * FROM categories WHERE business_id = ?`
- Stock updates trigger `INSERT INTO stock_movements`

### 4. Sales Recording

**File**: `app/sales/page.tsx`

**Features:**
- Quick sales form
- Select products and quantities
- Automatic inventory deduction
- Sales recorded with worker ID
- Recent sales list

**Database Operations:**
1. `INSERT INTO sales` (boss_id, worker_id, total_amount)
2. `INSERT INTO sale_items` (sale_id, product_id, quantity, unit_price)
3. `UPDATE products SET current_stock = current_stock - quantity`
4. `INSERT INTO stock_movements` (tracking record)
5. `INSERT INTO activity_log` (activity record)

### 5. Reports & Analytics

**File**: `app/reports/page.tsx`

**Charts & Metrics:**
- Daily/weekly sales trends
- Revenue growth percentages
- Units sold tracking
- Category breakdown (pie chart)
- Date range filtering
- CSV export functionality

**Data Sources:**
- `sales` and `sale_items` tables for revenue
- `daily_reports` table for aggregated data
- Real-time calculations from `sales` queries

### 6. Worker Management (Boss Only)

**File**: `app/workers/page.tsx`

**Features:**
- View all assigned workers
- Create new worker accounts
- Assign workers to business
- Track worker activity
- View worker-specific sales

**Database Operations:**
1. `INSERT INTO users` (email, full_name, role='worker', business_id)
2. Auto-generate temporary password
3. Link to business via business_id
4. Track activities via worker_id

### 7. Settings

**File**: `app/settings/page.tsx`

**Includes:**
- Profile management
- Business details
- Currency settings (GHS)
- Notification preferences
- Logout functionality

---

## API Routes & Utilities

### Supabase Client

**File**: `lib/supabase.ts`

```typescript
import { supabase } from '@/lib/supabase'

// Authentication
await supabase.auth.signInWithPassword({ email, password })
await supabase.auth.signUp({ email, password })

// Queries
const { data, error } = await supabase
  .from('products')
  .select('*')
  .eq('business_id', businessId)

// Inserts
await supabase
  .from('sales')
  .insert([{ business_id, worker_id, total_amount }])

// Updates
await supabase
  .from('products')
  .update({ current_stock: newStock })
  .eq('id', productId)

// Real-time subscriptions
const subscription = supabase
  .from('sales')
  .on('*', (payload) => {
    // Handle new sales
  })
  .subscribe()
```

### Currency Utilities

**File**: `lib/currency.ts`

```typescript
import { formatCurrency } from '@/lib/currency'

// Formats number as Ghana Cedis
formatCurrency(45320) // "₵45,320.00"
```

### Common Patterns

**Fetch user data:**
```typescript
const businessId = localStorage.getItem('businessId')
const userId = localStorage.getItem('userId')
const userType = localStorage.getItem('userType')
```

**Error handling:**
```typescript
try {
  const { data, error } = await supabase.from('table').select()
  if (error) throw error
  // Use data
} catch (err) {
  console.error('Query failed:', err.message)
}
```

---

## Future Updates & Maintenance

### Adding New Features

#### Example: Add Supplier Management

1. **Create database table:**
   ```sql
   CREATE TABLE suppliers (
     id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
     business_id UUID NOT NULL REFERENCES businesses(id),
     name VARCHAR NOT NULL,
     email VARCHAR,
     phone VARCHAR,
     created_at TIMESTAMP DEFAULT now()
   );
   
   ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
   CREATE POLICY "Users can view suppliers for their business"
     ON suppliers FOR SELECT
     USING (business_id = (SELECT business_id FROM users WHERE id = auth.uid()));
   ```

2. **Update Supabase client types** (`lib/supabase.ts`):
   ```typescript
   suppliers: {
     Row: { id, business_id, name, email, phone, created_at }
     Insert: Omit<..., 'id' | 'created_at'>
     Update: Partial<...>
   }
   ```

3. **Create page** (`app/suppliers/page.tsx`):
   ```typescript
   // Use AppLayout wrapper
   // Fetch from supabase.from('suppliers').select()
   // Implement CRUD operations
   ```

### Common Maintenance Tasks

#### 1. Backup & Restore Data
- Supabase has built-in backup functionality
- Dashboard > Settings > Backups

#### 2. Update RLS Policies
- Supabase > Project > SQL Editor
- Modify policies in `scripts/001_create_schema.sql`
- Re-run SQL to update

#### 3. Monitor Real-time Subscriptions
- Keep subscriptions cleaned up (call `.unsubscribe()`)
- Use React useEffect cleanup functions
- Monitor Supabase usage in Billing

#### 4. Database Optimization
- Add indexes for frequently filtered columns
- Archive old activity logs (monthly)
- Optimize daily_reports aggregation

### Scaling Considerations

- **User Growth**: Implement pagination for large datasets
- **Data Volume**: Use partitioning for sales/activity tables
- **Performance**: Add Redis caching layer if needed
- **Real-time**: Monitor WebSocket connections in production

### Security Checklist

- ✓ All tables have RLS policies enabled
- ✓ Public role has NO access to sensitive tables
- ✓ Passwords hashed by Supabase Auth
- ✓ API keys stored in environment variables
- ✓ localStorage used for temporary session storage only
- ✓ Sensitive data never logged in console

---

## Support & Troubleshooting

### Common Issues

**"Missing Supabase environment variables"**
- Check `.env.local` has `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Restart development server

**"RLS Policy violation"**
- Ensure user's `business_id` matches the data being accessed
- Check RLS policies are correctly set up

**"Realtime subscription not updating"**
- Ensure the table has been accessed at least once
- Check network connection and Supabase status

### Debugging

Enable debug logging:
```typescript
const { data, error } = await supabase
  .from('products')
  .select('*')
  .eq('business_id', businessId)

if (error) {
  console.error('[DEBUG] Query error:', error.message)
}
```

---

## License

This project is proprietary and confidential.

---

**Last Updated**: December 2024
**Version**: 1.0.0 (Production Ready)
**Database Version**: PostgreSQL 14+ (Supabase)
