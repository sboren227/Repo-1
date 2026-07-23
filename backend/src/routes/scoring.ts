import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { scoringConfigs, DEFAULT_SCORING_CONFIG, type ScoringConfig } from '../db/schema';
import { authMiddleware } from '../middleware/auth';

export const scoringRoute = new Hono();

// All routes require authentication
scoringRoute.use('*', authMiddleware);

function isScoringConfig(value: unknown): value is ScoringConfig {
  if (!value || typeof value !== 'object') return false;

  const v = value as Record<string, unknown>;

  // Validate weights
  if (!v.weights || typeof v.weights !== 'object') return false;
  const w = v.weights as Record<string, unknown>;
  const weightKeys = ['timeInBusiness', 'monthlyRevenue', 'creditRange', 'equipmentType', 'equipmentCost'];
  for (const key of weightKeys) {
    if (typeof w[key] !== 'number') return false;
  }

  // Validate thresholds
  if (!v.thresholds || typeof v.thresholds !== 'object') return false;
  const t = v.thresholds as Record<string, unknown>;
  for (const key of ['tierA', 'tierB', 'tierC']) {
    if (typeof t[key] !== 'number') return false;
  }

  // Validate rate ranges
  if (!v.rateRanges || typeof v.rateRanges !== 'object') return false;
  const rr = v.rateRanges as Record<string, unknown>;
  for (const key of ['tierA', 'tierB', 'tierC']) {
    const range = rr[key];
    if (!range || typeof range !== 'object') return false;
    const r = range as Record<string, unknown>;
    if (typeof r.min !== 'number' || typeof r.max !== 'number') return false;
  }

  // Validate mappings
  if (!v.creditScoreMapping || typeof v.creditScoreMapping !== 'object') return false;
  if (!v.timeInBusinessMapping || typeof v.timeInBusinessMapping !== 'object') return false;
  if (!v.revenueMapping || typeof v.revenueMapping !== 'object') return false;

  return true;
}

// GET /api/scoring — get current tenant's scoring config
scoringRoute.get('/scoring', async (c) => {
  try {
    const { tenantId } = c.get('auth');
    const db = getDb();

    const [config] = await db
      .select({
        id: scoringConfigs.id,
        config: scoringConfigs.config,
        updatedAt: scoringConfigs.updatedAt,
      })
      .from(scoringConfigs)
      .where(eq(scoringConfigs.tenantId, tenantId))
      .limit(1);

    if (config) {
      return c.json({ success: true, data: config });
    }

    // Return defaults if no config exists
    return c.json({
      success: true,
      data: {
        id: null,
        config: DEFAULT_SCORING_CONFIG,
        updatedAt: null,
      },
    });
  } catch (err) {
    console.error('Get scoring config error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// PUT /api/scoring — update scoring config
scoringRoute.put('/scoring', async (c) => {
  try {
    const { tenantId } = c.get('auth');
    const db = getDb();

    const body = await c.req.json();

    if (!isScoringConfig(body)) {
      return c.json(
        { success: false, error: 'Invalid scoring config format' },
        400,
      );
    }

    // Upsert: check if config exists
    const [existing] = await db
      .select({ id: scoringConfigs.id })
      .from(scoringConfigs)
      .where(eq(scoringConfigs.tenantId, tenantId))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(scoringConfigs)
        .set({
          config: body,
          updatedAt: new Date(),
        })
        .where(eq(scoringConfigs.tenantId, tenantId))
        .returning();

      return c.json({ success: true, data: updated });
    }

    // Insert new
    const [inserted] = await db
      .insert(scoringConfigs)
      .values({
        tenantId,
        config: body,
      })
      .returning();

    return c.json({ success: true, data: inserted }, 201);
  } catch (err) {
    console.error('Update scoring config error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});
