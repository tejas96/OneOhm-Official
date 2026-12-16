'use client';

import { Select } from '@oneohm/design-system/web';
import { UNIT_LABELS, UNITS, type Unit } from '@oneohm/domain';

/** The unit a quantity is counted in, picked from the fixed list (never typed). */
export function UnitSelect({
  value,
  onValueChange,
  label,
  disabled,
  units = UNITS,
}: {
  readonly value: Unit;
  readonly onValueChange: (unit: Unit) => void;
  readonly label: string;
  readonly disabled?: boolean;
  /** Only the units that fit what is counted; every unit when left out. */
  readonly units?: readonly Unit[];
}) {
  return (
    <Select
      value={value}
      onValueChange={(next) => onValueChange(next as Unit)}
      options={units.map((unit) => ({ value: unit, label: UNIT_LABELS[unit] }))}
      label={label}
      {...(disabled ? { disabled } : {})}
    />
  );
}
