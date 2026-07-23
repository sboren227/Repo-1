import { Hono } from 'hono';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { tenants, users } from '../db/schema';
import { authMiddleware, signToken } from '../middleware/auth';

const SALT_ROUNDS = 10;

export const authRoute = new Hono();

// POST /api/auth/signup
authRoute.post('/auth/signup', async (c) => {
  try {
    const body = await c.req.json();
    const { email, password, tenantName, tenantSlug } = body;

    // Validate required fields
    if (!email || !password || !tenantName || !tenantSlug) {
      return c.json(
        { success: false, error: 'Missing required fields: email, password, tenantName, tenantSlug' },
        400,
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return c.json({ success: false, error: 'Invalid email format' }, 400);
    }

    // Validate password length
    if (password.length < 8) {
      return c.json(
        { success: false, error: 'Password must be at least 8 characters' },
        400,
      );
    }

    // Validate slug is URL-safe
    const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    if (!slugRegex.test(tenantSlug)) {
      return c.json(
        {
          success: false,
          error: 'Slug must contain only lowercase letters, numbers, and hyphens',
        },
        400,
      );
    }

    const db = getDb();

    // Check if slug already exists
    const existingTenant = await db
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.slug, tenantSlug))
      .limit(1);

    if (existingTenant.length > 0) {
      return c.json(
        { success: false, error: 'A tenant with this slug already exists' },
        409,
      );
    }

    // Check if email already exists
    const existingUser = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (existingUser.length > 0) {
      return c.json(
        { success: false, error: 'A user with this email already exists' },
        409,
      );
    }

    // Create tenant
    const [tenant] = await db
      .insert(tenants)
      .values({
        name: tenantName,
        slug: tenantSlug,
      })
      .returning();

    // Hash password and create user
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const [user] = await db
      .insert(users)
      .values({
        tenantId: tenant.id,
        email: email.toLowerCase(),
        passwordHash,
        role: 'admin',
      })
      .returning({
        id: users.id,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      });

    // Sign JWT
    const token = signToken({ userId: user.id, tenantId: tenant.id });

    return c.json(
      {
        success: true,
        data: {
          token,
          user: {
            id: user.id,
            email: user.email,
            role: user.role,
            createdAt: user.createdAt,
          },
          tenant: {
            id: tenant.id,
            name: tenant.name,
            slug: tenant.slug,
            logoUrl: tenant.logoUrl,
            primaryColor: tenant.primaryColor,
            webhookUrl: tenant.webhookUrl,
          },
        },
      },
      201,
    );
  } catch (err) {
    console.error('Signup error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// POST /api/auth/login
authRoute.post('/auth/login', async (c) => {
  try {
    const body = await c.req.json();
    const { email, password } = body;

    if (!email || !password) {
      return c.json(
        { success: false, error: 'Email and password are required' },
        400,
      );
    }

    const db = getDb();

    // Find user by email with tenant join
    const result = await db
      .select({
        user: {
          id: users.id,
          email: users.email,
          passwordHash: users.passwordHash,
          role: users.role,
          createdAt: users.createdAt,
        },
        tenant: {
          id: tenants.id,
          name: tenants.name,
          slug: tenants.slug,
          logoUrl: tenants.logoUrl,
          primaryColor: tenants.primaryColor,
          webhookUrl: tenants.webhookUrl,
        },
      })
      .from(users)
      .innerJoin(tenants, eq(users.tenantId, tenants.id))
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (result.length === 0) {
      return c.json(
        { success: false, error: 'Invalid email or password' },
        401,
      );
    }

    const { user, tenant } = result[0];

    // Compare password
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return c.json(
        { success: false, error: 'Invalid email or password' },
        401,
      );
    }

    // Sign JWT
    const token = signToken({ userId: user.id, tenantId: tenant.id });

    return c.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          createdAt: user.createdAt,
        },
        tenant: {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          logoUrl: tenant.logoUrl,
          primaryColor: tenant.primaryColor,
          webhookUrl: tenant.webhookUrl,
        },
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});

// GET /api/auth/me
authRoute.get('/auth/me', authMiddleware, async (c) => {
  try {
    const { userId, tenantId } = c.get('auth');
    const db = getDb();

    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      return c.json({ success: false, error: 'User not found' }, 404);
    }

    const [tenant] = await db
      .select({
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
        logoUrl: tenants.logoUrl,
        primaryColor: tenants.primaryColor,
        webhookUrl: tenants.webhookUrl,
      })
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);

    return c.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          createdAt: user.createdAt,
        },
        tenant: tenant || null,
      },
    });
  } catch (err) {
    console.error('Me error:', err);
    return c.json({ success: false, error: 'Internal server error' }, 500);
  }
});
