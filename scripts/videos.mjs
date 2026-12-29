// The home page's How-to videos (site/index.html), from site/videos.json, in the order listed
// there. To add a video: add it to that file, and a Watch link under its heading in the user
// guide, in every language (videos.test.mjs checks both).
//
//   id       the YouTube video's id, from its address
//   length   minutes:seconds
//   picture  a tour picture in docs/media/, shown until the visitor presses play
//   guide    the user guide page and heading that covers the same job

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { escape } from './hardware.mjs';

const GUIDE = 'https://github.com/offdarecord/tScore/blob/main/docs/guide/';
const MARKER = '<!-- videos:list -->';

/** Reads site/videos.json and checks it, so a typo fails the build, not the page. */
export function loadVideos(root) {
  const videos = JSON.parse(readFileSync(join(root, 'site/videos.json'), 'utf8'));
  const problems = videoProblems(videos, (p) => existsSync(join(root, 'docs/media', p)));
  if (problems.length > 0) throw new Error(`site/videos.json: ${problems.join('; ')}`);
  return videos;
}

export function videoProblems(videos, pictureExists) {
  const problems = [];
  const ids = new Set();
  for (const v of videos) {
    const where = v.title ?? v.id ?? '(no title)';
    if (!v.title || !v.text) problems.push(`${where}: needs a title and text`);
    if (!/^[\w-]{11}$/.test(v.id ?? '')) problems.push(`${where}: id must be a YouTube video id`);
    if (ids.has(v.id)) problems.push(`${where}: id used twice`);
    ids.add(v.id);
    if (!/^\d+:[0-5]\d$/.test(v.length ?? '')) problems.push(`${where}: length must be like 2:41`);
    if (!v.picture || !pictureExists(v.picture))
      problems.push(`${where}: no picture docs/media/${v.picture}`);
    if (!/^[a-z-]+\.md#[a-z0-9-]+$/.test(v.guide ?? ''))
      problems.push(`${where}: guide must be a page and heading, like event-day.md#scan-desk`);
  }
  return problems;
}

/** The list items for the page's marker. site/video.js plays each one when pressed. */
export function renderVideos(videos) {
  return videos
    .map((v) => {
      const title = escape(v.title);
      const [min, sec] = v.length.split(':').map(Number);
      return `<li>
<a class="promo-play" href="https://www.youtube.com/watch?v=${escape(v.id)}" data-video="${escape(v.id)}" data-title="${title}" aria-label="Play the video: ${title} (${min} min ${sec} s)">
<img src="media/${escape(v.picture)}" width="1280" height="800" loading="lazy" alt="" />
<span class="promo-button"><span class="promo-icon" aria-hidden="true">▶</span> Play</span>
<span class="video-length">${escape(v.length)}</span>
</a>
<h3>${title}</h3>
<p>${escape(v.text)} <a href="${escape(GUIDE + v.guide)}" aria-label="Read the guide: ${title}">Read the guide</a></p>
</li>`;
    })
    .join('\n');
}

/** Fills the home page's marker. */
export function renderHomePage(template, videos) {
  if (!template.includes(MARKER)) throw new Error(`site/index.html: no ${MARKER} marker`);
  return template.replace(MARKER, () => renderVideos(videos));
}
