'use client';

import { BUILT_IN_STRUCTURE_TYPES, isBuiltInStructureType } from '@oneohm/domain';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { api, expectStatus } from '@/lib/api/api-client';

export const STRUCTURE_KINDS_KEY = ['structure-kinds'] as const;

/** The rate card's structure kinds, archived ones included (no prices). */
export function useStructureKinds() {
  return useQuery({
    queryKey: STRUCTURE_KINDS_KEY,
    queryFn: () => expectStatus(api.catalog.listStructureKinds(), 200),
    staleTime: 5 * 60_000,
  });
}

/** Names a structure kind: its own name on the card, else the built-in words, else its key. */
export function useStructureName(): (key: string) => string {
  const t = useTranslations('quotations.structure');
  const kinds = useStructureKinds().data;
  return (key) => {
    const name = kinds?.find((kind) => kind.key === key)?.name;
    if (name) return name;
    return isBuiltInStructureType(key) ? t(key) : key;
  };
}

/**
 * The kinds a picker offers: those in use, plus `current` when it is archived so a
 * quotation that has it still reads it.
 */
export function useStructureOptions(current?: string) {
  const t = useTranslations('quotations');
  const nameOf = useStructureName();
  const kinds = useStructureKinds().data;
  const list = kinds ?? BUILT_IN_STRUCTURE_TYPES.map((key) => ({ key, archived: false }));
  const options = list
    .filter((kind) => !kind.archived || kind.key === current)
    .map((kind) => ({
      value: kind.key,
      label: kind.archived ? t('structureArchived', { name: nameOf(kind.key) }) : nameOf(kind.key),
    }));
  if (current && !options.some((option) => option.value === current))
    options.push({ value: current, label: nameOf(current) });
  return options;
}
