import { type DetectedFileType, OFFICE_FILE_TYPES, PPTX_TYPE } from '../documents/file-type';
import { VIDEO_FILE_TYPES } from '../documents/media-type';

/** Pictures a browser can show. HEIC is left out: Chrome cannot open it. */
export const KNOWLEDGE_PICTURE_TYPES: readonly DetectedFileType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

/** What a manager may upload to the Knowledge Centre. */
export const KNOWLEDGE_FILE_TYPES: readonly DetectedFileType[] = [
  'application/pdf',
  ...OFFICE_FILE_TYPES,
  PPTX_TYPE,
  ...KNOWLEDGE_PICTURE_TYPES,
  ...VIDEO_FILE_TYPES,
];

/** A five-minute screen video fits well inside this. */
export const MAX_KNOWLEDGE_BYTES = 100 * 1024 * 1024;
