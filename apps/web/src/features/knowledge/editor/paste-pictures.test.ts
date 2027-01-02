import { describe, expect, it } from 'vitest';
import { picturesIn } from './paste-pictures';

const picture = new File(['x'], 'image.png', { type: 'image/png' });
const clipboard = (types: string[], files: File[]) => ({ types, files });

describe('what a paste into a step gives', () => {
  it('a screenshot becomes the picture of the step', () => {
    expect(picturesIn(clipboard(['Files'], [picture]))).toEqual([picture]);
  });

  it('cells from Excel stay words, though Excel adds a picture of them', () => {
    expect(picturesIn(clipboard(['text/plain', 'text/html', 'Files'], [picture]))).toEqual([]);
  });

  it('a file that is no picture is left alone', () => {
    const pdf = new File(['x'], 'a.pdf', { type: 'application/pdf' });
    expect(picturesIn(clipboard(['Files'], [pdf]))).toEqual([]);
  });
});
