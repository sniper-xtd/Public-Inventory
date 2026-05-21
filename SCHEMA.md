# StockPilot Database Schema Documentation

Complete technical reference for all database tables, relationships, policies, and indexing strategy.

## Table of Contents

1. [Overview](#overview)
2. [Entity Relationship Diagram](#entity-relationship-diagram)
3. [Table Definitions](#table-definitions)
4. [Row Level Security (RLS)](#row-level-security-rls)
5. [Indexes](#indexes)
6. [Common Queries](#common-queries)
7. [Data Integrity Constraints](#data-integrity-constraints)

---

## Overview

**Database Type**: PostgreSQL (Supabase)
**Total Tables**: 10
**RLS Enabled**: Yes (all tables)
**Backup**: Daily (Supabase managed)

### Data Ownership Model

All data is scoped to a `business_id`. Users from different businesses cannot see each other's data via RLS policies.

```
Workflow:
User Login → Retrieve business_id → Filter all queries by business_id → RLS policies enforce
```

---

## Entity Relationship Diagram

```
┌─────────────────────┐
│    users            │
├─────────────────────┤
│ id (PK)             │
│ email (UNIQUE)      │
│ full_name           │
│ role ('boss'/'worker')
│ business_id (FK)    │◄─────────┐
│ created_at          │          │
└─────────────────────┘          │
         ▲                         │
         │ (owner_id)             │
         │                         │
┌────────┴──────────────────────┐ │
│      businesses               │ │
├───────────────────────────────┤ │
│ id (PK)                       │ │
│ name                          │ │
│ owner_id (FK → users.id)      │ │
│ currency                      │ │
│ created_at                    │ │
└───────────────────────────────┘ │
         │ (business_id)          │
         └──────────┬─────────────┘
                    │
    ┌───────────────┼───────────────┐
    │               │               │
    ▼               ▼               ▼
 categories     products        worker_assignments
  (name)        (inventory)    (relationship table)
    │               │
    │               │ (product_id)
    └─────────┬─────┘
              │
    ┌─────────┴──────────┐
    │                    │
    ▼                    ▼
stock_movements      sales
(history tracking)   (transactions)
    │                │
    └────────┬───────┘
             │
          sale_items
       (line items)

Other tables:
- daily_reports (aggregated metrics)
- activity_log (audit trail)
```

---

## Table Definitions

### 1. users

**Purpose**: User accounts for the platform (bosses and workers)

```sql
CREATE TABLE users (
  id UUID DEFAULT auth.uid() PRIMARY KEY,
  email VARCHAR UNIQUE NOT NULL,
  full_name VARCHAR NOT NULL,
  role VARCHAR NOT NULL CHECK (role IN ('boss', 'worker')),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);
```

**Columns**:
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Matches Supabase auth.users.id |
| email | VARCHAR | UNIQUE, NOT NULL | Login email |
| full_name | VARCHAR | NOT NULL | Display name |
| role | VARCHAR | CHECK, NOT NULL | 'boss' or 'worker' |
| business_id | UUID | FK, NOT NULL | Links to business |
| created_at | TIMESTAMP | DEFAULT now() | Account creation time |
| updated_at | TIMESTAMP | DEFAULT now() | Last profile update |

**Triggers**: Auto-update `updated_at` on record change

**RLS**: 
- `SELECT`: Users can see own record + business's workers
- `INSERT`: Only via signup (handled by trigger)
- `UPDATE`: Users can update own full_name
- `DELETE`: Only owner

---

### 2. businesses

**Purpose**: Business/company master record

```sql
CREATE TABLE businesses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR NOT NULL,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  currency VARCHAR DEFAULT 'GHS',
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);
```

**Columns**:
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Business identifier |
| name | VARCHAR | NOT NULL | Business name |
| owner_id | UUID | FK (users) | Boss/owner user ID |
| currency | VARCHAR | DEFAULT 'GHS' | Currency code |
| created_at | TIMESTAMP | DEFAULT now() | Creation date |
| updated_at | TIMESTAMP | DEFAULT now() | Last update |

**RLS**:
- `SELECT`: Owner and assigned workers
- `UPDATE`: Owner only
- `DELETE`: Owner only

---

### 3. categories

**Purpose**: Product categories for organization

```sql
CREATE TABLE categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR NOT NULL,
  created_at TIMESTAMP DEFAULT now(),
  UNIQUE(business_id, name)
);
```

**Columns**:
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Category ID |
| business_id | UUID | FK, NOT NULL | Scopes to business |
| name | VARCHAR | NOT NULL | Category name (e.g., 'Grains') |
| created_at | TIMESTAMP | DEFAULT now() | Creation date |

**Unique Constraint**: `(business_id, name)` - One category name per business

**RLS**:
- `SELECT`: Users of the business
- `INSERT/UPDATE/DELETE`: Boss only

---

### 4. products

**Purpose**: Inventory items/SKUs

```sql
CREATE TABLE products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR NOT NULL,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE SET NULL,
  current_stock INTEGER DEFAULT 0,
  restock_level INTEGER DEFAULT 20,
  unit VARCHAR DEFAULT 'unit',
  cost_price DECIMAL(10,2) DEFAULT 0,
  selling_price DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);
```

**Columns**:
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Product ID |
| business_id | UUID | FK, NOT NULL | Business scope |
| name | VARCHAR | NOT NULL | Product name |
| category_id | UUID | FK (categories) | Category link |
| current_stock | INTEGER | DEFAULT 0 | Current quantity |
| restock_level | INTEGER | DEFAULT 20 | Alert threshold |
| unit | VARCHAR | DEFAULT 'unit' | Unit of measure |
| cost_price | DECIMAL | DEFAULT 0 | Cost to business |
| selling_price | DECIMAL | DEFAULT 0 | Price to customer |
| created_at | TIMESTAMP | DEFAULT now() | Creation date |
| updated_at | TIMESTAMP | DEFAULT now() | Last stock update |

**Indexes**:
- `(business_id, category_id)` - Fast category filtering
- `(business_id, current_stock)` - Low stock queries
- `(business_id)` - General business queries

**RLS**:
- `SELECT`: All business users
- `INSERT/UPDATE`: Boss only
- `DELETE`: Boss only

---

### 5. stock_movements

**Purpose**: Audit trail of all inventory changes

```sql
CREATE TABLE stock_movements (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  worker_id UUID REFERENCES users(id) ON DELETE SET NULL,
  quantity_change INTEGER NOT NULL,
  movement_type VARCHAR NOT NULL CHECK (movement_type IN ('add', 'remove', 'sale', 'adjustment')),
  notes TEXT,
  created_at TIMESTAMP DEFAULT now()
);
```

**Columns**:
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Movement ID |
| product_id | UUID | FK, NOT NULL | Product modified |
| business_id | UUID | FK, NOT NULL | Business scope |
| worker_id | UUID | FK | Worker who made change |
| quantity_change | INTEGER | NOT NULL | +/- amount |
| movement_type | VARCHAR | CHECK, NOT NULL | Type of change |
| notes | TEXT | | Optional reason |
| created_at | TIMESTAMP | DEFAULT now() | When change occurred |

**Movement Types**:
- `add` - Stock addition
- `remove` - Manual reduction
- `sale` - Sale transaction
- `adjustment` - Inventory count correction

**Indexes**:
- `(product_id, created_at DESC)` - Product history
- `(business_id, created_at DESC)` - Business timeline
- `(worker_id, created_at DESC)` - Worker activity

**RLS**:
- `SELECT`: All business users
- `INSERT`: Workers (own actions) + Boss (all)
- `UPDATE/DELETE`: Disabled (audit immutable)

---

### 6. sales

**Purpose**: Sales transactions

```sql
CREATE TABLE sales (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  notes TEXT,
  created_at TIMESTAMP DEFAULT now()
);
```

**Columns**:
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Sale ID |
| business_id | UUID | FK, NOT NULL | Business scope |
| worker_id | UUID | FK, NOT NULL | Worker recording sale |
| total_amount | DECIMAL | NOT NULL | Total GHS amount |
| notes | TEXT | | Optional notes |
| created_at | TIMESTAMP | DEFAULT now() | Sale date/time |

**Indexes**:
- `(business_id, created_at DESC)` - Daily sales
- `(worker_id, created_at DESC)` - Worker sales
- `(created_at)` - Time-based queries

**RLS**:
- `SELECT`: All business users
- `INSERT`: Workers + Boss
- `UPDATE/DELETE`: Boss only

---

### 7. sale_items

**Purpose**: Line items for each sale

```sql
CREATE TABLE sale_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(10,2) NOT NULL,
  line_total DECIMAL(10,2) NOT NULL
);
```

**Columns**:
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Line item ID |
| sale_id | UUID | FK, NOT NULL | Parent sale |
| product_id | UUID | FK, NOT NULL | Product sold |
| quantity | INTEGER | NOT NULL, > 0 | Units sold |
| unit_price | DECIMAL | NOT NULL | Price per unit |
| line_total | DECIMAL | NOT NULL | quantity * unit_price |

**Validation**: `line_total = quantity * unit_price` (enforced in app)

**RLS**: Inherits from sales table

---

### 8. daily_reports

**Purpose**: Pre-aggregated metrics for dashboard

```sql
CREATE TABLE daily_reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  report_date DATE NOT NULL,
  total_sales DECIMAL(10,2) DEFAULT 0,
  total_units_sold INTEGER DEFAULT 0,
  items_in_stock INTEGER DEFAULT 0,
  low_stock_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT now(),
  UNIQUE(business_id, report_date)
);
```

**Columns**:
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Report ID |
| business_id | UUID | FK, NOT NULL | Business scope |
| report_date | DATE | NOT NULL | Date of metrics |
| total_sales | DECIMAL | DEFAULT 0 | GHS sales for day |
| total_units_sold | INTEGER | DEFAULT 0 | Total units |
| items_in_stock | INTEGER | DEFAULT 0 | Count of items |
| low_stock_count | INTEGER | DEFAULT 0 | Below restock |
| created_at | TIMESTAMP | DEFAULT now() | Generated time |

**Purpose**: Performance optimization for dashboard. Update daily via cron job.

**RLS**:
- `SELECT`: All business users
- `INSERT/UPDATE`: Admin/System only

---

### 9. activity_log

**Purpose**: User action audit trail for activity feeds

```sql
CREATE TABLE activity_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  worker_id UUID REFERENCES users(id) ON DELETE SET NULL,
  worker_name VARCHAR NOT NULL,
  action VARCHAR NOT NULL,
  product_name VARCHAR,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  details JSONB,
  created_at TIMESTAMP DEFAULT now()
);
```

**Columns**:
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Log entry ID |
| business_id | UUID | FK, NOT NULL | Business scope |
| worker_id | UUID | FK | Worker who acted |
| worker_name | VARCHAR | NOT NULL | Name snapshot |
| action | VARCHAR | NOT NULL | What happened |
| product_name | VARCHAR | | Product involved |
| product_id | UUID | FK | Product reference |
| details | JSONB | | Additional context |
| created_at | TIMESTAMP | DEFAULT now() | When occurred |

**Example Actions**:
- "Recorded Sale"
- "Added Stock"
- "Reduced Stock"
- "Logged In"
- "Created Product"

**Indexes**:
- `(business_id, created_at DESC)` - Feed queries
- `(worker_id, created_at DESC)` - Worker timeline

**RLS**:
- `SELECT`: All business users
- `INSERT`: Workers + Boss
- `UPDATE/DELETE`: Disabled (immutable)

---

### 10. worker_assignments

**Purpose**: Track worker-to-business relationships (optional, for future multi-business workers)

```sql
CREATE TABLE worker_assignments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  worker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  assigned_date TIMESTAMP DEFAULT now(),
  UNIQUE(worker_id, business_id)
);
```

**Columns**:
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Assignment ID |
| worker_id | UUID | FK, NOT NULL | Worker assigned |
| business_id | UUID | FK, NOT NULL | Business assigned to |
| assigned_date | TIMESTAMP | DEFAULT now() | When assigned |

**Note**: Currently, users have a single `business_id`. This table is for future multi-business support.

---

## Row Level Security (RLS)

All tables have RLS enabled to enforce business isolation.

### RLS Policy Patterns

#### Pattern 1: Boss Access (Full)
```sql
CREATE POLICY "bosses_full_access" ON table_name
FOR ALL
USING (
  business_id = (
    SELECT business_id FROM users 
    WHERE id = auth.uid() AND role = 'boss'
  )
);
```

#### Pattern 2: Worker Read-Only
```sql
CREATE POLICY "workers_read_own_business" ON table_name
FOR SELECT
USING (
  business_id = (
    SELECT business_id FROM users WHERE id = auth.uid()
  )
);
```

#### Pattern 3: Business-Scoped Insert
```sql
CREATE POLICY "users_insert_own_business" ON table_name
FOR INSERT
WITH CHECK (
  business_id = (
    SELECT business_id FROM users WHERE id = auth.uid()
  )
);
```

### Policies Summary

| Table | SELECT | INSERT | UPDATE | DELETE |
|-------|--------|--------|--------|--------|
| users | Self + coworkers | System | Self | Owner |
| businesses | Owner + workers | System | Owner | Owner |
| products | All users | Boss | Boss | Boss |
| categories | All users | Boss | Boss | Boss |
| sales | All users | Worker+Boss | Boss | Boss |
| sale_items | All users | - | - | - |
| stock_movements | All users | Worker+Boss | X | X |
| daily_reports | All users | System | System | X |
| activity_log | All users | Worker+Boss | X | X |

---

## Indexes

### Primary Indexes (Created by Schema)

```sql
-- users
CREATE INDEX idx_users_business_id ON users(business_id);
CREATE INDEX idx_users_email ON users(email) WHERE role = 'boss';

-- products
CREATE INDEX idx_products_business_category ON products(business_id, category_id);
CREATE INDEX idx_products_low_stock ON products(business_id) WHERE current_stock < restock_level;

-- stock_movements
CREATE INDEX idx_movements_product_date ON stock_movements(product_id, created_at DESC);
CREATE INDEX idx_movements_business_date ON stock_movements(business_id, created_at DESC);

-- sales
CREATE INDEX idx_sales_business_date ON sales(business_id, created_at DESC);
CREATE INDEX idx_sales_worker_date ON sales(worker_id, created_at DESC);

-- activity_log
CREATE INDEX idx_activity_business_date ON activity_log(business_id, created_at DESC);
CREATE INDEX idx_activity_worker_date ON activity_log(worker_id, created_at DESC);
```

### Query Performance Tips

1. **Always filter by business_id first**
   ```typescript
   // Good - uses index
   const { data } = await supabase
     .from('products')
     .select('*')
     .eq('business_id', businessId)
     .eq('category_id', catId)

   // Slow - full table scan
   const { data } = await supabase
     .from('products')
     .select('*')
     .eq('category_id', catId)
   ```

2. **Use date ranges for historical data**
   ```typescript
   const { data } = await supabase
     .from('sales')
     .select('*')
     .eq('business_id', businessId)
     .gte('created_at', startDate)
     .lte('created_at', endDate)
   ```

3. **Pagination for large results**
   ```typescript
   const { data } = await supabase
     .from('activity_log')
     .select('*', { count: 'exact' })
     .eq('business_id', businessId)
     .range(0, 49) // Fetch 50 at a time
   ```

---

## Common Queries

### Dashboard KPIs

**Total Products**
```sql
SELECT COUNT(*) as total_products 
FROM products 
WHERE business_id = 'xxx' AND deleted_at IS NULL;
```

**Today's Sales**
```sql
SELECT COALESCE(SUM(total_amount), 0) as today_sales
FROM sales
WHERE business_id = 'xxx' 
AND DATE(created_at) = CURRENT_DATE;
```

**Weekly Revenue**
```sql
SELECT COALESCE(SUM(total_amount), 0) as weekly_revenue
FROM sales
WHERE business_id = 'xxx' 
AND created_at >= CURRENT_DATE - INTERVAL '7 days';
```

**Low Stock Items**
```sql
SELECT name, current_stock, restock_level
FROM products
WHERE business_id = 'xxx' 
AND current_stock < restock_level
ORDER BY current_stock ASC;
```

**Activity Feed**
```sql
SELECT id, worker_name, action, product_name, created_at
FROM activity_log
WHERE business_id = 'xxx'
ORDER BY created_at DESC
LIMIT 10;
```

### Reports

**Daily Sales Summary**
```sql
SELECT DATE(created_at) as sale_date, 
       COUNT(*) as total_transactions,
       SUM(total_amount) as daily_revenue
FROM sales
WHERE business_id = 'xxx'
GROUP BY DATE(created_at)
ORDER BY sale_date DESC;
```

**Product Sales Ranking**
```sql
SELECT p.name, 
       SUM(si.quantity) as units_sold,
       SUM(si.line_total) as revenue
FROM sale_items si
JOIN sales s ON s.id = si.sale_id
JOIN products p ON p.id = si.product_id
WHERE s.business_id = 'xxx'
GROUP BY p.id, p.name
ORDER BY revenue DESC
LIMIT 10;
```

**Worker Performance**
```sql
SELECT u.full_name,
       COUNT(s.id) as sales_count,
       SUM(s.total_amount) as total_sales
FROM users u
LEFT JOIN sales s ON s.worker_id = u.id
WHERE u.business_id = 'xxx' AND u.role = 'worker'
GROUP BY u.id, u.full_name
ORDER BY total_sales DESC;
```

---

## Data Integrity Constraints

### Foreign Key Cascades

- **Delete Business** → Cascades to products, sales, activity_log
- **Delete Product** → Cascades to sale_items, stock_movements
- **Delete User** → Sets worker_id to NULL in sales/stock_movements

### Validation Rules

1. **Products**
   - `current_stock >= 0`
   - `restock_level > 0`
   - `selling_price >= cost_price`

2. **Sales**
   - `total_amount > 0`
   - `quantity > 0` (in sale_items)
   - `line_total = quantity * unit_price`

3. **Stock Movements**
   - `quantity_change != 0`
   - `movement_type IN ('add', 'remove', 'sale', 'adjustment')`

4. **Users**
   - `role IN ('boss', 'worker')`
   - `email` must be unique across system

### Triggers (Future)

```sql
-- Auto-update product.updated_at on stock change
CREATE TRIGGER update_product_timestamp
AFTER INSERT ON stock_movements
FOR EACH ROW
EXECUTE FUNCTION update_product_updated_at();

-- Auto-decrement product.current_stock on sale
CREATE TRIGGER decrement_stock_on_sale
AFTER INSERT ON sale_items
FOR EACH ROW
EXECUTE FUNCTION update_product_stock();
```

---

## Maintenance Scripts

### Weekly Archive (Optional)
```sql
-- Archive activity logs older than 90 days
DELETE FROM activity_log
WHERE created_at < NOW() - INTERVAL '90 days'
AND business_id NOT IN (
  SELECT id FROM businesses 
  WHERE created_at > NOW() - INTERVAL '1 year'
);
```

### Monthly Aggregation
```sql
-- Populate daily_reports if not exists
INSERT INTO daily_reports (business_id, report_date, ...)
SELECT business_id, DATE(created_at), ...
FROM sales
WHERE DATE(created_at) NOT IN (
  SELECT report_date FROM daily_reports
)
ON CONFLICT DO NOTHING;
```

---

**Last Updated**: December 2024
**Schema Version**: 1.0.0
