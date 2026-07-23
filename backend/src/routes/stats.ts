import { Hono } from 'hono';
import { eq, sql, count } from 'drizzle-orm';
import { getDb } from '../db';
import { leads } from '../db/schema';
import { authMiddleware } from '../middleware/auth';

export const statsRoute = new Hono();

// All routes require authentication
statsRoute.use('*', authMiddleware);

// GET /api/stats — dashboard statistics
statsRoute.get('/stats', async (c) => {
  try {
    const { tenantId } = c.get('auth');
    const db = getDb();

    // Total leads
    const [totalResult] = await db
      .select({ count: count() })
      .from(leads)
      .where(eq(leads.tenantId, tenantId));

    const totalLeads = totalResult?.count ?? 0;

    // By status
    const statusResults = await db
      .select({
        status: leads.status,
        count: count(),
      })
      .from(leads)
      .where(eq(leads.tenantId, tenantId))
      .groupBy(leads.status);

    const byStatus: Record<string, number> = {
      submitted: 0,
      contacted: 0,
      funded: 0,
      declined: 0,
    };

    for (const row of statusResults) {
      if (row.status && row.status in byStatus) {
        byStatus[row.status] = row.count;
      }
    }

    // By tier
    const tierResults = await db
      .select({
        tier: leads.approvalTier,
        count: count(),
      })
      .from(leads)
      .where(eq(leads.tenantId, tenantId))
      .groupBy(leads.approvalTier);

    const byTier: Record<string, number> = {
      A: 0,
      B: 0,
      C: 0,
      Decline: 0,
    };

    for (const row of tierResults) {
      if (row.tier && row.tier in byTier) {
        byTier[row.tier] = row.count;
      }
    }

    // Conversion rate: contacted / total (leads that were contacted after submission)
    const conversionRate = totalLeads > 0
      ? Math.round((byStatus.contacted / totalLeads) * 100)
      : 0;

    // Funding rate: funded / total
    const fundingRate = totalLeads > 0
      ? Math.round((byStatus.funded / totalLeads) * 100)
      : 0;

    // Recent leads (last 5)
    const recentLeads = await db
      .select({
        id: leads.id,
        businessName: leads.businessName,
        equipmentType: leads.equipmentType,
        equipmentCost: leads.equipmentCost,
        approvalTier: leads.approvalTier,
        status: leads.status,
        createdAt: leads.createdAt,
      })
      .from(leads)
      .where(eq(leads.tenantId, tenantId))
      .orderBy(sql`${leads.createdAt} DESC`)
      .limit(5);

    return c.json({
      success: true,
      data: {
        totalLeads,
        byStatus,
        byTier,
        conversionRate,
        fundingRate,
        recentLeads,
      },
    });
  } catch (err) {
    console.error('Stats error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});
