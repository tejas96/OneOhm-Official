import { z } from 'zod';
import { idSchema } from '../common/primitives';

/** How keen the lead is; empty until sales judges it. Hot leads come first among equals. */
export const LEAD_TEMPERATURES = ['hot', 'warm', 'cold'] as const;
export const leadTemperatureSchema = z.enum(LEAD_TEMPERATURES);
export type LeadTemperature = z.infer<typeof leadTemperatureSchema>;

/** The bank for the loan: one from Settings → Lending partners, or a typed name when not listed. */
export const loanBankInputSchema = z.union([
  z.object({ partnerId: idSchema }),
  z.object({ name: z.string().trim().min(2, 'Enter the bank name.').max(120) }),
]);
export type LoanBankInput = z.infer<typeof loanBankInputSchema>;

/** The bank as read back: `partnerId` is null for a typed name. */
export const loanBankSchema = z.object({ partnerId: idSchema.nullable(), name: z.string() });
export type LoanBank = z.infer<typeof loanBankSchema>;

/**
 * Temperature and loan interest, shared by the create and update bodies. `wantsLoan` false
 * clears the bank; a bank sent alone turns `wantsLoan` on.
 */
export const leadInterestInputSchema = z.object({
  temperature: leadTemperatureSchema.nullable().optional(),
  wantsLoan: z.boolean().optional(),
  loanBank: loanBankInputSchema.nullable().optional(),
});
export type LeadInterestInput = z.infer<typeof leadInterestInputSchema>;

/** The loan a won lead asked for, so Create project starts with it. */
export const leadLoanSchema = z.object({
  partnerId: idSchema.nullable(),
  name: z.string().nullable(),
});
export type LeadLoan = z.infer<typeof leadLoanSchema>;
