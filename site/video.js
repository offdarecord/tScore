// The promo video on the home page. It shows a picture and a play button until the visitor
// presses play, and only then loads the player from youtube-nocookie.com (YouTube's
// privacy-enhanced mode), so the site itself sets no cookies and loads nothing from YouTube.
// Without JavaScript the link opens the video on YouTube.
(() => {
  const doc = globalThis.document;
  const link = doc.getElementById('promo-play');
  if (!link) return;
  link.addEventListener('click', (e) => {
    const id = link.dataset.video;
    if (!id || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const frame = doc.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
    frame.title = link.dataset.title || 'Video';
    frame.className = 'promo-frame';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    link.replaceWith(frame);
    frame.focus();
  });
})();
