import { LEAD_STAGES, type LeadStage } from '@oneohm/domain';
import { dayText } from '@oneohm/shared';
import { STAGE_LABEL } from './lead-labels';

/** The line a booked survey leaves; the visit code reads it back, so its stored text stays. */
const SURVEY_LINE = /^Moved to Survey scheduled \(visit booked\)\.(?: Was: (\w+)\.)?/;
const BACK_LINE = /^Back to (\w+):/;
/** A stored day standing on its own ("2026-12-26"), not a piece of a link or a file name. */
const STORED_DAY = /(?<![\w/-])\d{4}-\d{2}-\d{2}(?![\w/-])/g;

const stageName = (key: string | undefined): string | null =>
  LEAD_STAGES.includes(key as LeadStage) ? STAGE_LABEL[key as LeadStage] : null;

const isDay = (text: string) => {
  const at = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(text);
};

/**
 * A lead's history line as people read it: "26 Dec 2026" for a stored day and the stage's name
 * for its key. Done when the line is read, so lines written before this read well too.
 */
export function leadNoteWords(note: string): string {
  return note
    .replace(SURVEY_LINE, (_line, was: string | undefined) => {
      const from = stageName(was);
      return `Moved ${from ? `from ${from} ` : ''}to ${STAGE_LABEL.survey_scheduled} (visit booked).`;
    })
    .replace(BACK_LINE, (line, key: string) => {
      const stage = stageName(key);
      return stage ? `Back to ${stage}:` : line;
    })
    .replace(STORED_DAY, (day) => (isDay(day) ? dayText(day) : day));
}
