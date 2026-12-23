import type { BuiltInStructureType, CostingCard, StructureType } from '../pricing/costing-card';
import { type StructureKind, structureKinds } from '../pricing/structure-kinds';

type Sites = Pick<CostingCard, 'sites'>;

/** The built-in structures as reports print them (QA F14: picked, not typed). */
const BUILT_IN_WORDS: Readonly<Record<BuiltInStructureType, string>> = {
  rcc_elevated: 'Elevated on RCC roof',
  aluminium_rail: 'Aluminium rail on RCC roof',
  tin_shed: 'Tin shed',
  ground_mount: 'Ground mount',
  custom: 'Custom',
};

/** The built-in words, for a form that has no rate card at hand. */
export const STRUCTURE_CHOICES: readonly string[] = Object.values(BUILT_IN_WORDS);

const wordsOf = ({ key, site }: StructureKind): string =>
  site.name?.trim() || BUILT_IN_WORDS[key as BuiltInStructureType] || site.label;

const onOffer = (card: Sites, quoted: StructureType | null): StructureKind[] =>
  structureKinds(card).filter((kind) => !kind.archived || kind.key === quoted);

/** What a survey may pick: the kinds in use on the rate card, and the one on the quote. */
export const structureChoices = (card: Sites, quoted: StructureType | null): string[] =>
  onOffer(card, quoted).map(wordsOf);

/** The kind a survey's choice names, or null when it is not one of the choices. */
export function structureFromChoice(
  card: Sites,
  text: string,
  quoted: StructureType | null,
): StructureType | null {
  const wanted = text.trim().toLowerCase();
  return onOffer(card, quoted).find((kind) => wordsOf(kind).toLowerCase() === wanted)?.key ?? null;
}

/**
 * The structure choice a customer's own roof answer stands for. A concrete roof carries
 * any quoted structure but a tin shed's, so the quoted one stays; otherwise the roof's own
 * structure when it is on offer, else nothing and the engineer picks it.
 */
export function structureFromRoof(
  card: Sites,
  roof: 'rcc' | 'tin',
  quoted: StructureType,
): string | null {
  const key = roof === 'tin' ? 'tin_shed' : quoted === 'tin_shed' ? 'rcc_elevated' : quoted;
  const kind = onOffer(card, quoted).find((entry) => entry.key === key);
  return kind ? wordsOf(kind) : null;
}
