import { describe, expect, it } from 'vitest';
import { homeBefore, homeEn, homeHi, homeMr } from './home-noun';

describe('home noun', () => {
  it('prints the label once', () => {
    expect(homeEn('Home')).toBe('home');
    expect(homeEn('Farm')).toBe('Farm home');
    expect(homeEn('Sangli house')).toBe('Sangli house');
    expect(homeEn('Farm home')).toBe('Farm home');
    expect(homeEn('')).toBe('home');
    expect(homeHi('Home')).toBe('घर');
    expect(homeHi('घर')).toBe('घर');
    expect(homeHi('Farm')).toBe('Farm घर');
    expect(homeHi('Sangli house')).toBe('Sangli house');
    expect(homeMr('Home', 'घराचे')).toBe('घराचे');
    expect(homeMr('Farm', 'घराचे')).toBe('Farm घराचे');
    expect(homeMr('Home', 'येथील घरासाठी')).toBe('घरासाठी');
    expect(homeMr('Farm', 'येथील घरासाठी')).toBe('Farm येथील घरासाठी');
    expect(homeMr('Sangli house', 'घरासाठी')).toBe('Sangli house साठी');
    expect(homeMr('Sangli house', 'घरी')).toBe('Sangli house');
  });

  it('fits an approved message that already says "home"', () => {
    expect(homeBefore('Home')).toBe('solar');
    expect(homeBefore('your home', 'hi')).toBe('सोलर');
    expect(homeBefore('घर', 'mr')).toBe('सोलर');
    expect(homeBefore('Farm')).toBe('Farm');
    expect(homeBefore('Sangli house')).toBe('Sangli');
    expect(homeBefore('Home 2')).toBe('“Home 2”');
    expect(homeBefore(homeBefore('Home 2'))).toBe('“Home 2”');
  });
});
