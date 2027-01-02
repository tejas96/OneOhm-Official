'use client';

import { Checkbox, GroupError, SegmentedControl } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { useRoles } from '@/features/team/use-team';
import type { GuideDraft } from './guide-draft';

type Audience = Pick<GuideDraft, 'audience' | 'roleKeys'>;

/** Everyone in the company, or only the roles that are ticked. */
export function AudiencePicker({
  value,
  onChange,
  error,
}: {
  readonly value: Audience;
  readonly onChange: (next: Audience) => void;
  readonly error: string | undefined;
}) {
  const t = useTranslations('knowledge.editor.audience');
  const roles = useRoles();
  const toggle = (key: string, on: boolean) =>
    onChange({
      ...value,
      roleKeys: on ? [...value.roleKeys, key] : value.roleKeys.filter((item) => item !== key),
    });
  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl
        label={t('label')}
        value={value.audience}
        onValueChange={(audience) => onChange({ ...value, audience })}
        options={(['everyone', 'roles'] as const).map((option) => ({
          value: option,
          label: t(option),
        }))}
      />
      {value.audience === 'roles' && (
        <div className="flex flex-col gap-1">
          {roles.isError && <p className="type-body-sm text-overdue">{t('rolesFailed')}</p>}
          {roles.data
            // A role that was archived stays on show only while this guide still has it.
            ?.filter((role) => !role.archived || value.roleKeys.includes(role.key))
            .map((role) => (
              <Checkbox
                key={role.id}
                checked={value.roleKeys.includes(role.key)}
                onCheckedChange={(on) => toggle(role.key, on)}
                label={role.name}
              />
            ))}
        </div>
      )}
      <GroupError message={error} value={value} />
      <p className="type-body-sm text-ink-faint">
        {value.audience === 'everyone' ? t('everyoneHint') : t('rolesHint')}
      </p>
    </div>
  );
}
