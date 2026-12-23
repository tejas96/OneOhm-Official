import { notFound } from 'next/navigation';

const RECORD_ID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

/** The record's id from the address; a broken one opens "This page does not exist". */
export function recordId(id: string): string {
  if (!RECORD_ID.test(id)) notFound();
  return id;
}
