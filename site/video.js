// The videos on the home page: the promo and the how-to videos. Each shows a picture and a play
// button until the visitor presses play, and only then loads the player from
// youtube-nocookie.com (YouTube's privacy-enhanced mode), so the site itself sets no cookies and
// loads nothing from YouTube. Without JavaScript the link opens the video on YouTube.
(() => {
  const doc = globalThis.document;
  const play = (link, e) => {
    const id = link.dataset.video;
    if (!id || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const frame = doc.createElement('iframe');
    // cc_load_policy=1: start with YouTube's captions on. They're a caption track, not
    // burnt into the picture, so a visitor can turn them off with the CC button.
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&cc_load_policy=1`;
    frame.title = link.dataset.title || 'Video';
    frame.className = 'promo-frame';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    link.replaceWith(frame);
    frame.focus({ preventScroll: true });
    // A how-to video plays larger, above the others (style.css), so bring it into view.
    frame.scrollIntoView({ block: 'nearest' });
  };
  for (const link of doc.querySelectorAll('a.promo-play')) {
    link.addEventListener('click', (e) => play(link, e));
  }
})();
