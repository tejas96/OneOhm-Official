import type { FactFieldInfo, ProjectTask } from '@oneohm/api-contracts';
import { wattageOutsideRange } from '@oneohm/domain';
import { Card, ChoiceChips, Field, Input, Text, useTheme } from '@oneohm/mobile-ui';
import { StyleSheet, View } from 'react-native';
import { COMMON } from '@/copy/common';
import { TASK } from '@/copy/tasks';
import { DictationInput } from '@/features/dictation/dictation-input';
import { TaskDiscomField } from '@/features/discom/task-discom-field';
import { CableRunsField } from './cable-runs-field';

const KEYBOARD = { number: 'decimal-pad', date: 'numbers-and-punctuation' } as const;

interface FieldsProps {
  readonly fields: readonly FactFieldInfo[];
  readonly facts: Readonly<Record<string, string>>;
  readonly errors: Readonly<Record<string, string>>;
  readonly onFact: (key: string, value: string) => void;
}

/** The server names a fact as `facts.<key>`; checks made here use the bare key. */
const factError = (errors: Readonly<Record<string, string>>, key: string) =>
  errors[key] ?? errors[`facts.${key}`];

/** A value outside the field's range (the quoted panel's wattage) warns; it never blocks. */
const outsideRange = (field: FactFieldInfo, value: string | undefined) =>
  field.range
    ? wattageOutsideRange(value, { minWattageWp: field.range.min, maxWattageWp: field.range.max })
    : false;

function FactFields({ fields, facts, errors, onFact }: FieldsProps) {
  const theme = useTheme();
  return fields.map((field) => (
    <Field
      key={field.key}
      label={field.label}
      hint={field.input === 'date' ? (field.hint ?? TASK.dateHint) : field.hint}
      error={factError(errors, field.key)}
    >
      {field.input === 'choice' && field.options ? (
        <ChoiceChips
          kind="wrap"
          label={field.label}
          choices={field.options.map((option) => ({ value: option, label: option }))}
          value={field.options.find((option) => option === facts[field.key]) ?? null}
          onChange={(value) => onFact(field.key, value)}
        />
      ) : (
        <Input
          value={facts[field.key] ?? ''}
          onChangeText={(value) => onFact(field.key, value)}
          maxLength={2000}
          invalid={Boolean(factError(errors, field.key))}
          multiline={field.input === 'long'}
          keyboardType={
            field.input === 'number' || field.input === 'date' ? KEYBOARD[field.input] : 'default'
          }
          accessibilityLabel={field.label}
        />
      )}
      {field.range && outsideRange(field, facts[field.key]) ? (
        <Text variant="bodySm" color={theme.status.atRisk.fg} accessibilityRole="alert">
          {TASK.outsideRange(field.range.text)}
        </Text>
      ) : null}
    </Field>
  ));
}

/**
 * The facts this task records, its measurements, then the note. Labels, input kinds
 * and hints come with the task from the API; the form starts with what the project
 * already knows.
 */
export function FactsForm({
  task,
  facts,
  note,
  errors,
  onFact,
  onNote,
}: {
  readonly task: ProjectTask;
  readonly facts: Readonly<Record<string, string>>;
  readonly note: string;
  readonly errors: Readonly<Record<string, string>>;
  readonly onFact: (key: string, value: string) => void;
  readonly onNote: (value: string) => void;
}) {
  const measured = new Set(task.measurements);
  const captures = task.captureFields.filter((field) => !measured.has(field.key));
  const measurements = task.captureFields.filter((field) => measured.has(field.key));
  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <Text variant="titleMd">{TASK.captureTitle}</Text>
        <Text variant="bodySm" tone="secondary">
          {task.captureFields.length === 0
            ? TASK.noCaptures
            : task.evidence.some((kind) => kind === 'photo' || kind === 'measurement')
              ? TASK.captureBody
              : TASK.captureBodyOffice}
        </Text>
      </View>
      <FactFields fields={captures} facts={facts} errors={errors} onFact={onFact} />
      <TaskDiscomField task={task} />
      {measurements.length > 0 ? (
        <View style={styles.heading}>
          <Text variant="label" tone="secondary">
            {TASK.measurementsTitle}
          </Text>
          <Text variant="bodySm" tone="secondary">
            {TASK.measurementsBody}
          </Text>
        </View>
      ) : null}
      <FactFields fields={measurements} facts={facts} errors={errors} onFact={onFact} />
      <CableRunsField task={task} facts={facts} onFact={onFact} />
      <Field label={TASK.note} optional={COMMON.optional} error={errors.note}>
        <DictationInput
          value={note}
          onChangeText={onNote}
          placeholder={TASK.notePlaceholder}
          multiline
          maxLength={2000}
          invalid={Boolean(errors.note)}
          accessibilityLabel={TASK.note}
        />
      </Field>
    </Card>
  );
}

/** A finished task's details, to read: nothing on it changes any more. */
export function RecordedFacts({
  task,
  facts,
}: {
  readonly task: ProjectTask;
  readonly facts: Readonly<Record<string, string>>;
}) {
  const recorded = task.captureFields.filter((field) => (facts[field.key] ?? '').trim() !== '');
  if (recorded.length === 0) return null;
  return (
    <Card style={styles.card}>
      <Text variant="titleMd">{TASK.recordedTitle}</Text>
      {recorded.map((field) => (
        <View key={field.key} style={styles.recorded}>
          <Text variant="label" tone="tertiary">
            {field.label}
          </Text>
          <Text variant="body">{facts[field.key]}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  heading: { gap: 4 },
  recorded: { gap: 2 },
});
