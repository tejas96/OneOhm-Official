import { NotFoundNote } from '@/features/shell/not-found-page';

/** A record address that cannot be right, inside the app: the menu stays. */
export default function NotFound() {
  return (
    <div className="flex justify-center py-16">
      <NotFoundNote />
    </div>
  );
}
