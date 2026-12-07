import { COMPANY_ASSET_FILE_TYPES } from '../documents/file-type';

/** A person's profile photo is stored as a document in this category, never listed with project files. */
export const PROFILE_PHOTO_CATEGORY = 'profile_photo';

/** JPEG, PNG or WebP. */
export const PROFILE_PHOTO_FILE_TYPES = COMPANY_ASSET_FILE_TYPES;

/** Up to 5 MB. */
export const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
