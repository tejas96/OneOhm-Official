import { LEDGER_ACCOUNT_TYPES } from '@oneohm/domain';
import { z } from 'zod';
import { calendarDateSchema, idSchema, paiseSchema } from '../common/primitives';
import { userRefSchema } from './crm.schema';

export const journalEntrySchema = z.object({
  id: idSchema,
  number: z.number().int(),
  entryDate: calendarDateSchema,
  memo: z.string(),
  sourceType: z.string(),
  projectCode: z.string().nullable(),
  reversedByNumber: z.number().int().nullable(),
  reversesNumber: z.number().int().nullable(),
  postedBy: userRefSchema.nullable(),
  lines: z.array(
    z.object({
      accountCode: z.string(),
      accountName: z.string(),
      debitPaise: paiseSchema,
      creditPaise: paiseSchema,
    }),
  ),
});
export type JournalEntry = z.infer<typeof journalEntrySchema>;

export const trialBalanceSchema = z.object({
  accounts: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      type: z.enum(LEDGER_ACCOUNT_TYPES),
      debitPaise: paiseSchema,
      creditPaise: paiseSchema,
      /** In the account's normal direction (debit for assets and expenses). */
      balancePaise: paiseSchema,
    }),
  ),
  totalDebitPaise: paiseSchema,
  totalCreditPaise: paiseSchema,
  balanced: z.boolean(),
  entries: z.number().int(),
});
export type TrialBalance = z.infer<typeof trialBalanceSchema>;
