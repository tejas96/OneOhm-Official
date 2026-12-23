import type { QuotationInput } from '@oneohm/api-contracts';
import {
  CABLE_RUNS_FACT,
  type CostingCard,
  isBuiltInStructureType,
  parseCableRuns,
  structureFromChoice,
} from '@oneohm/domain';

/** Structures as surveys wrote them before they were picked from the rate card. */
const STRUCTURES: readonly [RegExp, QuotationInput['structureType']][] = [
  [/ground/i, 'ground_mount'],
  [/tin|shed|sheet/i, 'tin_shed'],
  [/alumin|rail/i, 'aluminium_rail'],
  [/custom/i, 'custom'],
  [/rcc|elevat|concrete|roof/i, 'rcc_elevated'],
];

const number = (value: string | undefined): number | null => {
  const parsed = value === undefined ? Number.NaN : Number.parseFloat(value.replace(/[^\d.]/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

/** Floors as recorded; 0 is a real answer (ground floor only), not a missing one. */
const floorsOf = (value: string | undefined): number | null =>
  value?.trim() === '0' ? 0 : number(value);

/**
 * The surveyed structure: a kind on the rate card by its name. Older free words are read
 * only for a quote with a built-in kind; they cannot name a kind the owner added.
 */
function structureOf(
  text: string,
  quoted: QuotationInput['structureType'],
  card: CostingCard | null,
): QuotationInput['structureType'] {
  const picked = card ? structureFromChoice(card, text, quoted) : null;
  if (picked) return picked;
  if (!isBuiltInStructureType(quoted)) return quoted;
  return STRUCTURES.find(([pattern]) => pattern.test(text))?.[1] ?? quoted;
}

/**
 * The accepted quotation's inputs with what the survey measured put in: floors,
 * structure, cable lengths and the cable runs floor by floor (PRD 3.4), which replace the
 * quote's runs of the same kind. Facts that are missing or unreadable keep the quote's value.
 */
export function surveyedInput(
  accepted: QuotationInput,
  facts: ReadonlyMap<string, string>,
  card: CostingCard | null,
): QuotationInput {
  return {
    ...accepted,
    floors: floorsOf(facts.get('site_floors')) ?? accepted.floors,
    structureType: structureOf(facts.get('structure_type') ?? '', accepted.structureType, card),
    dcCableMeters: number(facts.get('dc_cable_meters')) ?? accepted.dcCableMeters ?? null,
    acCableMeters: number(facts.get('ac_cable_meters')) ?? accepted.acCableMeters ?? null,
    costing: surveyedCosting(accepted.costing ?? null, facts.get(CABLE_RUNS_FACT)),
  };
}

function surveyedCosting(
  costing: QuotationInput['costing'],
  runsText: string | undefined,
): QuotationInput['costing'] {
  const measured = parseCableRuns(runsText ?? '').runs;
  if (measured.length === 0) return costing ?? null;
  const kinds = new Set(measured.map((run) => run.kind));
  const kept = (costing?.runs ?? []).filter((run) => !kinds.has(run.kind));
  return { ...(costing ?? {}), runs: [...kept, ...measured] };
}
