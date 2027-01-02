import { describe, expect, it } from 'vitest';
import { PPTX_TYPE, WHATSAPP_FILE_TYPES } from '../documents';
import { KNOWLEDGE_FILE_TYPES, KNOWLEDGE_PICTURE_TYPES, MAX_KNOWLEDGE_BYTES } from './file-types';

describe('knowledge files', () => {
  it('takes PowerPoint and video, but not HEIC, which Chrome cannot show', () => {
    expect(KNOWLEDGE_FILE_TYPES).toContain(PPTX_TYPE);
    expect(KNOWLEDGE_FILE_TYPES).toContain('video/mp4');
    expect(KNOWLEDGE_FILE_TYPES).not.toContain('image/heic');
    expect(KNOWLEDGE_PICTURE_TYPES).toEqual(['image/jpeg', 'image/png', 'image/webp']);
  });

  it('allows 100 MB, and leaves what WhatsApp accepts as it was', () => {
    expect(MAX_KNOWLEDGE_BYTES).toBe(104_857_600);
    expect(WHATSAPP_FILE_TYPES).not.toContain(PPTX_TYPE);
  });
});
