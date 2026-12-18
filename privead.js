(() => {
  'use strict';

  const SELECTOR = '.pr-common-ad';
  const CACHE = new Map();

  const normalize = (value) => (value || '').toString().replace(/\s+/g, ' ').trim();

  const absUrl = (raw) => {
    const value = normalize(raw);
    if (!value) return '';
    try {
      return new URL(value, location.origin).href;
    } catch {
      return value;
    }
  };

  const getAltLink = (entry) => {
    const alt = Array.isArray(entry?.link)
      ? entry.link.find(item => item.rel === 'alternate')
      : null;
    return alt?.href || '';
  };

  const extractImageFromHtml = (html) => {
    if (!html) return '';
    const doc = new DOMParser().parseFromString(html, 'text/html');

    const preferred =
      doc.querySelector('img[data-original]') ||
      doc.querySelector('img[data-src]') ||
      doc.querySelector('img[src]');

    if (!preferred) return '';

    return absUrl(
      preferred.getAttribute('data-original') ||
      preferred.getAttribute('data-src') ||
      preferred.getAttribute('src') ||
      ''
    );
  };

  const extractAdUrlFromHtml = (html) => {
    if (!html) return '';

    const doc = new DOMParser().parseFromString(html, 'text/html');

    const adUrlNode =
      doc.querySelector('.ad-url a') ||
      doc.querySelector('a.ad-url') ||
      doc.querySelector('.ad-url');

    if (!adUrlNode) return '';

    const href = adUrlNode.getAttribute?.('href') || '';
    const text = adUrlNode.textContent || '';

    return absUrl(href || text);
  };

  const parseFeedEntry = (entry) => {
    const title = normalize(entry?.title?.$t || '');
    const fallbackPermalink = absUrl(getAltLink(entry));

    const mediaThumb = absUrl(entry?.media$thumbnail?.url || '');

    const html = entry?.content?.$t || entry?.summary?.$t || '';
    const htmlImage = extractImageFromHtml(html);
    const adUrl = extractAdUrlFromHtml(html);

    const image =
      htmlImage ||
      mediaThumb ||
      '';

    return {
      title,
      permalink: adUrl || fallbackPermalink,
      image,
    };
  };

  async function fetchLatestPostByLabel(label) {
    const key = normalize(label);
    if (!key) return null;

    if (CACHE.has(key)) return CACHE.get(key);

    const url = `/feeds/posts/default/-/${encodeURIComponent(key)}?alt=json&max-results=1`;

    try {
      const response = await fetch(url, { credentials: 'same-origin' });
      if (!response.ok) {
        CACHE.set(key, null);
        return null;
      }

      const data = await response.json();
      const entry = data?.feed?.entry?.[0];

      if (!entry) {
        CACHE.set(key, null);
        return null;
      }

      const parsed = parseFeedEntry(entry);
      CACHE.set(key, parsed);
      return parsed;
    } catch {
      CACHE.set(key, null);
      return null;
    }
  }

  function buildAdMarkup(ad) {
    const a = document.createElement('a');
    a.className = 'pr-ad-card';
    a.href = ad.permalink || '#';
    a.target = '_self';
    a.rel = 'noopener';

    const img = document.createElement('img');
    img.className = 'pr-ad-img';
    img.src = ad.image || '';
    img.alt = ad.title || 'Advertisement';
    img.loading = 'lazy';

    a.appendChild(img);
    return a;
  }

  async function initOne(container) {
    const label = normalize(container.dataset.label);
    if (!label) {
      container.remove();
      return;
    }

    const ad = await fetchLatestPostByLabel(label);

    if (!ad || !ad.permalink || !ad.image) {
      const section = container.closest('.pr-ad-section');
      if (section) section.remove();
      else container.remove();
      return;
    }

    container.innerHTML = '';
    container.appendChild(buildAdMarkup(ad));
  }

  async function init() {
    const nodes = Array.from(document.querySelectorAll(SELECTOR));
    if (!nodes.length) return;

    await Promise.allSettled(nodes.map(initOne));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
