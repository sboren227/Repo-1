import {
  pgTable,
  uuid,
  text,
  timestamp,
  numeric,
  jsonb,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const tenants = pgTable('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  logoUrl: text('logo_url'),
  primaryColor: text('primary_color').default('#2563eb'),
  webhookUrl: text('webhook_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id')
    .notNull()
    .references(() => tenants.id, { onDelete: 'cascade' }),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').default('admin').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const scoringConfigs = pgTable(
  'scoring_configs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    config: jsonb('config').notNull().$type<ScoringConfig>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('scoring_configs_tenant_id_idx').on(table.tenantId)],
);

export const leads = pgTable('leads', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id')
    .notNull()
    .references(() => tenants.id, { onDelete: 'cascade' }),
  businessName: text('business_name').notNull(),
  timeInBusiness: text('time_in_business').notNull(),
  monthlyRevenue: text('monthly_revenue').notNull(),
  creditRange: text('credit_range').notNull(),
  equipmentType: text('equipment_type').notNull(),
  equipmentCost: numeric('equipment_cost').notNull(),
  approvalTier: text('approval_tier'),
  rateRangeLow: numeric('rate_range_low'),
  rateRangeHigh: numeric('rate_range_high'),
  status: text('status').default('submitted').notNull(),
  contactEmail: text('contact_email'),
  contactPhone: text('contact_phone'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export interface ScoringConfig {
  weights: {
    timeInBusiness: number;
    monthlyRevenue: number;
    creditRange: number;
    equipmentType: number;
    equipmentCost: number;
  };
  thresholds: {
    tierA: number;
    tierB: number;
    tierC: number;
  };
  rateRanges: {
    tierA: { min: number; max: number };
    tierB: { min: number; max: number };
    tierC: { min: number; max: number };
  };
  creditScoreMapping: Record<string, number>;
  timeInBusinessMapping: Record<string, number>;
  revenueMapping: Record<string, number>;
}

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  weights: {
    timeInBusiness: 25,
    monthlyRevenue: 30,
    creditRange: 25,
    equipmentType: 10,
    equipmentCost: 10,
  },
  thresholds: {
    tierA: 75,
    tierB: 55,
    tierC: 35,
  },
  rateRanges: {
    tierA: { min: 5.5, max: 8.5 },
    tierB: { min: 8.0, max: 12.0 },
    tierC: { min: 11.0, max: 18.0 },
  },
  creditScoreMapping: {
    excellent: 95,
    good: 75,
    fair: 50,
    poor: 25,
  },
  timeInBusinessMapping: {
    '5+ years': 95,
    '3-5 years': 75,
    '1-3 years': 50,
    '<1 year': 20,
  },
  revenueMapping: {
    over500k: 95,
    '250k-500k': 75,
    '100k-250k': 55,
    '50k-100k': 35,
    under50k: 15,
  },
};
