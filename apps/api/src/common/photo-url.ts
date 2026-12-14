/**
 * A person's profile photo as an API path (the photo's small preview), or null for
 * initials. Clients prefix their API base: `/api` on the web, API_BASE_URL in the field
 * app. The preview is served with the caller's sign-in; anyone signed in may see it.
 */
export const photoUrlOf = (avatarDocumentId: string | null | undefined): string | null =>
  avatarDocumentId ? `/v1/documents/${avatarDocumentId}/thumbnail` : null;

/** `{ id, fullName, photoUrl }` for a person shown anywhere (userRef). */
export const userRefOf = (
  id: string,
  fullName: string,
  avatarDocumentId: string | null | undefined,
) => ({ id, fullName, photoUrl: photoUrlOf(avatarDocumentId) });
