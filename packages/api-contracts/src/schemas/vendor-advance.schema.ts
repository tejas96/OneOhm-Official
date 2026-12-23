import { VENDOR_ADVANCE_STATUSES } from '@oneohm/domain';
import { z } from 'zod';
import {
  calendarDateSchema,
  idSchema,
  instantSchema,
  paiseSchema,
  photoUrlSchema,
  typedPaiseSchema,
} from '../common/primitives';
import { cashSourceSchema, moneyInMethodSchema, moneyOutMethodSchema } from './finance.schema';
import { purchaseOrderStatusSchema } from './procurement.schema';

const person = z.object({ id: idSchema, fullName: z.string(), photoUrl: photoUrlSchema });
const note = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value.length === 0 ? null : value))
    .nullable()
    .default(null);

export const vendorAdvanceStatusSchema = z.enum(VENDOR_ADVANCE_STATUSES);

/** Money paid to a vendor before the goods, against one purchase order. */
export const vendorAdvanceSchema = z.object({
  id: idSchema,
  number: z.string(),
  status: vendorAdvanceStatusSchema,
  vendor: z.object({ id: idSchema, name: z.string() }),
  purchaseOrder: z.object({
    id: idSchema,
    number: z.string(),
    status: purchaseOrderStatusSchema,
    totalPaise: paiseSchema,
  }),
  projectCode: z.string().nullable(),
  amountPaise: paiseSchema,
  /** Set against the vendor's approved bills so far. */
  adjustedPaise: paiseSchema,
  /** Money the vendor sent back. */
  refundedPaise: paiseSchema,
  /** Paid and not yet set against a bill. */
  openPaise: paiseSchema,
  note: z.string().nullable(),
  recordedBy: person.nullable(),
  approvedBy: person.nullable(),
  approvedAt: instantSchema.nullable(),
  paidOn: calendarDateSchema.nullable(),
  paidMethod: moneyInMethodSchema.nullable(),
  paidReference: z.string().nullable(),
  createdAt: instantSchema,
  adjustments: z.array(
    z.object({
      payableId: idSchema,
      description: z.string(),
      amountPaise: paiseSchema,
      adjustedOn: calendarDateSchema,
    }),
  ),
});
export type VendorAdvance = z.infer<typeof vendorAdvanceSchema>;

export const vendorAdvanceInputSchema = z.object({
  purchaseOrderId: idSchema,
  amountPaise: typedPaiseSchema.positive('Enter an amount above zero.'),
  note: note(300),
});
export type VendorAdvanceInput = z.input<typeof vendorAdvanceInputSchema>;

export const vendorAdvancePaySchema = z.object({
  method: moneyOutMethodSchema,
  paidOn: calendarDateSchema,
  reference: note(120),
  cashFrom: cashSourceSchema.optional(),
});

/** Advance money the vendor sent back. */
export const vendorAdvanceRefundSchema = z.object({
  amountPaise: typedPaiseSchema.positive('Enter an amount above zero.'),
  method: moneyOutMethodSchema,
  receivedOn: calendarDateSchema,
  reference: note(120),
});
