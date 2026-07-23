import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { tenants } from '../db/schema';
import { authMiddleware } from '../middleware/auth';

export const tenantsRoute = new Hono();

// All tenant routes require authentication
tenantsRoute.use('*', authMiddleware);

// GET /api/tenants — list tenants (only returns the authenticated user's tenant)
tenantsRoute.get('/tenants', async (c) => {
  try {
    const { tenantId } = c.get('auth');
    const db = getDb();

    const result = await db
      .select({
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
        logoUrl: tenants.logoUrl,
        primaryColor: tenants.primaryColor,
        webhookUrl: tenants.webhookUrl,
        createdAt: tenants.createdAt,
      })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);

    return c.json({ success: true, data: result });
  } catch (err) {
    console.error('List tenants error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// PUT /api/tenants/:id — update tenant branding
tenantsRoute.put('/tenants/:id', async (c) => {
  try {
    const { tenantId } = c.get('auth');
    const paramId = c.req.param('id');

    // Ensure user can only update their own tenant
    if (paramId !== tenantId) {
      return c.json({ success: false, error: 'Forbidden' }, 403);
    }

    const body = await c.req.json();
    const db = getDb();

    const updateData: Record<string, unknown> = {};

    if (body.logoUrl !== undefined) {
      updateData.logoUrl = body.logoUrl;
    }
    if (body.primaryColor !== undefined) {
      // Basic validation: must be a hex color
      const colorRegex = /^#[0-9a-fA-F]{6}$/;
      if (!colorRegex.test(body.primaryColor)) {
        return c.json(
          { success: false, error: 'primaryColor must be a hex color (e.g., #2563eb)' },
          400,
        );
      }
      updateData.primaryColor = body.primaryColor;
    }
    if (body.webhookUrl !== undefined) {
      // Allow null or a valid URL string
      if (body.webhookUrl !== null && typeof body.webhookUrl === 'string') {
        const trimmed = body.webhookUrl.trim();
        if (trimmed !== '' && !/^https?:\/\/.+/.test(trimmed)) {
          return c.json(
            { success: false, error: 'webhookUrl must be a valid https? URL or null' },
            400,
          );
        }
        updateData.webhookUrl = trimmed || null;
      } else if (body.webhookUrl === null) {
        updateData.webhookUrl = null;
      }
    }

    if (Object.keys(updateData).length === 0) {
      return c.json(
        { success: false, error: 'No valid fields to update (logoUrl, primaryColor, webhookUrl)' },
        400,
      );
    }

    const [updated] = await db
      .update(tenants)
      .set(updateData)
      .where(eq(tenants.id, tenantId))
      .returning();

    return c.json({ success: true, data: updated });
  } catch (err) {
    console.error('Update tenant error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});
