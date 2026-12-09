'use client';

import { LEAD_TEMPERATURES, type LeadTemperature } from '@oneohm/api-contracts';
import { Button, cn, Select } from '@oneohm/design-system/web';
import { Landmark } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

const ANY = 'any';

export interface InterestFilter {
  readonly temperature: LeadTemperature | undefined;
  readonly wantsLoan: boolean;
}

/** The list query part for the temperature and loan filters. */
export function interestQuery(filter: InterestFilter) {
  return {
    ...(filter.temperature ? { temperature: filter.temperature } : {}),
    ...(filter.wantsLoan ? { wantsLoan: 'true' as const } : {}),
  };
}

/** Temperature and "Wants a loan" live in `?temperature=` and `?loan=1`, so links keep them. */
export function useInterestFilter(): readonly [InterestFilter, (next: InterestFilter) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const asked = params.get('temperature');
  const filter: InterestFilter = {
    temperature: LEAD_TEMPERATURES.find((value) => value === asked),
    wantsLoan: params.get('loan') === '1',
  };
  const set = (next: InterestFilter) => {
    const search = new URLSearchParams(params);
    if (next.temperature) search.set('temperature', next.temperature);
    else search.delete('temperature');
    if (next.wantsLoan) search.set('loan', '1');
    else search.delete('loan');
    const suffix = search.toString();
    router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false });
  };
  return [filter, set];
}

/** A temperature picker and a "Wants a loan" toggle, beside the search box. */
export function LeadInterestFilter({
  value,
  onChange,
}: {
  readonly value: InterestFilter;
  readonly onChange: (next: InterestFilter) => void;
}) {
  const t = useTranslations('leads.interest');
  return (
    <div className="flex items-center gap-2">
      <Select
        label={t('filterTemperature')}
        value={value.temperature ?? ANY}
        onValueChange={(next) =>
          onChange({ ...value, temperature: next === ANY ? undefined : next })
        }
        options={[
          { value: ANY, label: t('filterAnyTemperature') },
          ...LEAD_TEMPERATURES.map((option) => ({
            value: option,
            label: t(`temperatures.${option}`),
          })),
        ]}
        className="w-44"
      />
      <Button
        variant="secondary"
        aria-pressed={value.wantsLoan}
        leadingIcon={<Landmark />}
        onClick={() => onChange({ ...value, wantsLoan: !value.wantsLoan })}
        className={cn(
          'shrink-0',
          value.wantsLoan && 'border-accent bg-accent-soft text-on-accent-soft',
        )}
      >
        {t('filterLoan')}
      </Button>
    </div>
  );
}
