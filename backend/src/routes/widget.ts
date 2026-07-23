import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { tenants, scoringConfigs, leads, DEFAULT_SCORING_CONFIG } from '../db/schema';
import { scoreLead } from '../lib/scoring';
import { dispatchWebhook } from '../lib/webhook';

export const widgetRoute = new Hono();

// Permissive CORS for widget routes — the widget is embedded on any dealer site
widgetRoute.use(
  '*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
  }),
);

// GET /api/widget/config/:tenantSlug — return tenant branding config
widgetRoute.get('/widget/config/:tenantSlug', async (c) => {
  try {
    const slug = c.req.param('tenantSlug');
    const db = getDb();

    const [tenant] = await db
      .select({
        name: tenants.name,
        primaryColor: tenants.primaryColor,
        logoUrl: tenants.logoUrl,
      })
      .from(tenants)
      .where(eq(tenants.slug, slug))
      .limit(1);

    if (!tenant) {
      return c.json({ success: false, error: 'Tenant not found' }, 404);
    }

    return c.json({
      success: true,
      data: {
        tenantName: tenant.name,
        primaryColor: tenant.primaryColor || '#2563eb',
        logoUrl: tenant.logoUrl || null,
      },
    });
  } catch (err) {
    console.error('Widget config error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// POST /api/widget/submit — public: accept form data, score, create lead
widgetRoute.post('/widget/submit', async (c) => {
  try {
    const body = await c.req.json();

    // Validate required fields
    const requiredFields = [
      'tenantSlug',
      'businessName',
      'timeInBusiness',
      'monthlyRevenue',
      'creditRange',
      'equipmentType',
      'equipmentCost',
    ];

    const errors: Record<string, string> = {};

    for (const field of requiredFields) {
      if (!body[field]) {
        errors[field] = `${field} is required`;
      }
    }

    // Validate equipmentCost is a positive number
    if (body.equipmentCost !== undefined) {
      const cost = Number(body.equipmentCost);
      if (isNaN(cost) || cost <= 0) {
        errors.equipmentCost = 'equipmentCost must be a positive number';
      } else {
        body.equipmentCost = cost;
      }
    }

    // Validate timeInBusiness
    const validTimeInBusiness = ['5+ years', '3-5 years', '1-3 years', '<1 year'];
    if (body.timeInBusiness && !validTimeInBusiness.includes(body.timeInBusiness)) {
      errors.timeInBusiness = `Must be one of: ${validTimeInBusiness.join(', ')}`;
    }

    // Validate monthlyRevenue
    const validRevenue = ['over500k', '250k-500k', '100k-250k', '50k-100k', 'under50k'];
    if (body.monthlyRevenue && !validRevenue.includes(body.monthlyRevenue)) {
      errors.monthlyRevenue = `Must be one of: ${validRevenue.join(', ')}`;
    }

    // Validate creditRange
    const validCredit = ['excellent', 'good', 'fair', 'poor'];
    if (body.creditRange && !validCredit.includes(body.creditRange)) {
      errors.creditRange = `Must be one of: ${validCredit.join(', ')}`;
    }

    if (Object.keys(errors).length > 0) {
      return c.json({ success: false, errors }, 400);
    }

    // Optional fields
    const contactEmail = body.contactEmail?.trim() || null;
    const contactPhone = body.contactPhone?.trim() || null;

    // Validate email format if provided
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      errors.contactEmail = 'Invalid email format';
    }

    if (Object.keys(errors).length > 0) {
      return c.json({ success: false, errors }, 400);
    }

    const db = getDb();

    // Look up tenant by slug
    const [tenant] = await db
      .select({
        id: tenants.id,
        name: tenants.name,
        webhookUrl: tenants.webhookUrl,
      })
      .from(tenants)
      .where(eq(tenants.slug, body.tenantSlug))
      .limit(1);

    if (!tenant) {
      return c.json({ success: false, error: 'Tenant not found' }, 404);
    }

    // Load tenant's scoring config
    const [scoringConfig] = await db
      .select({ config: scoringConfigs.config })
      .from(scoringConfigs)
      .where(eq(scoringConfigs.tenantId, tenant.id))
      .limit(1);

    const config = scoringConfig?.config || DEFAULT_SCORING_CONFIG;

    // Score the lead
    const result = scoreLead(
      {
        timeInBusiness: body.timeInBusiness,
        monthlyRevenue: body.monthlyRevenue,
        creditRange: body.creditRange,
        equipmentType: body.equipmentType,
        equipmentCost: body.equipmentCost,
      },
      config,
    );

    // Create lead record
    const [lead] = await db
      .insert(leads)
      .values({
        tenantId: tenant.id,
        businessName: body.businessName.trim(),
        timeInBusiness: body.timeInBusiness,
        monthlyRevenue: body.monthlyRevenue,
        creditRange: body.creditRange,
        equipmentType: body.equipmentType.trim(),
        equipmentCost: String(body.equipmentCost),
        approvalTier: result.tier,
        rateRangeLow: String(result.rateRange.min),
        rateRangeHigh: String(result.rateRange.max),
        status: 'submitted',
        contactEmail,
        contactPhone,
      })
      .returning();

    // Fire-and-forget webhook notification (never blocks the response)
    dispatchWebhook(tenant.webhookUrl, tenant.id, {
      id: lead.id,
      businessName: lead.businessName,
      timeInBusiness: lead.timeInBusiness,
      monthlyRevenue: lead.monthlyRevenue,
      creditRange: lead.creditRange,
      equipmentType: lead.equipmentType,
      equipmentCost: Number(lead.equipmentCost),
      approvalTier: lead.approvalTier,
      rateRangeLow: lead.rateRangeLow ? Number(lead.rateRangeLow) : null,
      rateRangeHigh: lead.rateRangeHigh ? Number(lead.rateRangeHigh) : null,
      status: lead.status,
      contactEmail: lead.contactEmail,
      contactPhone: lead.contactPhone,
      createdAt: lead.createdAt?.toISOString?.() ?? new Date().toISOString(),
    });

    return c.json({
      success: true,
      data: {
        leadId: lead.id,
        approvalTier: result.tier,
        rateRangeLow: result.rateRange.min,
        rateRangeHigh: result.rateRange.max,
        score: result.score,
        tenantName: tenant.name,
      },
    });
  } catch (err) {
    console.error('Widget submit error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});
