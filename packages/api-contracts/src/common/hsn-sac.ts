import { z } from 'zod';

/** An HSN (goods) or SAC (services) code: 4, 6 or 8 digits (QA bug 25). */
export const hsnSacSchema = z
  .string()
  .trim()
  .regex(/^(\d{4}|\d{6}|\d{8})$/, 'Enter 4, 6 or 8 digits, like 8541 or 995461.');
