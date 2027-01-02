import type { QuotationDetail, QuotationInput } from '@oneohm/api-contracts';
import type { SystemWarning } from '@oneohm/domain';
import { Button, describeError, Text, useTheme } from '@oneohm/mobile-ui';
import { Save, Send } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { QUOTE } from '@/copy/quote';
import { formatPhone } from '@/lib/phone';
import type { SaveQuote } from './use-save-quote';
import { WarningsSheet } from './warnings-sheet';

/** Whether the message of a sent quote really went out. */
function sentState({ delivery }: QuotationDetail) {
  if (!delivery) return 'none';
  return delivery.state === 'sent' && delivery.channel === 'sms' ? 'sentSms' : delivery.state;
}

/**
 * The quote's one next step, pinned to the bottom: save it (again, as a new revision,
 * after a change), then send it to the customer once nothing waits for approval.
 * Shown to people who create quotations, once the form has a price.
 */
export function QuoteFooter({
  input,
  quote,
  warnings,
}: {
  /** Null while the site is not on record: only a property's quote can be saved. */
  readonly input: QuotationInput | null;
  readonly quote: SaveQuote;
  /** What to check about the system: asked once more before it is saved. */
  readonly warnings: readonly SystemWarning[];
}) {
  const [checking, setChecking] = useState(false);
  // Set at the first tap: a second one can come before the screen shows the save running.
  const saving = useRef(false);
  const theme = useTheme();
  const failure = quote.save.error ?? quote.send.error;
  const error = failure ? (
    <Text variant="bodySm" color={theme.status.overdue.fg} accessibilityRole="alert">
      {describeError(failure)}
    </Text>
  ) : null;
  if (!input) {
    return (
      <Text variant="bodySm" tone="secondary">
        {QUOTE.save.needsSite}
      </Text>
    );
  }
  const quotation = quote.quotation;
  if (!quotation || quote.changed) {
    const save = () => {
      setChecking(false);
      if (saving.current || quote.save.isPending) return;
      saving.current = true;
      quote.save.mutate(input, {
        onSettled: () => {
          saving.current = false;
        },
      });
    };
    return (
      <>
        {error}
        <Button
          label={quotation ? QUOTE.save.saveChanges : QUOTE.save.save}
          size="lg"
          fullWidth
          icon={<Save size={18} color={theme.colors.onAccent} />}
          pending={quote.save.isPending}
          onPress={() => (warnings.length > 0 ? setChecking(true) : save())}
        />
        <WarningsSheet
          warnings={warnings}
          open={checking && warnings.length > 0}
          onBack={() => setChecking(false)}
          onContinue={save}
        />
      </>
    );
  }
  if (quotation.status !== 'draft' && quotation.status !== 'sent') return null;
  const waiting = quotation.discountPendingApproval;
  const note = waiting
    ? QUOTE.saved.waitingNote
    : quotation.status === 'sent'
      ? QUOTE.saved.sentNote[sentState(quotation)]
      : QUOTE.saved.sendNote(formatPhone(quotation.customerPhone));
  return (
    <>
      {error}
      <Button
        label={quotation.status === 'sent' ? QUOTE.saved.sendAgain : QUOTE.saved.send}
        size="lg"
        fullWidth
        variant={quotation.status === 'sent' ? 'secondary' : 'primary'}
        icon={
          <Send
            size={18}
            color={quotation.status === 'sent' ? theme.colors.textPrimary : theme.colors.onAccent}
          />
        }
        disabled={waiting}
        pending={quote.send.isPending}
        onPress={() => {
          if (!quote.send.isPending) quote.send.mutate(quotation.id);
        }}
      />
      <Text variant="label" tone="tertiary">
        {note}
      </Text>
    </>
  );
}
