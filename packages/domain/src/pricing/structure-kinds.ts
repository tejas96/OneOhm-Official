import type { CardProblem } from './card-checks';
import {
  BUILT_IN_STRUCTURE_TYPES,
  type CostingCard,
  isBuiltInStructureType,
  isStructureKey,
  type SiteSetup,
  type StructureType,
} from './costing-card';

/** One structure kind on a card, as Settings and the pickers list it. */
export interface StructureKind {
  readonly key: StructureType;
  readonly site: SiteSetup;
  readonly builtIn: boolean;
  readonly archived: boolean;
}

type Sites = Pick<CostingCard, 'sites'>;

/** How many structure kinds a card may hold, archived ones included. */
export const MAX_STRUCTURE_KINDS = 40;

/** Every kind on the card: the built-in ones first, then the added ones in order. */
export function structureKinds(card: Sites): StructureKind[] {
  const added = Object.keys(card.sites).filter((key) => !isBuiltInStructureType(key));
  return [...BUILT_IN_STRUCTURE_TYPES, ...added].flatMap((key) => {
    const site = card.sites[key];
    if (!site) return [];
    return [{ key, site, builtIn: isBuiltInStructureType(key), archived: site.archived === true }];
  });
}

/** The kinds a new quotation may use. */
export const offeredStructureKinds = (card: Sites): StructureKind[] =>
  structureKinds(card).filter((kind) => !kind.archived);

/** What most quotes use (583 of 1,040 old quotes since September 2026). */
const USUAL_STRUCTURE: StructureType = 'elevated_6x9';

/**
 * The structure a new quote starts with. The first in the list can be the cheapest one, so
 * an archived start gives way to the usual structure, not to whatever comes first.
 */
export function startStructure(
  kinds: readonly { readonly key: StructureType; readonly archived: boolean }[],
  current: StructureType,
): StructureType {
  const offered = kinds.filter((kind) => !kind.archived).map((kind) => kind.key);
  if (offered.includes(current)) return current;
  return offered.includes(USUAL_STRUCTURE) ? USUAL_STRUCTURE : (offered[0] ?? current);
}

/** The setup a kind prices with; a kind the card no longer has prices as custom. */
export const siteSetupOf = (card: Sites, type: StructureType): SiteSetup =>
  card.sites[type] ?? card.sites.custom;

export type StructureKindProblem = 'unknown' | 'archived';

/**
 * Why a quotation may not use this kind with this card: it is not on it, or it is
 * archived. A quotation that already has the kind (`kept`) may keep it.
 */
export function structureKindProblem(
  card: Sites,
  type: StructureType,
  kept?: StructureType | null,
): StructureKindProblem | null {
  if (kept !== undefined && kept !== null && type === kept) return null;
  const site = card.sites[type];
  if (!site) return 'unknown';
  return site.archived ? 'archived' : null;
}

/** Kinds the previous card had that the next one dropped; kinds are archived, never removed. */
export const removedStructureKinds = (previous: Sites, next: Sites): StructureType[] =>
  Object.keys(previous.sites).filter((key) => !next.sites[key]);

/** A new kind's key made from its name, unlike any taken key. */
export function structureKeyFrom(name: string, taken: readonly string[]): StructureType {
  const base =
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 36)
      .replace(/_+$/, '') || 'structure';
  if (!taken.includes(base)) return base;
  for (let count = 2; ; count += 1) {
    const key = `${base}_${count}`;
    if (!taken.includes(key)) return key;
  }
}

/**
 * The card with a new kind named `name`, set up as a copy of `from` (parts, crew, routes
 * and all) so it prices straight away. Returns the new kind's key.
 */
export function withStructureKind<C extends Sites>(
  card: C,
  name: string,
  from: StructureType = 'rcc_elevated',
): { readonly card: C; readonly key: StructureType } {
  const key = structureKeyFrom(name, Object.keys(card.sites));
  const { archived: _archived, name: _name, ...setup } = siteSetupOf(card, from);
  const trimmed = name.trim();
  const site: SiteSetup = { ...setup, name: trimmed, label: trimmed };
  return { key, card: { ...card, sites: { ...card.sites, [key]: site } } };
}

/**
 * Why the card's structure kinds cannot be saved: keys are short names, every built-in
 * kind is there, added kinds are named, names differ, and at least one kind is in use.
 */
export function structureKindProblems(card: Sites): CardProblem[] {
  const problems: CardProblem[] = [];
  for (const key of BUILT_IN_STRUCTURE_TYPES) {
    if (!card.sites[key])
      problems.push({ path: ['sites', key], message: 'Archive this structure kind instead.' });
  }
  const names = new Map<string, string>();
  for (const [key, site] of Object.entries(card.sites)) {
    if (!isStructureKey(key)) {
      problems.push({
        path: ['sites', key],
        message: 'Use lower case letters, digits and underscores.',
      });
    }
    const name = site.name?.trim() ?? '';
    if (name === '') {
      if (site.name !== undefined || !isBuiltInStructureType(key))
        problems.push({ path: ['sites', key, 'name'], message: 'Name the structure kind.' });
      continue;
    }
    const folded = name.toLowerCase();
    if (names.has(folded))
      problems.push({
        path: ['sites', key, 'name'],
        message: 'Another structure kind uses this name.',
      });
    names.set(folded, key);
  }
  if (Object.keys(card.sites).length > MAX_STRUCTURE_KINDS)
    problems.push({
      path: ['sites'],
      message: `Use at most ${MAX_STRUCTURE_KINDS} structure kinds.`,
    });
  if (structureKinds(card).every((kind) => kind.archived))
    problems.push({ path: ['sites'], message: 'Keep at least one structure kind in use.' });
  return problems;
}
