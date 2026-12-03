import type { CurrentUser } from '@oneohm/api-contracts';
import { AppError } from '../../common/http/errors';

/**
 * The web is for staff (QA F38). I&C partner crews and resellers sign in on the OneOhm
 * Field app with a code; they get no web password and no web session.
 */
export const usesWeb = (user: Pick<CurrentUser, 'kind'>): boolean => user.kind === 'staff';

/** Said once the person is known (right password or right code), so it reveals nothing. */
export const fieldAppOnly = () =>
  new AppError(
    403,
    'Crews and resellers sign in on the OneOhm Field app, with a code sent to your phone.',
    'field_app_only',
  );
