import { Hono } from 'hono';
import { eq, and, like, or, desc, asc, sql, count } from 'drizzle-orm';
import { getDb } from '../db';
import { leads } from '../db/schema';
import { authMiddleware } from '../middleware/auth';
import type { SQL } from 'drizzle-orm';

export const leadsRoute = new Hono();

// All routes require authentication
leadsRoute.use('*', authMiddleware);

// GET /api/leads — list leads with pagination, filtering, search, sorting
leadsRoute.get('/leads', async (c) => {
  try {
    const { tenantId } = c.get('auth');
    const db = getDb();

    const page = Math.max(1, parseInt(c.req.query('page') || '1'));
    const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit') || '20')));
    const status = c.req.query('status');
    const search = c.req.query('search');
    const sortByRaw = c.req.query('sortBy') || 'created_at';
    const sortDirRaw = c.req.query('sortDir') || 'desc';

    // Build where clauses
    const whereClauses: SQL[] = [eq(leads.tenantId, tenantId)];

    if (status) {
      whereClauses.push(eq(leads.status, status));
    }

    if (search) {
      const searchLower = `%${search.toLowerCase()}%`;
      whereClauses.push(
        or(
          sql`LOWER(${leads.businessName}) LIKE ${searchLower}`,
          sql`LOWER(${leads.equipmentType}) LIKE ${searchLower}`,
        )!,
      );
    }

    // Validate sort column
    const allowedSortCols = ['business_name', 'equipment_type', 'equipment_cost', 'approval_tier', 'status', 'created_at'];
    const sortBy = allowedSortCols.includes(sortByRaw) ? sortByRaw : 'created_at';
    const sortDir = sortDirRaw === 'asc' ? asc : desc;

    // Get sort column reference
    const sortCol = sortBy === 'business_name' ? leads.businessName
      : sortBy === 'equipment_type' ? leads.equipmentType
      : sortBy === 'equipment_cost' ? leads.equipmentCost
      : sortBy === 'approval_tier' ? leads.approvalTier
      : sortBy === 'status' ? leads.status
      : leads.createdAt;

    // Get total count
    const countResult = await db
      .select({ count: count() })
      .from(leads)
      .where(and(...whereClauses));

    const total = countResult[0]?.count ?? 0;
    const totalPages = Math.ceil(total / limit);
    const offset = (page - 1) * limit;

    // Get paginated results
    const leadList = await db
      .select({
        id: leads.id,
        businessName: leads.businessName,
        timeInBusiness: leads.timeInBusiness,
        monthlyRevenue: leads.monthlyRevenue,
        creditRange: leads.creditRange,
        equipmentType: leads.equipmentType,
        equipmentCost: leads.equipmentCost,
        approvalTier: leads.approvalTier,
        rateRangeLow: leads.rateRangeLow,
        rateRangeHigh: leads.rateRangeHigh,
        status: leads.status,
        contactEmail: leads.contactEmail,
        contactPhone: leads.contactPhone,
        createdAt: leads.createdAt,
        updatedAt: leads.updatedAt,
      })
      .from(leads)
      .where(and(...whereClauses))
      .orderBy(sortDir(sortCol))
      .limit(limit)
      .offset(offset);

    return c.json({
      success: true,
      data: {
        leads: leadList,
        total,
        page,
        totalPages,
      },
    });
  } catch (err) {
    console.error('List leads error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// GET /api/leads/export — CSV export of all leads
leadsRoute.get('/leads/export', async (c) => {
  try {
    const { tenantId } = c.get('auth');
    const db = getDb();

    const leadList = await db
      .select({
        businessName: leads.businessName,
        timeInBusiness: leads.timeInBusiness,
        monthlyRevenue: leads.monthlyRevenue,
        creditRange: leads.creditRange,
        equipmentType: leads.equipmentType,
        equipmentCost: leads.equipmentCost,
        approvalTier: leads.approvalTier,
        rateRangeLow: leads.rateRangeLow,
        rateRangeHigh: leads.rateRangeHigh,
        status: leads.status,
        createdAt: leads.createdAt,
      })
      .from(leads)
      .where(eq(leads.tenantId, tenantId))
      .orderBy(desc(leads.createdAt));

    // Build CSV
    const headers = [
      'Business Name',
      'Time in Business',
      'Monthly Revenue',
      'Credit Range',
      'Equipment Type',
      'Equipment Cost',
      'Approval Tier',
      'Rate Range Low',
      'Rate Range High',
      'Status',
      'Date',
    ];

    const escapeCsv = (val: string | number | null | undefined): string => {
      if (val === null || val === undefined) return '';
      const str = String(val);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = leadList.map((l) =>
      [
        l.businessName,
        l.timeInBusiness,
        l.monthlyRevenue,
        l.creditRange,
        l.equipmentType,
        l.equipmentCost,
        l.approvalTier ?? '',
        l.rateRangeLow ?? '',
        l.rateRangeHigh ?? '',
        l.status,
        l.createdAt ? new Date(l.createdAt).toISOString().split('T')[0] : '',
      ]
        .map(escapeCsv)
        .join(','),
    );

    const csv = [headers.join(','), ...rows].join('\n');

    c.header('Content-Type', 'text/csv; charset=utf-8');
    c.header('Content-Disposition', `attachment; filename="prequal-leads-${new Date().toISOString().split('T')[0]}.csv"`);

    return c.body(csv);
  } catch (err) {
    console.error('Export leads error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// GET /api/leads/:id — single lead detail
leadsRoute.get('/leads/:id', async (c) => {
  try {
    const { tenantId } = c.get('auth');
    const leadId = c.req.param('id');
    const db = getDb();

    const [lead] = await db
      .select({
        id: leads.id,
        businessName: leads.businessName,
        timeInBusiness: leads.timeInBusiness,
        monthlyRevenue: leads.monthlyRevenue,
        creditRange: leads.creditRange,
        equipmentType: leads.equipmentType,
        equipmentCost: leads.equipmentCost,
        approvalTier: leads.approvalTier,
        rateRangeLow: leads.rateRangeLow,
        rateRangeHigh: leads.rateRangeHigh,
        status: leads.status,
        contactEmail: leads.contactEmail,
        contactPhone: leads.contactPhone,
        createdAt: leads.createdAt,
        updatedAt: leads.updatedAt,
      })
      .from(leads)
      .where(and(eq(leads.id, leadId), eq(leads.tenantId, tenantId)))
      .limit(1);

    if (!lead) {
      return c.json({ success: false, error: 'Lead not found' }, 404);
    }

    return c.json({ success: true, data: lead });
  } catch (err) {
    console.error('Get lead error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// PATCH /api/leads/:id — update lead status
leadsRoute.patch('/leads/:id', async (c) => {
  try {
    const { tenantId } = c.get('auth');
    const leadId = c.req.param('id');
    const db = getDb();

    const body = await c.req.json();
    const { status } = body;

    const allowedStatuses = ['submitted', 'contacted', 'funded', 'declined'];
    if (!status || !allowedStatuses.includes(status)) {
      return c.json(
        { success: false, error: `Invalid status. Must be one of: ${allowedStatuses.join(', ')}` },
        400,
      );
    }

    const [existing] = await db
      .select({ id: leads.id })
      .from(leads)
      .where(and(eq(leads.id, leadId), eq(leads.tenantId, tenantId)))
      .limit(1);

    if (!existing) {
      return c.json({ success: false, error: 'Lead not found' }, 404);
    }

    const [updated] = await db
      .update(leads)
      .set({
        status,
        updatedAt: new Date(),
      })
      .where(and(eq(leads.id, leadId), eq(leads.tenantId, tenantId)))
      .returning();

    return c.json({ success: true, data: updated });
  } catch (err) {
    console.error('Update lead error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});
