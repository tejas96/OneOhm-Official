import type { LeadDetail } from '@oneohm/api-contracts';
import { Button, Card, describeError, fieldErrorsOf, unwrap } from '@oneohm/mobile-ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, keys } from '@/api/api';
import { SectionTitle } from '@/components/screen-header';
import { useToast } from '@/components/toast';
import { LEAD_INTEREST } from '@/copy/lead-interest';
import { useCan } from '@/session/session-provider';
import {
  bankNameMissing,
  interestBody,
  interestOf,
  LeadInterestFields,
} from './lead-interest-fields';

/** Temperature and loan interest on the lead screen, saved with one button. */
export function LeadInterestCard({ lead }: { readonly lead: LeadDetail }) {
  const canEdit = useCan('leads.manage');
  const client = useQueryClient();
  const toast = useToast();
  const [value, setValue] = useState(() => interestOf(lead));
  const [check, setCheck] = useState<string | undefined>(undefined);
  const save = useMutation({
    mutationFn: () =>
      unwrap(api.crm.updateLead({ params: { id: lead.id }, body: interestBody(value) })),
    onSuccess: async (saved) => {
      client.setQueryData(['lead', lead.id], saved);
      await client.invalidateQueries({ queryKey: keys.leads });
      setValue(interestOf(saved));
      toast(LEAD_INTEREST.saved);
    },
    onError: (error) => toast(describeError(error), { tone: 'error' }),
  });
  if (!canEdit) return null;
  const changed =
    JSON.stringify(interestBody(value)) !== JSON.stringify(interestBody(interestOf(lead)));
  const submit = () => {
    if (bankNameMissing(value)) {
      setCheck(LEAD_INTEREST.bankNameInvalid);
      return;
    }
    setCheck(undefined);
    save.mutate();
  };
  return (
    <>
      <SectionTitle title={LEAD_INTEREST.title} />
      <Card style={{ gap: 16 }}>
        <LeadInterestFields
          value={value}
          onChange={setValue}
          error={check ?? fieldErrorsOf(save.error).loanBank}
        />
        {changed ? (
          <Button
            label={LEAD_INTEREST.save}
            variant="secondary"
            pending={save.isPending}
            onPress={submit}
          />
        ) : null}
      </Card>
    </>
  );
}
