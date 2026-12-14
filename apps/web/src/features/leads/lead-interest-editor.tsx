'use client';

import type { LeadDetail } from '@oneohm/api-contracts';
import { Button, Switch } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { describeError } from '@/lib/api/api-error';
import {
  type BankChoice,
  BankPicker,
  bankInput,
  OTHER_BANK,
  TemperaturePicker,
} from './lead-interest-fields';
import { LeadInterestTags } from './lead-interest-tags';
import { useUpdateLead } from './use-lead-mutations';

/** The bank on file as the picker shows it: a listed bank by id, a typed one as "Other". */
function bankChoiceOf(lead: LeadDetail): BankChoice {
  if (!lead.loanBank) return { partnerId: undefined, name: '' };
  return lead.loanBank.partnerId
    ? { partnerId: lead.loanBank.partnerId, name: '' }
    : { partnerId: OTHER_BANK, name: lead.loanBank.name };
}

/**
 * Temperature and loan interest on the lead page. Each change saves at once; a typed bank
 * name saves with its button. People who cannot edit leads see the tags only.
 */
export function LeadInterestEditor({
  lead,
  canManage,
}: {
  readonly lead: LeadDetail;
  readonly canManage: boolean;
}) {
  const t = useTranslations('leads.interest');
  const update = useUpdateLead(lead.id);
  const [bank, setBank] = useState<BankChoice>(() => bankChoiceOf(lead));
  if (!canManage) return <LeadInterestTags lead={lead} withBank />;

  const save = (body: Parameters<typeof update.mutate>[0]) => update.mutate(body);
  const pickBank = (next: BankChoice) => {
    setBank(next);
    if (next.partnerId && next.partnerId !== OTHER_BANK && next.partnerId !== bank.partnerId)
      save({ loanBank: { partnerId: next.partnerId } });
  };
  const typedName = bank.partnerId === OTHER_BANK ? bank.name.trim() : '';
  const typed = typedName ? bankInput(bank) : null;
  const typedChanged =
    typed !== null && (lead.loanBank?.partnerId != null || typedName !== lead.loanBank?.name);

  return (
    <div className="flex flex-col gap-3 border-t border-hairline pt-4">
      <span className="type-label text-ink-muted">{t('temperature')}</span>
      <TemperaturePicker
        value={lead.temperature}
        onChange={(temperature) => save({ temperature })}
        disabled={update.isPending}
      />
      <Switch
        checked={lead.wantsLoan}
        onCheckedChange={(wantsLoan) => {
          if (!wantsLoan) setBank(bankChoiceOf({ ...lead, loanBank: null }));
          save({ wantsLoan });
        }}
        label={t('wantsLoan')}
        description={t('wantsLoanHint')}
        disabled={update.isPending}
      />
      {lead.wantsLoan && (
        <div className="flex flex-col gap-2">
          <BankPicker bank={bank} onBank={pickBank} disabled={update.isPending} />
          {typedChanged && typed && (
            <Button
              variant="secondary"
              size="sm"
              className="self-start"
              pending={update.isPending}
              onClick={() => save({ loanBank: typed })}
            >
              {t('bankNameSave')}
            </Button>
          )}
        </div>
      )}
      {update.isError && (
        <p role="alert" className="type-body-sm text-overdue">
          {t('saveFailed')}: {describeError(update.error)}
        </p>
      )}
    </div>
  );
}
