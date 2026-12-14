import { CAPABILITIES } from '@oneohm/domain';
import { describe, expect, it } from 'vitest';
import messages from '../../../../messages/en-IN/settings.json';

describe('capability labels', () => {
  it('has a label for every capability, so the roles grid never shows a raw key', () => {
    const labels = messages.settings.capabilities as Record<string, Record<string, string>>;
    const missing = CAPABILITIES.filter((capability) => {
      const [area, action] = capability.split('.') as [string, string];
      return !labels[area]?.[action];
    });
    expect(missing).toEqual([]);
  });
});
