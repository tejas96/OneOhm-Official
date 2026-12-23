'use client';

import type { Person, Role } from '@oneohm/api-contracts';
import { Button, Sheet, Switch, useToast } from '@oneohm/design-system/web';
import { signInOutOfReach } from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { useQueryClient } from '@tanstack/react-query';
import { UserRoundMinus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { useWorkforceSettings } from '@/features/settings/workforce/use-workforce-settings';
import { api, expectStatus } from '@/lib/api/api-client';
import { useFormatter } from '@/lib/format/use-formatter';
import { useApiForm } from '@/lib/forms/use-api-form';
import { useFoundChecks } from '@/lib/forms/use-found-checks';
import { useCan, useCurrentUser } from '@/providers/current-user';
import { PersonWorkFields } from './capacity/person-work-fields';
import { parseBase, type WorkDraft, workDraftFrom } from './capacity/work-draft';
import { personChanges } from './edit-person-changes';
import { MonthlyPayField } from './monthly-pay-field';
import { draftFrom, EMPTY_PERSON } from './person-draft';
import { PersonFields } from './person-fields';
import { PersonPhoto } from './profile/person-photo';
import {
  EMPTY_PROFILE,
  problemMessages,
  profileDraftFrom,
  profileDraftProblems,
  ticksReseller,
  withFirmCodeField,
} from './profile/profile-draft';
import { ProfileSections } from './profile/profile-sections';
import { RequireNewPassword } from './require-new-password';
import { SkillsPicker } from './skills/skills-picker';
import { PEOPLE_KEY, ROLES_KEY } from './use-team';

/** Details, roles, leave and sign-in for one person; Remove from team starts the handover. */
export function EditPersonSheet({
  person,
  roles,
  onClose,
  onRemove,
}: {
  readonly person: Person | null;
  readonly roles: readonly Role[];
  readonly onClose: () => void;
  /** Opens the removal sheet for this person (spec Flow 5). */
  readonly onRemove: (person: Person) => void;
}) {
  const t = useTranslations('team.editSheet');
  const tProfile = useTranslations('team.profile');
  const format = useFormatter();
  const formId = useId();
  const toast = useToast();
  const me = useCurrentUser();
  const mayEditPay = useCan('people.manage');
  const [pay, setPay] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const form = useApiForm();
  const [draft, setDraft] = useState(EMPTY_PERSON);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  /** The person as the sheet opened: only what was changed here is saved. */
  const [loaded, setLoaded] = useState<Person | null>(null);
  const [problems, setProblems] = useFoundChecks();
  const [onLeave, setOnLeave] = useState(false);
  const [skills, setSkills] = useState<string[]>([]);
  const [work, setWork] = useState<WorkDraft>({
    limit: '',
    tracking: 'follow',
    base: '',
    baseLabel: '',
  });
  const settings = useWorkforceSettings(person !== null);
  const companyLimit = settings.data?.policy.capacity.defaultOpenTaskLimit || null;
  const { reset } = form;

  // Only when another person opens: a refreshed list (after a photo change) keeps the edits.
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the person's id on purpose.
  useEffect(() => {
    if (!person) return;
    setDraft(draftFrom(person));
    setProfile(profileDraftFrom(person));
    setLoaded(person);
    setProblems({});
    setOnLeave(person.onLeave);
    setSkills(person.skills);
    setWork(workDraftFrom(person));
    setPay(person.monthlyPayPaise ?? null);
    reset();
  }, [person?.id, reset]);
  const reseller = ticksReseller(roles, draft.roleIds);
  const joinedOn = person?.profile?.joinedOn;
  // The server refuses it too: whoever sets the mobile number can sign in as that person.
  const heldRoles = roles.filter((role) => person?.roles.some((held) => held.id === role.id));
  const signInLocked = signInOutOfReach(new Set(me.capabilities), heldRoles).length > 0;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!person || !loaded || parseBase(work.base) === 'invalid') return;
    const found = profileDraftProblems(profile, {
      mainPhone: draft.phone,
      reseller,
      today: todayIn(),
    });
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    const body = personChanges(
      { draft, profile, onLeave, skills, work, pay: mayEditPay ? pay : undefined },
      loaded,
      reseller,
    );
    await form.run(
      () =>
        withFirmCodeField(
          expectStatus(api.people.updatePerson({ params: { id: person.id }, body }), 200),
        ),
      async (saved) => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: PEOPLE_KEY }),
          queryClient.invalidateQueries({ queryKey: ROLES_KEY }),
        ]);
        toast({ title: t('saved'), reference: saved.fullName, tone: 'success' });
        onClose();
      },
    );
  };

  const errors = { ...problemMessages(problems, tProfile), ...form.fieldErrors };

  return (
    <Sheet
      open={person !== null}
      onOpenChange={(open) => !open && onClose()}
      title={person?.fullName ?? t('title')}
      description={person?.roles.map((role) => role.name).join(' · ')}
      header={
        joinedOn ? (
          <p className="type-body-sm text-ink-muted">
            {tProfile('withUsSince', {
              date: format.dateTime(new Date(joinedOn), {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }),
            })}
          </p>
        ) : undefined
      }
      width="lg"
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} variant="primary" pending={form.pending}>
            {t('save')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={submit}
        noValidate
        className="flex flex-col gap-8 px-5 py-6 sm:px-6"
      >
        {person && (
          <PersonPhoto
            personId={person.id}
            name={person.fullName}
            photoUrl={person.photoUrl ?? null}
          />
        )}
        <section className="flex flex-col gap-4">
          <h3 className="type-overline text-ink-faint uppercase">{t('details')}</h3>
          <PersonFields
            draft={draft}
            onChange={setDraft}
            roles={roles}
            errors={errors}
            signInLocked={signInLocked}
          />
        </section>
        <ProfileSections
          draft={profile}
          onChange={setProfile}
          errors={errors}
          reseller={reseller}
          personId={person?.id ?? null}
          savedAlternatePhone={person?.profile?.alternatePhone ?? null}
        />
        <section className="flex flex-col gap-2 border-t border-hairline pt-6">
          <h3 className="type-overline text-ink-faint uppercase">{t('skills')}</h3>
          <p className="type-body-sm text-ink-faint">{t('skillsHint')}</p>
          <SkillsPicker value={skills} onChange={setSkills} error={form.fieldErrors.skills} />
        </section>
        <section className="flex flex-col gap-4 border-t border-hairline pt-6">
          <h3 className="type-overline text-ink-faint uppercase">{t('workTitle')}</h3>
          <PersonWorkFields
            draft={work}
            onChange={setWork}
            companyLimit={companyLimit}
            errors={form.fieldErrors}
            personId={person?.id ?? null}
          />
          {mayEditPay && (
            <MonthlyPayField
              value={pay}
              onChange={setPay}
              error={form.fieldErrors.monthlyPayPaise}
            />
          )}
        </section>
        <section className="flex flex-col gap-1 border-t border-hairline pt-6">
          <h3 className="mb-2 type-overline text-ink-faint uppercase">{t('access')}</h3>
          <Switch
            checked={onLeave}
            onCheckedChange={setOnLeave}
            label={t('onLeave')}
            description={t('onLeaveHint')}
          />
          {person && !signInLocked && (
            <div className="mt-3 flex flex-col">
              <RequireNewPassword person={person} />
            </div>
          )}
        </section>
        {/* Nobody removes themselves (spec Flow 5): another admin does it. */}
        {person && person.id !== me.id && (
          <section className="flex flex-col gap-3 border-t border-hairline pt-6">
            <div className="flex flex-col gap-1">
              <h3 className="type-overline text-ink-faint uppercase">{t('leaving')}</h3>
              <p className="type-body-sm text-ink-faint">{t('leavingHint')}</p>
            </div>
            <Button
              variant="danger"
              leadingIcon={<UserRoundMinus />}
              onClick={() => onRemove(person)}
              className="self-start"
            >
              {t('remove')}
            </Button>
          </section>
        )}
        <FormError message={form.error} />
      </form>
    </Sheet>
  );
}
