import type { StructureKindView } from '@oneohm/api-contracts';
import { BUILT_IN_STRUCTURE_TYPES, isBuiltInStructureType } from '@oneohm/domain';
import { unwrap } from '@oneohm/mobile-ui';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/api';
import { QUOTE } from '@/copy/quote';

/** The rate card's structure kinds, archived ones included; they change rarely. */
export function useStructureKinds() {
  return useQuery({
    queryKey: ['structure-kinds'] as const,
    queryFn: () => unwrap(api.catalog.listStructureKinds()),
    staleTime: 30 * 60_000,
  });
}

const nameOf = (key: string, kinds: readonly StructureKindView[] | undefined) =>
  kinds?.find((kind) => kind.key === key)?.name ??
  (isBuiltInStructureType(key) ? QUOTE.structures[key] : key);

/**
 * The kinds to offer: those in use, plus `current` when it is archived so the quote
 * still reads it. Until the list loads, the built-in kinds.
 */
export function structureChoices(
  kinds: readonly StructureKindView[] | undefined,
  current: string,
): { value: string; label: string }[] {
  const list = kinds ?? BUILT_IN_STRUCTURE_TYPES.map((key) => ({ key, archived: false }));
  const choices = list
    .filter((kind) => !kind.archived || kind.key === current)
    .map((kind) => ({
      value: kind.key,
      label: kind.archived
        ? QUOTE.structureArchived(nameOf(kind.key, kinds))
        : nameOf(kind.key, kinds),
    }));
  if (!choices.some((choice) => choice.value === current))
    choices.push({ value: current, label: nameOf(current, kinds) });
  return choices;
}
