import type { CableRunInputValues } from '@oneohm/api-contracts';
import { CABLE_ROUTES, measuredRuns, runsToEdit } from '@oneohm/domain';
import { ChoiceChips } from '@oneohm/mobile-ui';
import { QUOTE_COSTING } from '@/copy/quote-costing';
import { DetailBlock, type DetailPartProps } from './detail-block';
import { ListEditor, Pair, RatePicker } from './list-editor';
import { RunNumber } from './run-number';

/**
 * Cable runs floor by floor and route by route (PRD 3.4, 3.9 A). Starts from the runs the
 * engine assumed; changing a run makes its kind (DC, AC or earthing) measured.
 */
export function DetailRuns({ detail, used, rates, set }: DetailPartProps) {
  const copy = QUOTE_COSTING.runs;
  const { runs, assumed } = runsToEdit(detail.runs ?? [], used.runs);
  const cableM = used.runs.reduce((sum, run) => sum + run.cableM, 0);
  return (
    <DetailBlock
      title={copy.title}
      hint={copy.hint(Math.round(cableM * 10) / 10)}
      changed={detail.runs !== undefined}
      onReset={() => set({ runs: undefined })}
    >
      <ListEditor<CableRunInputValues>
        title={copy.route}
        items={runs}
        onChange={(next) => set({ runs: measuredRuns(next, assumed) })}
        blank={() => ({ kind: 'dc', floor: null, acrossM: 0, upM: 0, runs: 2 })}
        max={30}
        addLabel={copy.add}
        emptyLabel={copy.none}
      >
        {(run, update) => (
          <>
            <ChoiceChips
              kind="segmented"
              label={copy.route}
              choices={CABLE_ROUTES.map((value) => ({ value, label: copy.routes[value] }))}
              value={run.kind}
              onChange={(kind) => update({ ...run, kind })}
            />
            <RatePicker
              rates={rates}
              kinds={['cable']}
              value={run.cable ?? ''}
              onChange={(cable) => update({ ...run, cable })}
              label={copy.cable}
            />
            <RatePicker
              rates={rates}
              kinds={['routing']}
              value={run.routing ?? ''}
              onChange={(routing) => update({ ...run, routing: routing || null })}
              label={copy.routing}
              none={copy.noRouting}
            />
            <Pair>
              <RunNumber
                field="acrossM"
                value={run.acrossM}
                onChange={(acrossM) => update({ ...run, acrossM })}
              />
              <RunNumber field="upM" value={run.upM} onChange={(upM) => update({ ...run, upM })} />
            </Pair>
            <Pair>
              <RunNumber
                field="floor"
                value={run.floor}
                onChange={(floor) => update({ ...run, floor })}
              />
              <RunNumber
                field="runs"
                value={run.runs}
                onChange={(count) => update({ ...run, runs: count })}
              />
            </Pair>
          </>
        )}
      </ListEditor>
    </DetailBlock>
  );
}
