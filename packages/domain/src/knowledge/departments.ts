/** Where a guide or file belongs in the Knowledge Centre. The list is fixed. */
export const KNOWLEDGE_DEPARTMENTS = [
  'sales',
  'projects',
  'discom',
  'service',
  'finance',
  'inventory',
  'team_hr',
  'using_oneohm',
] as const;
export type KnowledgeDepartment = (typeof KNOWLEDGE_DEPARTMENTS)[number];

export const isKnowledgeDepartment = (value: string): value is KnowledgeDepartment =>
  (KNOWLEDGE_DEPARTMENTS as readonly string[]).includes(value);

/** The screens a guide can be the help of: the keys of the web app's menu. */
export const KNOWLEDGE_SCREENS = [
  'today',
  'rewards',
  'visits',
  'live',
  'commandCenter',
  'marketing',
  'leads',
  'quotations',
  'customers',
  'projects',
  'discom',
  'contractors',
  'service',
  'finance',
  'inventory',
  'team',
  'reports',
  'settings',
] as const;
export type KnowledgeScreen = (typeof KNOWLEDGE_SCREENS)[number];

const DEPARTMENT_OF_ROLE: ReadonlyMap<string, KnowledgeDepartment> = new Map([
  ['sales', 'sales'],
  ['marketing', 'sales'],
  ['execution', 'projects'],
  ['liaisoning', 'discom'],
  ['loan', 'discom'],
  ['service', 'service'],
  ['accounts', 'finance'],
  ['store', 'inventory'],
  ['procurement', 'inventory'],
  ['dispatch', 'inventory'],
  ['hr', 'team_hr'],
]);

/**
 * The departments a person works in, in the centre's order. A role the owner made, or one
 * that covers everything (admin), gives none; such a person starts with Using OneOhm.
 */
export function departmentsOfRoles(roleKeys: readonly string[]): KnowledgeDepartment[] {
  const own = new Set(roleKeys.map((key) => DEPARTMENT_OF_ROLE.get(key)));
  return KNOWLEDGE_DEPARTMENTS.filter((department) => own.has(department));
}
