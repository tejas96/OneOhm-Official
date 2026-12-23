'use client';

import type { Person, Role } from '@oneohm/api-contracts';
import { Button, Dialog, useToast } from '@oneohm/design-system/web';
import { todayIn } from '@oneohm/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { type FormEvent, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { api, expectStatus } from '@/lib/api/api-client';
import { describeError } from '@/lib/api/api-error';
import { useApiForm } from '@/lib/forms/use-api-form';
import { useFoundChecks } from '@/lib/forms/use-found-checks';
import { type PastMember, pastMemberOf } from './past-member';
import { type PastMemberChoice, PastMemberPrompt } from './past-member-prompt';
import { bodyFrom, EMPTY_PERSON, type PersonDraft } from './person-draft';
import { PersonFields } from './person-fields';
import { NewPersonPhoto, uploadPersonPhoto } from './profile/person-photo';
import {
  EMPTY_PROFILE,
  problemMessages,
  profileBodyFrom,
  profileDraftProblems,
  ticksReseller,
  withFirmCodeField,
} from './profile/profile-draft';
import { ProfileSections } from './profile/profile-sections';
import { useRejoin } from './use-departure';
import { PEOPLE_KEY, ROLES_KEY } from './use-team';

/** The boxes a new person still needs: name, mobile number and at least one role. */
function missingBoxes(
  draft: PersonDraft,
  tForm: (key: 'phoneRequired' | 'nameRequired' | 'rolesRequired') => string,
): Record<string, string> {
  const missing: Record<string, string> = {};
  if (draft.fullName.trim().length < 2) missing.fullName = tForm('nameRequired');
  if (draft.phone.trim() === '') missing.phone = tForm('phoneRequired');
  if (draft.roleIds.length === 0) missing.roleIds = tForm('rolesRequired');
  return missing;
}

/** Adds someone by mobile number; they get a WhatsApp invite and set their own password. */
export function AddPersonDialog({
  open,
  onOpenChange,
  roles,
  invitesOn,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly roles: readonly Role[];
  /** WhatsApp invites are on (STAFF_INVITES); off, the admin copies the invite text. */
  readonly invitesOn: boolean;
}) {
  const t = useTranslations('team.addDialog');
  const tForm = useTranslations('team.form');
  const tProfile = useTranslations('team.profile');
  const formId = useId();
  const toast = useToast();
  const queryClient = useQueryClient();
  const form = useApiForm();
  const [draft, setDraft] = useState(EMPTY_PERSON);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [photo, setPhoto] = useState<File | null>(null);
  const [problems, setProblems] = useFoundChecks();
  const [phoneMissing, setPhoneMissing] = useState(false);
  const [pastMember, setPastMember] = useState<PastMember | null>(null);
  const [choice, setChoice] = useState<PastMemberChoice | null>(null);
  const rejoin = useRejoin();

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setDraft(EMPTY_PERSON);
      setProfile(EMPTY_PROFILE);
      setPhoto(null);
      setProblems({});
      setPhoneMissing(false);
      setPastMember(null);
      form.reset();
    }
  };

  const change = (next: PersonDraft) => {
    if (next.phone !== draft.phone) {
      setPhoneMissing(false);
      setPastMember(null);
    }
    setDraft(next);
  };

  const reseller = ticksReseller(roles, draft.roleIds);
  const create = () =>
    withFirmCodeField(
      expectStatus(
        api.people.createPerson({
          body: {
            ...bodyFrom(draft),
            phone: draft.phone.trim(),
            profile: profileBodyFrom(profile, reseller),
          },
        }),
        201,
      ),
    );

  /** The photo goes once the person exists; if it fails they are still added, with initials. */
  const sendPhoto = async (personId: string) => {
    if (!photo) return;
    try {
      await uploadPersonPhoto(personId, photo);
    } catch (caught) {
      toast({ title: tProfile('photo.failed'), description: describeError(caught), tone: 'error' });
    }
  };

  const added = async (created: Person | null) => {
    if (!created) return;
    await sendPhoto(created.id);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: PEOPLE_KEY }),
      queryClient.invalidateQueries({ queryKey: ROLES_KEY }),
    ]);
    const title = created.invitesOn ? 'added' : 'addedNoInvite';
    toast({ title: t(title, { name: created.fullName }), tone: 'success' });
    close(false);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Check every missing box at once, so the person is not told about one at a time.
    setPhoneMissing(true);
    const found = profileDraftProblems(profile, {
      mainPhone: draft.phone,
      reseller,
      today: todayIn(),
    });
    setProblems(found);
    if (Object.keys(missingBoxes(draft, tForm)).length > 0 || Object.keys(found).length > 0) return;
    setPastMember(null);
    await form.run(async () => {
      try {
        return await create();
      } catch (caught) {
        const past = pastMemberOf(caught);
        if (!past) throw caught;
        setPastMember(past);
        return null;
      }
    }, added);
  };

  /**
   * Takes the number off the past member's record, then adds the new person with it. If
   * the add fails, the number stays free: the list is refreshed so it shows that, and the
   * error stays on screen for another try.
   */
  const giveNumber = async () => {
    if (!pastMember) return;
    const from = pastMember.userId;
    setChoice('giveNumber');
    await form.run(async () => {
      await expectStatus(api.people.releasePhone({ params: { id: from } }), 200);
      setPastMember(null);
      try {
        return await create();
      } finally {
        await queryClient.invalidateQueries({ queryKey: PEOPLE_KEY });
      }
    }, added);
    setChoice(null);
  };

  /** The number's owner is the one coming back: rejoin them instead of adding anyone new. */
  const addBack = async () => {
    if (!pastMember) return;
    const userId = pastMember.userId;
    setChoice('addBack');
    await form.run(
      () => rejoin(userId),
      () => close(false),
    );
    setChoice(null);
  };

  // `phoneMissing` is set by a Save click and cleared when the number changes.
  const fieldErrors = { ...problemMessages(problems, tProfile), ...form.fieldErrors };
  const errors = phoneMissing ? { ...fieldErrors, ...missingBoxes(draft, tForm) } : fieldErrors;

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('title')}
      description={t(invitesOn ? 'description' : 'descriptionNoInvite')}
      size="lg"
      autoFocusField
      footer={
        <Button
          type="submit"
          form={formId}
          variant="primary"
          pending={form.pending && !pastMember}
          disabled={pastMember !== null}
        >
          {t('submit')}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5">
        <PersonFields draft={draft} onChange={change} roles={roles} errors={errors} phoneRequired />
        {/* After the boxes: the dialog puts the cursor in the first text box, the name. */}
        <NewPersonPhoto name={draft.fullName} file={photo} onChange={setPhoto} />
        <ProfileSections
          draft={profile}
          onChange={setProfile}
          errors={errors}
          reseller={reseller}
          personId={null}
        />
        {pastMember && (
          <PastMemberPrompt
            member={pastMember}
            pending={form.pending ? choice : null}
            onAddBack={addBack}
            onGiveNumber={giveNumber}
          />
        )}
        <FormError message={form.error} />
      </form>
    </Dialog>
  );
}
