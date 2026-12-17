// Which new roles an old staff member gets (owner-approved, Step 12).

/** Old role code → new role keys. field_worker and pricing_viewer are handled separately. */
const ROLE_MAP: Record<string, string[]> = {
  sales_executive: ['sales'],
  execution: ['execution'],
  liaisoning: ['liaisoning'],
  loan: ['loan'],
  accounts_manager: ['accounts'],
  inventory_manager: ['procurement', 'store'],
  store: ['store'],
  '1dispatch_team': ['dispatch'],
  admin: ['admin'],
  super_admin: ['super_admin'],
  reseller: ['reseller'],
};
/** "Field worker" only meant "does field visits": the department decides the real role. */
const FIELD_WORKER_BY_DEPT: Record<string, string> = {
  sales: 'sales',
  execution: 'execution',
  management: 'admin',
};

export function newRoles(s: {
  roles: string[] | null;
  department: string | null;
  profile_kind: string;
}): string[] {
  const old = (s.roles ?? []).filter((r) => r !== 'customer');
  if (s.profile_kind === 'reseller' || old.includes('reseller')) return ['reseller'];
  const keys = new Set<string>();
  for (const r of old) for (const k of ROLE_MAP[r] ?? []) keys.add(k);
  if (old.includes('field_worker')) {
    const byDept = FIELD_WORKER_BY_DEPT[(s.department ?? '').trim().toLowerCase()];
    if (byDept) keys.add(byDept);
  }
  return [...keys].sort();
}
