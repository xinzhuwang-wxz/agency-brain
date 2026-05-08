// multitenancy-pack reference: org + invitation routes.
// Type imports come from generated/multitenancy-types — never hand-write field names.

import { Hono } from 'hono';
import { randomBytes, createHash } from 'node:crypto';
import { orgScope, requireRole, currentOrg } from './org-context';
import type {
  Organization,
  OrgWithRole,
  Membership,
  Invitation,
  Role,
} from '../generated/multitenancy-types';
import { ALL_ROLES } from './rbac';

const INVITE_TTL_SECONDS = 7 * 24 * 60 * 60;
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');

export interface OrgRepo {
  createOrg(input: { name: string; slug: string; ownerUserId: string }): Promise<Organization>;
  findOrgById(id: string): Promise<Organization | null>;
  updateOrg(id: string, patch: { name?: string }): Promise<Organization>;

  listOrgsForUser(userId: string): Promise<OrgWithRole[]>;
  loadMembership(userId: string, orgId: string): Promise<{ role: Role } | null>;
  listMembers(orgId: string): Promise<Membership[]>;
  countOwners(orgId: string): Promise<number>;
  updateMemberRole(orgId: string, userId: string, role: Role): Promise<Membership>;
  removeMember(orgId: string, userId: string): Promise<void>;
  isMember(orgId: string, email: string): Promise<boolean>;

  createInvitation(input: {
    orgId: string;
    email: string;
    role: Role;
    tokenHash: string;
    invitedBy: string;
    expiresAt: Date;
  }): Promise<Invitation>;
  listInvitations(orgId: string): Promise<Invitation[]>;
  revokeInvitation(orgId: string, id: string): Promise<void>;
  consumeInvitation(tokenHash: string, acceptingUserEmail: string): Promise<{
    orgId: string; email: string; role: Role;
  } | null>;
  createMembership(input: { orgId: string; userId: string; role: Role }): Promise<Membership>;
}

export interface InviteMailer {
  sendInvitation(args: {
    to: string;
    inviterName: string;
    orgName: string;
    acceptLink: string;
  }): Promise<void>;
}

export function multitenancyRoutes(deps: {
  repo: OrgRepo;
  mailer: InviteMailer;
  appUrl: string;
}) {
  const app = new Hono<{ Variables: { user: { id: string; email: string; name: string | null } } }>();

  // -- /orgs (no org scope; user-level) -----------------------------------------
  app.post('/orgs', async (c) => {
    const body = await c.req.json<{ name: string; slug?: string }>();
    const slug = body.slug ?? slugify(body.name);
    const user = c.get('user');
    const org = await deps.repo.createOrg({ name: body.name, slug, ownerUserId: user.id });
    return c.json(org, 201);
  });

  app.get('/orgs', async (c) => {
    const user = c.get('user');
    return c.json(await deps.repo.listOrgsForUser(user.id));
  });

  // -- /orgs/:orgId/* (scoped) --------------------------------------------------
  const scoped = new Hono<{ Variables: { user: { id: string; email: string; name: string | null } } }>();
  scoped.use('*', orgScope({ loadMembership: deps.repo.loadMembership }));

  scoped.get('/:orgId', async (c) => {
    const org = await deps.repo.findOrgById(c.req.param('orgId'));
    if (!org) return c.json({ error: 'not_found' }, 404);
    return c.json(org);
  });

  scoped.patch('/:orgId', requireRole('admin'), async (c) => {
    const body = await c.req.json<{ name?: string }>();
    return c.json(await deps.repo.updateOrg(c.req.param('orgId'), body));
  });

  scoped.get('/:orgId/members', async (c) => c.json(await deps.repo.listMembers(c.req.param('orgId'))));

  scoped.patch('/:orgId/members/:userId', requireRole('owner'), async (c) => {
    const orgId = c.req.param('orgId');
    const userId = c.req.param('userId');
    const { role } = await c.req.json<{ role: Role }>();
    if (!ALL_ROLES.includes(role)) return c.json({ error: 'invalid_role' }, 422);

    const target = await deps.repo.loadMembership(userId, orgId);
    if (!target) return c.json({ error: 'not_a_member' }, 404);

    if (target.role === 'owner' && role !== 'owner') {
      const owners = await deps.repo.countOwners(orgId);
      if (owners <= 1) return c.json({ error: 'last_owner' }, 409);
    }
    return c.json(await deps.repo.updateMemberRole(orgId, userId, role));
  });

  scoped.delete('/:orgId/members/:userId', async (c) => {
    const orgId = c.req.param('orgId');
    const userId = c.req.param('userId');
    const ctx = currentOrg();
    // self-leave OR admin/owner kicking someone else
    if (ctx.userId !== userId) {
      if (ctx.role !== 'owner' && ctx.role !== 'admin') {
        return c.json({ error: 'insufficient_role' }, 403);
      }
    }
    const target = await deps.repo.loadMembership(userId, orgId);
    if (target?.role === 'owner') {
      const owners = await deps.repo.countOwners(orgId);
      if (owners <= 1) return c.json({ error: 'last_owner' }, 409);
    }
    await deps.repo.removeMember(orgId, userId);
    return c.body(null, 204);
  });

  scoped.post('/:orgId/invitations', requireRole('admin'), async (c) => {
    const orgId = c.req.param('orgId');
    const { email, role } = await c.req.json<{ email: string; role: Role }>();
    if (!ALL_ROLES.includes(role)) return c.json({ error: 'invalid_role' }, 422);

    if (await deps.repo.isMember(orgId, email)) return c.json({ error: 'already_member' }, 409);

    const token = newToken();
    const inviter = c.get('user');
    const inv = await deps.repo.createInvitation({
      orgId,
      email,
      role,
      tokenHash: sha256(token),
      invitedBy: inviter.id,
      expiresAt: new Date(Date.now() + INVITE_TTL_SECONDS * 1000),
    });

    const org = await deps.repo.findOrgById(orgId);
    await deps.mailer.sendInvitation({
      to: email,
      inviterName: inviter.name ?? inviter.email,
      orgName: org!.name,
      acceptLink: `${deps.appUrl}/invitations/${token}/accept`,
    });
    return c.json(inv, 201);
  });

  scoped.get('/:orgId/invitations', requireRole('admin'), async (c) =>
    c.json(await deps.repo.listInvitations(c.req.param('orgId'))),
  );

  scoped.delete('/:orgId/invitations/:invitationId', requireRole('admin'), async (c) => {
    await deps.repo.revokeInvitation(c.req.param('orgId'), c.req.param('invitationId'));
    return c.body(null, 204);
  });

  app.route('/orgs', scoped);

  // -- /invitations/:token/accept (no org scope; the token is the auth) ---------
  app.post('/invitations/:token/accept', async (c) => {
    const token = c.req.param('token');
    const user = c.get('user');
    const claim = await deps.repo.consumeInvitation(sha256(token), user.email);
    if (!claim) return c.json({ error: 'invalid_or_expired_token' }, 400);
    const m = await deps.repo.createMembership({
      orgId: claim.orgId,
      userId: user.id,
      role: claim.role,
    });
    return c.json(m, 200);
  });

  return app;
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'org';
}
