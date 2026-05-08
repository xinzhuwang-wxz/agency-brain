// multitenancy-pack reference: AsyncLocalStorage-based current-org context.
// Repositories MUST read currentOrgId() and add WHERE org_id = $currentOrgId to every query.

import { AsyncLocalStorage } from 'node:async_hooks';
import type { MiddlewareHandler } from 'hono';
import type { Role } from './rbac';
import { assertRole } from './rbac';

interface OrgContext {
  orgId: string;
  userId: string;
  role: Role;
  superAdmin: boolean;
}

const store = new AsyncLocalStorage<OrgContext>();

export function withOrg<T>(ctx: OrgContext, fn: () => T): T {
  return store.run(ctx, fn);
}

export function withSuperAdmin<T>(userId: string, fn: () => T): T {
  return store.run({ orgId: '__super__', userId, role: 'owner', superAdmin: true }, fn);
}

export function currentOrg(): OrgContext {
  const ctx = store.getStore();
  if (!ctx) throw new Error('no_org_context — wrap your handler in withOrg(...)');
  return ctx;
}

export function currentOrgId(): string {
  const ctx = currentOrg();
  if (ctx.superAdmin) {
    throw new Error('refusing_to_scope_query_for_superadmin — use a super-admin-aware repo');
  }
  return ctx.orgId;
}

/** Hono middleware: reads x-org-id, looks up membership, binds context. */
export function orgScope(deps: {
  loadMembership: (userId: string, orgId: string) => Promise<{ role: Role } | null>;
}): MiddlewareHandler<{ Variables: { user: { id: string }; org?: OrgContext } }> {
  return async (c, next) => {
    const orgId = c.req.header('x-org-id');
    if (!orgId) return c.json({ error: 'missing_x_org_id' }, 400);

    const user = c.get('user');
    const membership = await deps.loadMembership(user.id, orgId);
    if (!membership) return c.json({ error: 'not_a_member' }, 403);

    const ctx: OrgContext = { orgId, userId: user.id, role: membership.role, superAdmin: false };
    c.set('org', ctx);
    await withOrg(ctx, () => next());
  };
}

export function requireRole(min: Role): MiddlewareHandler {
  return async (c, next) => {
    const ctx = currentOrg();
    assertRole(ctx.role, min);
    await next();
  };
}
