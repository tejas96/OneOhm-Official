/**
 * The pictures of a paste into a step. Excel and Word put a picture beside the words they
 * copy; there the words are what the writer wants.
 */
export function picturesIn(clipboard: {
  readonly types: readonly string[];
  readonly files: Iterable<File>;
}): File[] {
  if (clipboard.types.includes('text/plain')) return [];
  return [...clipboard.files].filter((file) => file.type.startsWith('image/'));
}
