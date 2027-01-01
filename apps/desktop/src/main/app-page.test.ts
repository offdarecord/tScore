import { describe, expect, it } from 'vitest';
import { isNeeded, isPage } from './app-page';

const WIN = 'C:\\Users\\Sam\\AppData\\Local\\Programs\\tScore\\resources\\app.asar\\index.html';
const MAC = '/Applications/tScore é #1.app/Contents/Resources/app.asar/index.html';

describe("the app's own page", () => {
  it('is known with any query or hash, and whatever the case on Windows', () => {
    const url = 'file:///C:/Users/Sam/AppData/Local/Programs/tScore/resources/app.asar/index.html';
    expect(isPage(url, WIN, 'win32')).toBe(true);
    expect(isPage(`${url}?lang=en&region=AU`, WIN, 'win32')).toBe(true);
    expect(isPage(`${url}?lang=en#live`, WIN, 'win32')).toBe(true);
    expect(isPage(url.replace('C:/Users', 'c:/users'), WIN, 'win32')).toBe(true);
  });

  it('is known in a folder with spaces, accents and a #, and on a shared drive', () => {
    const url =
      'file:///Applications/tScore%20%C3%A9%20%231.app/Contents/Resources/app.asar/index.html';
    expect(isPage(url, MAC, 'darwin')).toBe(true);
    expect(isPage('file://club/apps/index.html', '\\\\club\\apps\\index.html', 'win32')).toBe(true);
  });

  it('is nothing else', () => {
    for (const url of [
      '',
      'about:blank',
      'https://example.com/index.html',
      'file:///C:/Users/Sam/Downloads/index.html',
      'file://club/C:/Users/Sam/AppData/Local/Programs/tScore/resources/app.asar/index.html',
      'file:///C:/%',
    ]) {
      expect(isPage(url, WIN, 'win32'), url).toBe(false);
    }
    expect(isPage('file:///applications/a.html', '/Applications/a.html', 'darwin')).toBe(false);
  });
});

describe('what the screens may ask for', () => {
  it('is the camera and copying, nothing else', () => {
    expect(isNeeded('media', ['video'])).toBe(true);
    expect(isNeeded('media', ['unknown'])).toBe(true);
    expect(isNeeded('clipboard-sanitized-write')).toBe(true);
    expect(isNeeded('media', ['audio'])).toBe(false);
    expect(isNeeded('media', ['video', 'audio'])).toBe(false);
    expect(isNeeded('geolocation')).toBe(false);
    expect(isNeeded('clipboard-read')).toBe(false);
  });
});
