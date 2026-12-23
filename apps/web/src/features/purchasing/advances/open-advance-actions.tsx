'use client';

import type { VendorAdvance } from '@oneohm/api-contracts';
import { Button } from '@oneohm/design-system/web';
import { ArrowRightLeft, Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/providers/current-user';
import { AdvanceBackDialog } from './advance-back-dialog';
import { AdvanceMoveDialog } from './advance-move-dialog';

/** A paid advance with money left: a bill uses it, the vendor returns it, or it moves. */
export function OpenAdvanceActions({ advance }: { readonly advance: VendorAdvance }) {
  const t = useTranslations('purchasing.advances');
  const canRecord = useCan('finance.record_payments');
  const [dialog, setDialog] = useState<'back' | 'move' | null>(null);
  const open = advance.openPaise > 0;
  const close = () => setDialog(null);
  return (
    <>
      <span className="type-body-sm text-ink-faint">{t(open ? 'nextBill' : 'allUsed')}</span>
      {open && canRecord && (
        <>
          <Button
            size="sm"
            variant="quiet"
            leadingIcon={<Undo2 />}
            onClick={() => setDialog('back')}
          >
            {t('back.action')}
          </Button>
          <Button
            size="sm"
            variant="quiet"
            leadingIcon={<ArrowRightLeft />}
            onClick={() => setDialog('move')}
          >
            {t('move.action')}
          </Button>
          <AdvanceBackDialog advance={dialog === 'back' ? advance : null} onClose={close} />
          <AdvanceMoveDialog advance={dialog === 'move' ? advance : null} onClose={close} />
        </>
      )}
    </>
  );
}
