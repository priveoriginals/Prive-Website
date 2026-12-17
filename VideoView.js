
  (() => {
  'use strict';

  const pageRoot = document.querySelector('.pr-video-view-page');
  const videoMeta = document.querySelector('.video-meta');

  if (!pageRoot || !videoMeta) return;

  const $ = (selector, root = document) => root.querySelector(selector);

  const ui = {
    iframe: $('.pr-video-iframe'),

    contentTypeLink: $('.content-type-link'),
    contentTitleLink: $('.content-title-link'),
    videoTitleText: $('.video-title-text'),
    descText: $('.pr-video-description'),

    channelBox: $('.pr-channel-box'),
    channelLink: $('.pr-channel-link'),
    channelLogo: $('.pr-channel-logo'),
    channelNameInline: $('.pr-channel-name'),
    channelNameFallback: $('.pr-channel-name-fallback'),

    releaseText: $('.video-release-date-text'),
    languageText: $('.video-language-text'),
    durationText: $('.video-duration-text'),
    ratingText: $('.video-rating-text'),

    shareBtn: $('.pr-share-btn'),

    musicCredits: $('.pr-music-credits'),
    directorText: $('.video-director-text'),
    lyricistText: $('.video-lyricist-text'),
    castText: $('.video-cast-text'),

    navSection: $('.pr-navigation-section'),
    navGrid: $('.pr-nav-grid'),

    relatedSection: $('.pr-related-section'),
    relatedList: $('.pr-related-list'),
    relatedEmpty: $('.pr-related-section .pr-empty-state'),
    relatedViewAll: $('.pr-related-section .pr-view-all'),

    latestSection: $('.pr-latest-section'),
    latestGrid: $('.pr-latest-grid'),
    latestEmpty: $('.pr-latest-section .pr-empty-state'),

    adSection: $('.pr-ad-section'),
    adCard: $('.pr-ad-card'),
    adImg: $('.pr-ad-img'),
  };

  const siteTitle = (() => {
    const t = document.title || '';
    return t.includes('|') ? t.split('|').pop().trim() : t.trim();
  })();

  const normalize = (value) => (value || '').replace(/\s+/g, ' ').trim();

  const textOf = (selector, root = videoMeta) => {
    const el = $(selector, root);
    return el ? normalize(el.textContent) : '';
  };

  const attrOf = (selector, attr, root = videoMeta) => {
    const el = $(selector, root);
    return el ? normalize(el.getAttribute(attr)) : '';
  };

  const absUrl = (raw) => {
    const value = normalize(raw);
    if (!value) return '';
    try {
      return new URL(value, location.origin).href;
    } catch {
      return value;
    }
  };

  const absPath = (raw) => {
    const value = normalize(raw);
    if (!value) return '';
    try {
      return new URL(value, location.origin).pathname.replace(/\/+$/, '');
    } catch {
      return value.replace(/\/+$/, '');
    }
  };

  const splitLabels = (value) =>
    normalize(value)
      .split(/[,|]+/g)
      .map(s => s.trim())
      .filter(Boolean);

  const parseDate = (raw) => {
    const d = new Date(raw || '');
    return Number.isNaN(d.getTime()) ? new Date(0) : d;
  };

  const getAltLink = (entry) => {
    const alt = Array.isArray(entry?.link)
      ? entry.link.find(item => item.rel === 'alternate')
      : null;
    return alt?.href || '';
  };

  const placeholderThumb = () => (
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90">
        <defs>
          <linearGradient id="g" x1="0" x2="1">
            <stop offset="0%" stop-color="#10111A"/>
            <stop offset="100%" stop-color="#1A1C27"/>
          </linearGradient>
        </defs>
        <rect width="160" height="90" fill="url(#g)"/>
        <circle cx="80" cy="45" r="16" fill="#8A2BE2" opacity=".9"/>
        <path d="M75 36l16 9-16 9z" fill="#fff"/>
      </svg>
    `)
  );

  const resolvePlayerUrl = (rawValue) => {
    const raw = normalize(rawValue);
    if (!raw) return '';

    if (/^https?:\/\//i.test(raw)) {
      try {
        const url = new URL(raw, location.origin);

        if (url.hostname.includes('youtu.be')) {
          const id = url.pathname.replace(/^\/+/, '').split('/')[0];
          if (id) {
            return `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`;
          }
        }

        if (url.hostname.includes('youtube.com')) {
          if (url.pathname.includes('/embed/')) return url.href;
          const id = url.searchParams.get('v');
          if (id) {
            return `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`;
          }
        }

        return raw;
      } catch {
        return raw;
      }
    }

    return `https://www.youtube.com/embed/${encodeURIComponent(raw)}?rel=0&modestbranding=1&playsinline=1`;
  };

  function getCurrentMeta() {
    const contentId = textOf('.content-id');
    const contentType = textOf('.content-type');
    const contentTypeUrl = absUrl(textOf('.content-type-url'));
    const contentTitle = textOf('.content-title');
    const contentUrl = absUrl(textOf('.content-url'));

    const videoType = textOf('.video-type').toLowerCase();
    const videoTitle = textOf('.video-title');
    const videoCardTitle = textOf('.video-card-title');

    const description = textOf('.video-description');
    const releaseDate = textOf('.video-release-date');
    const duration = textOf('.video-duration');
    const language = textOf('.video-language');
    const rating = textOf('.video-rating');

    const playerUrlRaw = textOf('.video-player-url') || textOf('.video-youtube-id');

    const labels = splitLabels(textOf('.video-labels'));
    const genre = splitLabels(textOf('.video-genre'));

    const channelUrl = absUrl(textOf('.video-channel-url'));
    const channelName = textOf('.video-channel-name');

    const director = textOf('.video-director');
    const lyricist = textOf('.video-lyricist');
    const cast = textOf('.video-cast');

    const thumbnail = attrOf('.video-thumbnail', 'src');

    const highlight = textOf('.video-highlight');
    const badge = textOf('.video-badge');
    const featured = textOf('.video-featured');

    const isMusic =
      /music/i.test(contentType) ||
      videoType === 'music' ||
      genre.some(g => /music/i.test(g));

    return {
      contentId,
      contentType,
      contentTypeUrl,
      contentTitle,
      contentUrl,
      videoType,
      videoTitle,
      videoCardTitle,
      description,
      releaseDate,
      duration,
      language,
      rating,
      playerUrlRaw,
      labels,
      genre,
      channelUrl,
      channelName,
      director,
      lyricist,
      cast,
      thumbnail,
      highlight,
      badge,
      featured,
      isMusic,
      primaryLabel: labels[0] || '',
    };
  }

  function applyCurrentMeta(meta) {
    const titleParts = [meta.contentTitle, meta.videoTitle].filter(Boolean);
    if (titleParts.length) {
      document.title = `${titleParts.join(' • ')} | ${siteTitle}`;
    }

    if (ui.iframe) {
      const playerUrl = resolvePlayerUrl(meta.playerUrlRaw);
      if (playerUrl) ui.iframe.src = playerUrl;
    }

    if (ui.contentTypeLink) {
      ui.contentTypeLink.textContent = meta.contentType || 'Videos';
      ui.contentTypeLink.href = meta.contentTypeUrl || '#';
    }

    if (ui.contentTitleLink) {
      ui.contentTitleLink.textContent = meta.contentTitle || '';
      ui.contentTitleLink.href = meta.contentUrl || '#';
    }

    if (ui.videoTitleText) {
      ui.videoTitleText.textContent = meta.videoTitle || '';
    }

    if (ui.descText) {
      ui.descText.textContent = meta.description || '';
    }

    if (ui.releaseText) ui.releaseText.textContent = meta.releaseDate || '';
    if (ui.languageText) ui.languageText.textContent = meta.language || '';
    if (ui.durationText) ui.durationText.textContent = meta.duration || '';
    if (ui.ratingText) ui.ratingText.textContent = meta.rating || '';

    const showMusicCredits = meta.isMusic && (meta.director || meta.lyricist || meta.cast);
    pageRoot.classList.toggle('is-music', Boolean(showMusicCredits));
    if (ui.musicCredits) ui.musicCredits.hidden = !showMusicCredits;

    setMusicLine('.video-director-text', meta.director);
    setMusicLine('.video-lyricist-text', meta.lyricist);
    setMusicLine('.video-cast-text', meta.cast);

    if (ui.channelNameInline) ui.channelNameInline.hidden = true;
    if (ui.channelNameFallback) ui.channelNameFallback.hidden = true;

    if (!meta.channelUrl) {
      if (ui.channelBox) ui.channelBox.classList.add('is-name-only');
      if (ui.channelLink) ui.channelLink.hidden = true;
      if (ui.channelNameFallback) {
        ui.channelNameFallback.textContent = meta.channelName || '';
        ui.channelNameFallback.hidden = !meta.channelName;
      }
    } else {
      if (ui.channelLink) ui.channelLink.href = meta.channelUrl;
    }
  }

  function setMusicLine(selector, value) {
    const textEl = $(selector);
    if (!textEl) return;

    const row = textEl.closest('p');
    if (!value) {
      if (row) row.hidden = true;
      return;
    }

    textEl.textContent = value;
    if (row) row.hidden = false;
  }

  function parseFeedEntry(entry) {
    const html = entry?.content?.$t || entry?.summary?.$t || '';
    const doc = new DOMParser().parseFromString(html, 'text/html');

    const pickText = (selector) => (doc.querySelector(selector)?.textContent || '').replace(/\s+/g, ' ').trim();
    const pickAttr = (selector, attr) => (doc.querySelector(selector)?.getAttribute(attr) || '').trim();

    const contentId = pickText('.content-id');
    const contentType = pickText('.content-type');
    const contentTypeUrl = absUrl(pickText('.content-type-url'));
    const contentTitle = pickText('.content-title') || normalize(entry?.title?.$t || '');
    const contentUrl = absUrl(pickText('.content-url') || getAltLink(entry));

    const videoType = pickText('.video-type').toLowerCase();
    const videoTitle = pickText('.video-title');
    const videoCardTitle = pickText('.video-card-title');

    const description = pickText('.video-description');
    const releaseDate = pickText('.video-release-date');
    const duration = pickText('.video-duration');
    const language = pickText('.video-language');
    const rating = pickText('.video-rating');

    const playerUrlRaw = pickText('.video-player-url') || pickText('.video-youtube-id');

    const labels = splitLabels(pickText('.video-labels'));
    const genre = splitLabels(pickText('.video-genre'));

    const channelUrl = absUrl(pickText('.video-channel-url'));
    const channelName = pickText('.video-channel-name');

    const director = pickText('.video-director');
    const lyricist = pickText('.video-lyricist');
    const cast = pickText('.video-cast');

    const thumbnail =
      pickAttr('.video-thumbnail', 'src') ||
      pickAttr('img', 'src') ||
      (entry?.media$thumbnail?.url || '').trim();

    const highlight = pickText('.video-highlight');
    const badge = pickText('.video-badge');

    return {
      contentId,
      contentType,
      contentTypeUrl,
      contentTitle,
      contentUrl,
      videoType,
      videoTitle,
      videoCardTitle,
      description,
      releaseDate,
      duration,
      language,
      rating,
      playerUrlRaw,
      labels,
      genre,
      channelUrl,
      channelName,
      director,
      lyricist,
      cast,
      thumbnail,
      highlight,
      badge,
      title: normalize(entry?.title?.$t || contentTitle || videoTitle || ''),
      url: contentUrl,
      published: parseDate(entry?.published?.$t || entry?.updated?.$t),
    };
  }

  function parseAdEntry(entry) {
    const html = entry?.content?.$t || entry?.summary?.$t || '';
    const doc = new DOMParser().parseFromString(html, 'text/html');

    const pickText = (selector) => (doc.querySelector(selector)?.textContent || '').replace(/\s+/g, ' ').trim();
    const pickAttr = (selector, attr) => (doc.querySelector(selector)?.getAttribute(attr) || '').trim();

    const adImg =
      pickAttr('.ad-img', 'src') ||
      pickAttr('img', 'src') ||
      (entry?.media$thumbnail?.url || '').trim();

    const adUrl =
      pickText('.ad-url') ||
      getAltLink(entry);

    return {
      adImg,
      adUrl,
      published: parseDate(entry?.published?.$t || entry?.updated?.$t),
    };
  }

  async function fetchLabelFeed(label, maxResults = 50) {
    const safeLabel = encodeURIComponent(normalize(label));
    if (!safeLabel) return [];

    const url = `/feeds/posts/default/-/${safeLabel}?alt=json&max-results=${maxResults}`;
    try {
      const response = await fetch(url, { credentials: 'same-origin' });
      if (!response.ok) return [];
      const data = await response.json();
      const entries = Array.isArray(data?.feed?.entry) ? data.feed.entry : [];
      return entries.map(parseFeedEntry);
    } catch {
      return [];
    }
  }

  async function fetchAdBanner(label = 'privead1') {
    const safeLabel = encodeURIComponent(normalize(label));
    if (!safeLabel) return null;

    const url = `/feeds/posts/default/-/${safeLabel}?alt=json&max-results=1`;
    try {
      const response = await fetch(url, { credentials: 'same-origin' });
      if (!response.ok) return null;
      const data = await response.json();
      const entry = data?.feed?.entry?.[0];
      if (!entry) return null;
      return parseAdEntry(entry);
    } catch {
      return null;
    }
  }

  function isSameItem(a, b) {
    if (!a || !b) return false;

    if (a.contentId && b.contentId && a.contentId === b.contentId) return true;

    const aUrl = absPath(a.contentUrl || a.url);
    const bUrl = absPath(b.contentUrl || b.url);
    if (aUrl && bUrl && aUrl === bUrl) return true;

    const aTitle = normalize(a.videoTitle || a.videoCardTitle || a.title || '');
    const bTitle = normalize(b.videoTitle || b.videoCardTitle || b.title || '');
    if (aTitle && bTitle && aTitle === bTitle) return true;

    return false;
  }

  function resolveDisplayVideoTitle(item) {
    const type = normalize(item.videoType || '').toLowerCase();
    if (type === 'episode') {
      return item.videoCardTitle || item.videoTitle || item.title || '';
    }
    return item.videoTitle || item.videoCardTitle || item.title || '';
  }

  function createNavCard(item, side) {
    const card = document.createElement(item ? 'a' : 'div');
    card.className = `pr-nav-card pr-nav-card--${side}`;

    if (!item) {
      card.style.visibility = 'hidden';
      card.setAttribute('aria-hidden', 'true');

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'pr-nav-thumb-wrap';
      const body = document.createElement('div');
      body.className = 'pr-nav-body';

      card.appendChild(thumbWrap);
      card.appendChild(body);
      return card;
    }

    card.href = item.url || '#';

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'pr-nav-thumb-wrap';

    const img = document.createElement('img');
    img.className = 'pr-nav-thumb';
    img.src = item.thumbnail || placeholderThumb();
    img.alt = item.contentTitle || item.videoTitle || 'Video';

    const duration = document.createElement('span');
    duration.className = 'pr-nav-duration';
    duration.textContent = item.duration || '';

    const play = document.createElement('span');
    play.className = 'pr-nav-play';
    play.innerHTML = '<i class="fa-solid fa-play"></i>';

    thumbWrap.appendChild(img);
    thumbWrap.appendChild(duration);
    thumbWrap.appendChild(play);

    const body = document.createElement('div');
    body.className = 'pr-nav-body';

    const label = document.createElement('div');
    label.className = 'pr-nav-label';
    label.innerHTML =
      side === 'prev'
        ? '<i class="fa-solid fa-chevron-left"></i><span>Previous</span>'
        : '<span>Next</span><i class="fa-solid fa-chevron-right"></i>';

    const contentTitle = document.createElement('div');
    contentTitle.className = 'pr-nav-content-title';
    contentTitle.textContent = item.contentTitle || '';

    const videoTitle = document.createElement('div');
    videoTitle.className = 'pr-nav-video-title';
    videoTitle.textContent = resolveDisplayVideoTitle(item);

    body.appendChild(label);
    body.appendChild(contentTitle);
    body.appendChild(videoTitle);

    card.appendChild(thumbWrap);
    card.appendChild(body);

    return card;
  }

  function createRelatedCard(item) {
    const card = document.createElement('a');
    card.className = 'pr-related-item';
    card.href = item.url || '#';

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'pr-related-thumb-wrap';

    const img = document.createElement('img');
    img.className = 'pr-related-thumb';
    img.src = item.thumbnail || placeholderThumb();
    img.alt = item.contentTitle || item.videoTitle || 'Video';

    const duration = document.createElement('span');
    duration.className = 'pr-related-duration';
    duration.textContent = item.duration || '';

    const play = document.createElement('span');
    play.className = 'pr-related-play';
    play.innerHTML = '<i class="fa-solid fa-play"></i>';

    thumbWrap.appendChild(img);
    thumbWrap.appendChild(duration);
    thumbWrap.appendChild(play);

    const body = document.createElement('div');
    body.className = 'pr-related-body';

    const contentTitle = document.createElement('div');
    contentTitle.className = 'pr-related-content-title';
    contentTitle.textContent = item.contentTitle || '';

    const videoTitle = document.createElement('div');
    videoTitle.className = 'pr-related-video-title';
    videoTitle.textContent = resolveDisplayVideoTitle(item);

    const desc = document.createElement('div');
    desc.className = 'pr-related-desc';
    desc.textContent = item.description || item.highlight || '';
    if (!normalize(desc.textContent)) desc.hidden = true;

    body.appendChild(contentTitle);
    body.appendChild(videoTitle);
    body.appendChild(desc);

    card.appendChild(thumbWrap);
    card.appendChild(body);

    return card;
  }

  function createLatestCard(item) {
    const card = document.createElement('a');
    card.className = 'pr-latest-card';
    card.href = item.url || '#';

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'pr-latest-thumb-wrap';

    const img = document.createElement('img');
    img.className = 'pr-latest-thumb';
    img.src = item.thumbnail || placeholderThumb();
    img.alt = item.contentTitle || item.videoTitle || 'Video';

    const duration = document.createElement('span');
    duration.className = 'pr-latest-duration';
    duration.textContent = item.duration || '';

    const play = document.createElement('span');
    play.className = 'pr-latest-play';
    play.innerHTML = '<i class="fa-solid fa-play"></i>';

    thumbWrap.appendChild(img);
    thumbWrap.appendChild(duration);
    thumbWrap.appendChild(play);

    const body = document.createElement('div');
    body.className = 'pr-latest-body';

    const contentTitle = document.createElement('div');
    contentTitle.className = 'pr-latest-content-title';
    contentTitle.textContent = item.contentTitle || '';

    const videoTitle = document.createElement('div');
    videoTitle.className = 'pr-latest-video-title';
    videoTitle.textContent = resolveDisplayVideoTitle(item);

    body.appendChild(contentTitle);
    body.appendChild(videoTitle);

    card.appendChild(thumbWrap);
    card.appendChild(body);

    return card;
  }

  function setEmptyState(el, message, visible) {
    if (!el) return;
    el.textContent = message;
    el.style.display = visible ? 'block' : 'none';
  }

  function showSection(el) {
    if (el) el.hidden = false;
  }

  function hideSection(el) {
    if (el) el.hidden = true;
  }

  function showToast(message) {
    let toast = document.querySelector('.pr-toast');

    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'pr-toast';
      toast.style.position = 'fixed';
      toast.style.left = '50%';
      toast.style.bottom = '24px';
      toast.style.transform = 'translateX(-50%)';
      toast.style.zIndex = '9999';
      toast.style.padding = '12px 16px';
      toast.style.borderRadius = '999px';
      toast.style.background = 'rgba(10,13,20,.96)';
      toast.style.border = '1px solid rgba(138,43,226,.35)';
      toast.style.color = '#fff';
      toast.style.boxShadow = '0 12px 24px rgba(0,0,0,.25)';
      toast.style.fontSize = '14px';
      toast.style.backdropFilter = 'blur(12px)';
      toast.style.opacity = '0';
      toast.style.transition = 'opacity .2s ease';
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.style.opacity = '1';

    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.style.opacity = '0';
    }, 1700);
  }

  async function copyLinkToClipboard() {
    const url = location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        showToast('Link copied');
      } else {
        window.prompt('Copy link', url);
      }
    } catch {
      window.prompt('Copy link', url);
    }
  }

  function bindShare(meta) {
    if (!ui.shareBtn) return;

    ui.shareBtn.addEventListener('click', async () => {
      const title = [meta.contentTitle, meta.videoTitle].filter(Boolean).join(' • ') || document.title;
      const text = meta.description || meta.highlight || '';

      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title,
            text,
            url: location.href,
          });
        } catch {
          // ignore cancel/error
        }
        return;
      }

      await copyLinkToClipboard();
    });
  }

  async function loadChannelLogo(channelUrl, channelName) {
    if (!channelUrl) {
      if (ui.channelBox) ui.channelBox.classList.add('is-name-only');
      if (ui.channelLink) ui.channelLink.hidden = true;
      if (ui.channelNameFallback) {
        ui.channelNameFallback.textContent = channelName || '';
        ui.channelNameFallback.hidden = !channelName;
      }
      return;
    }

    try {
      const response = await fetch(channelUrl, { credentials: 'same-origin' });
      if (!response.ok) throw new Error('Channel fetch failed');

      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');

      const logoEl = doc.querySelector(
        '.channel-logo, .pr-channel-logo, .channel-page-logo, img[data-channel-logo]'
      );

      const logoSrc = logoEl
        ? absUrl(logoEl.getAttribute('src') || logoEl.getAttribute('data-src') || '')
        : '';

      if (!logoSrc) throw new Error('Logo not found');

      if (ui.channelLogo) {
        ui.channelLogo.src = logoSrc;
        ui.channelLogo.alt = channelName || 'Channel';
        ui.channelLogo.hidden = false;
      }

      if (ui.channelLink) ui.channelLink.hidden = false;
      if (ui.channelBox) ui.channelBox.classList.remove('is-name-only');
      if (ui.channelNameInline) ui.channelNameInline.hidden = true;
      if (ui.channelNameFallback) ui.channelNameFallback.hidden = true;
    } catch {
      if (ui.channelBox) ui.channelBox.classList.add('is-name-only');
      if (ui.channelLink) ui.channelLink.hidden = true;
      if (ui.channelNameFallback) {
        ui.channelNameFallback.textContent = channelName || '';
        ui.channelNameFallback.hidden = !channelName;
      }
    }
  }

  async function loadContentSections(current) {
    if (!current.primaryLabel) {
      hideSection(ui.navSection);
      hideSection(ui.relatedSection);
      setEmptyState(ui.relatedEmpty, 'No Related Videos Found.', true);
      return;
    }

    const items = await fetchLabelFeed(current.primaryLabel, 50);
    const sorted = items.slice().sort((a, b) => a.published - b.published);

    const canShowNav = current.videoType === 'episode' || current.videoType === 'trailer';
    if (canShowNav) {
      const currentIndex = sorted.findIndex(item => isSameItem(item, current));
      if (currentIndex !== -1) {
        const prevItem = currentIndex > 0 ? sorted[currentIndex - 1] : null;
        const nextItem = currentIndex < sorted.length - 1 ? sorted[currentIndex + 1] : null;

        if (ui.navGrid) {
          ui.navGrid.innerHTML = '';
          ui.navGrid.appendChild(createNavCard(prevItem, 'prev'));
          ui.navGrid.appendChild(createNavCard(nextItem, 'next'));
        }
        showSection(ui.navSection);
      } else {
        hideSection(ui.navSection);
      }
    } else {
      hideSection(ui.navSection);
    }

    const relatedItems = sorted
      .slice()
      .sort((a, b) => b.published - a.published)
      .filter(item => !isSameItem(item, current))
      .slice(0, 5);

    if (ui.relatedList) {
      ui.relatedList.innerHTML = '';
      if (relatedItems.length) {
        relatedItems.forEach(item => ui.relatedList.appendChild(createRelatedCard(item)));
        ui.relatedList.style.display = '';
        setEmptyState(ui.relatedEmpty, 'No Related Videos Found.', false);
      } else {
        ui.relatedList.style.display = 'none';
        setEmptyState(ui.relatedEmpty, 'No Related Videos Found.', true);
      }
    }

    const latestItems = (await fetchLabelFeed('videos', 10))
      .slice()
      .sort((a, b) => b.published - a.published)
      .filter(item => !isSameItem(item, current))
      .slice(0, 10);

    if (ui.latestGrid) {
      ui.latestGrid.innerHTML = '';
      if (latestItems.length) {
        latestItems.forEach(item => ui.latestGrid.appendChild(createLatestCard(item)));
        ui.latestGrid.style.display = '';
        if (ui.latestEmpty) ui.latestEmpty.style.display = 'none';
      } else {
        ui.latestGrid.style.display = 'none';
        if (ui.latestEmpty) {
          ui.latestEmpty.textContent = 'No Latest Videos Found.';
          ui.latestEmpty.style.display = 'block';
        }
      }
    }

    const relatedViewUrl = current.contentUrl || '#';
    if (ui.relatedViewAll) ui.relatedViewAll.href = relatedViewUrl;
  }

  async function loadAdBanner() {
    const ad = await fetchAdBanner('privead1');
    if (!ad || !ad.adImg || !ad.adUrl) {
      hideSection(ui.adSection);
      return;
    }

    if (ui.adCard) ui.adCard.href = ad.adUrl;
    if (ui.adImg) {
      ui.adImg.src = ad.adImg;
      ui.adImg.alt = 'Advertisement';
    }

    showSection(ui.adSection);
  }

  async function init() {
    const current = getCurrentMeta();

    applyCurrentMeta(current);
    bindShare(current);

    if (current.isMusic) {
      pageRoot.classList.add('is-music');
    } else {
      pageRoot.classList.remove('is-music');
    }

    await Promise.allSettled([
      loadChannelLogo(current.channelUrl, current.channelName),
      loadContentSections(current),
      loadAdBanner(),
    ]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
