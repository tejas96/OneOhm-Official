import { notFound } from 'next/navigation';

const RECORD_ID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

/** Whether a value from the address can be a record's id at all. */
export const isRecordId = (id: string | null): id is string => id !== null && RECORD_ID.test(id);

/** The record's id from the address; a broken one opens "This page does not exist". */
export function recordId(id: string): string {
  if (!isRecordId(id)) notFound();
  return id;
}
