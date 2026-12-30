import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadVideos, renderHomePage, renderVideos, videoProblems } from './videos.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const videos = loadVideos(root);
const guide = join(root, 'docs/guide');
const languages = readdirSync(guide, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'images')
  .map((d) => d.name);

describe('How-to videos', () => {
  it('are linked from the matching heading in the user guide, in every language', () => {
    const missing = [];
    for (const folder of ['', ...languages]) {
      for (const v of videos) {
        const [page, heading] = v.guide.split('#');
        const text = readFileSync(join(guide, folder, page), 'utf8');
        // Each `# ` or `## ` section: its heading id is written out in translations, and is the
        // heading's words in English.
        const section = text.split(/^(?=##? )/m).find((s) => {
          const line = s.split('\n', 1)[0];
          return (
            line.includes(`id="${heading}"`) ||
            line.replace(/^#+ /, '').toLowerCase().replaceAll(' ', '-') === heading
          );
        });
        if (!section?.includes(`https://youtu.be/${v.id}`))
          missing.push(`${join(folder, page)}#${heading}: ${v.title}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('say what is wrong with an entry', () => {
    const [good] = videos;
    expect(videoProblems([good], () => true)).toEqual([]);
    expect(videoProblems([good, good], () => true)).toEqual([`${good.title}: id used twice`]);
    expect(
      videoProblems([{ title: 'X', id: 'short', length: '2.41', guide: 'scan' }], () => false),
    ).toHaveLength(5);
  });

  it('show as a link to YouTube, so they work without JavaScript, and load nothing from it', () => {
    const html = renderVideos([{ ...videos[0], title: 'Scan & save' }]);
    expect(html).toContain(`href="https://www.youtube.com/watch?v=${videos[0].id}"`);
    expect(html).toContain('<h3>Scan &amp; save</h3>');
    expect(html).not.toMatch(/<iframe|src="https?:/);
  });

  it('fill the home page marker', () => {
    const page = renderHomePage(readFileSync(join(root, 'site/index.html'), 'utf8'), videos);
    expect(page).not.toContain('<!-- videos:list -->');
    for (const v of videos) expect(page).toContain(`data-video="${v.id}"`);
    expect(() => renderHomePage('<p></p>', videos)).toThrow('marker');
  });
});
