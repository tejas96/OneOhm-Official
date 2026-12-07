import { Avatar } from '@oneohm/design-system/web';
import { photoSrc, swatchFor } from '@/lib/format/contact';

/** Anyone with an id and a name; `photoUrl` (from the API) replaces the initials when set. */
export interface AvatarPerson {
  readonly id: string;
  readonly fullName: string;
  readonly photoUrl?: string | null | undefined;
}

/** A person's photo, or their initials on their own swatch (one colour rule everywhere). */
export function PersonAvatar({
  person,
  size = 'sm',
  className,
}: {
  readonly person: AvatarPerson;
  readonly size?: 'sm' | 'md' | 'lg';
  readonly className?: string;
}) {
  return (
    <Avatar
      name={person.fullName}
      swatch={swatchFor(person.id)}
      photoUrl={photoSrc(person.photoUrl)}
      size={size}
      className={className}
    />
  );
}
