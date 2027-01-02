import type { SystemWarning } from '@oneohm/domain';
import { Button, Sheet } from '@oneohm/mobile-ui';
import { COMMON } from '@/copy/common';
import { QUOTE_SYSTEM } from '@/copy/quote-system';
import { SystemWarningList } from './system-warning-list';

/** Everything to check, once more before saving: go back and correct it, or go on. */
export function WarningsSheet({
  warnings,
  open,
  onBack,
  onContinue,
}: {
  readonly warnings: readonly SystemWarning[];
  readonly open: boolean;
  readonly onBack: () => void;
  readonly onContinue: () => void;
}) {
  const copy = QUOTE_SYSTEM.warnings;
  return (
    <Sheet
      open={open}
      onClose={onBack}
      title={copy.title(warnings.length)}
      description={copy.description}
      closeLabel={COMMON.close}
      footer={
        <>
          <Button label={copy.continue} fullWidth onPress={onContinue} />
          <Button label={copy.back} variant="secondary" fullWidth onPress={onBack} />
        </>
      }
    >
      <SystemWarningList warnings={warnings} />
    </Sheet>
  );
}
