// multitenancy-pack reference: role hierarchy lives in code, not the DB.
// Adding a new role is a code change here, not a migration.

export type Role = 'owner' | 'admin' | 'member' | 'viewer';

const ORDER: Record<Role, number> = {
  owner: 40,
  admin: 30,
  member: 20,
  viewer: 10,
};

export const ALL_ROLES: Role[] = ['owner', 'admin', 'member', 'viewer'];

export function roleAtLeast(have: Role, need: Role): boolean {
  return ORDER[have] >= ORDER[need];
}

export function assertRole(have: Role, need: Role): void {
  if (!roleAtLeast(have, need)) {
    const err = new Error('insufficient_role');
    (err as Error & { status: number }).status = 403;
    throw err;
  }
}
