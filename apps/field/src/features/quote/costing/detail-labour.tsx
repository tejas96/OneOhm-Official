import type { CostingDetailInput } from '@oneohm/api-contracts';
import { ACCESS_LEVELS } from '@oneohm/domain';
import { ChoiceChips, Field, formatInr } from '@oneohm/mobile-ui';
import { QUOTE_COSTING } from '@/copy/quote-costing';
import { DetailBlock, type DetailPartProps } from './detail-block';
import { firstRate, ListEditor, Pair, RatePicker } from './list-editor';
import { NumberBox } from './number-box';

type Member = NonNullable<CostingDetailInput['crew']>[number];
type Equipment = NonNullable<CostingDetailInput['equipment']>[number];

const DEFAULTS = {
  crew: undefined,
  days: undefined,
  visits: undefined,
  access: undefined,
  equipment: undefined,
} as const;

/** Labour, equipment and travel (PRD 3.9 B): crew, days, visits, site access and hire. */
export function DetailLabour({ detail, used, rates, set }: DetailPartProps) {
  const copy = QUOTE_COSTING.labour;
  const changed = (Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]).some(
    (key) => detail[key] !== undefined,
  );
  return (
    <DetailBlock
      title={copy.title}
      hint={copy.hint(formatInr(used.tripPaise))}
      changed={changed}
      onReset={() => set(DEFAULTS)}
    >
      <ListEditor<Member>
        title={copy.skill}
        items={detail.crew ?? used.crew}
        onChange={(crew) => set({ crew })}
        blank={() => ({ rate: firstRate(rates, 'labour'), workers: 1 })}
        max={10}
        addLabel={copy.addCrew}
        emptyLabel={copy.noCrew}
      >
        {(member, update) => (
          <>
            <RatePicker
              rates={rates}
              kinds={['labour']}
              value={member.rate}
              onChange={(rate) => update({ ...member, rate })}
              label={copy.skill}
            />
            <NumberBox
              label={copy.workers}
              value={member.workers}
              onChange={(count) =>
                update({ ...member, workers: Math.max(1, Math.round(count ?? 1)) })
              }
            />
          </>
        )}
      </ListEditor>
      <Pair>
        <NumberBox
          label={copy.days}
          value={detail.days ?? used.days}
          onChange={(days) => set({ days: days && days > 0 ? days : undefined })}
        />
        <NumberBox
          label={copy.visits}
          value={detail.visits ?? used.visits}
          onChange={(visits) => set({ visits: Math.round(visits ?? 0) })}
        />
      </Pair>
      <Field label={copy.access}>
        <ChoiceChips
          kind="segmented"
          label={copy.access}
          choices={ACCESS_LEVELS.map((value) => ({ value, label: copy.levels[value] }))}
          value={detail.access ?? used.access}
          onChange={(access) => set({ access })}
        />
      </Field>
      <ListEditor<Equipment>
        title={copy.equipment}
        items={detail.equipment ?? used.equipment}
        onChange={(equipment) => set({ equipment })}
        blank={() => ({ rate: firstRate(rates, 'equipment'), qty: 1 })}
        max={10}
        addLabel={copy.addEquipment}
        emptyLabel={copy.noEquipment}
      >
        {(item, update) => (
          <>
            <RatePicker
              rates={rates}
              kinds={['equipment']}
              value={item.rate}
              onChange={(rate) => update({ ...item, rate })}
              label={copy.equipment}
            />
            <NumberBox
              label={copy.quantity}
              value={item.qty}
              onChange={(qty) => update({ ...item, qty: qty ?? 0 })}
            />
          </>
        )}
      </ListEditor>
    </DetailBlock>
  );
}
