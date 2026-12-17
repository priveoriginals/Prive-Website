/* =========================================================
   PRIVÉ - SERIES VIEW PAGE JS
   Complete, metadata-driven, arrow-pagination, smooth render
   ========================================================= */

(() => {
  const root = document.querySelector('.pr-content-view');
  const meta = document.getElementById('content-view-meta');
  if (!root || !meta) return;

  /* ---------------------------------------------------------
     SMALL STYLE PATCHES (only to fix page-specific behavior)
  --------------------------------------------------------- */
  const patch = document.createElement('style');
  patch.textContent = `
    .pr-content-view .pr-episode-list,
    .pr-content-view .pr-news-list{
      gap:0 !important;
    }

    .pr-content-view .pr-episode-item,
    .pr-content-view .pr-news-item{
      background:transparent !important;
      border:none !important;
      border-bottom:1px solid rgba(255,255,255,.10) !important;
      border-radius:0 !important;
      padding:12px 0 !important;
      margin:0 !important;
    }

    .pr-content-view .pr-episode-item:last-child,
    .pr-content-view .pr-news-item:last-child{
      border-bottom:none !important;
    }

    /* Episode play icon should appear only on click */
    .pr-content-view .pr-episode-thumb .pr-play-overlay{
      opacity:0 !important;
      transform:scale(.92) !important;
      transition:opacity .18s ease, transform .18s ease !important;
    }

    .pr-content-view .pr-episode-item.is-active .pr-play-overlay{
      opacity:1 !important;
      transform:scale(1) !important;
    }

    /* Duration inside thumbnail (trailers + soundtrack) */
    .pr-content-view .pr-thumb-duration{
      position:absolute;
      right:6px;
      bottom:6px;
      z-index:2;
      padding:3px 6px;
      border-radius:6px;
      background:rgba(0,0,0,.80);
      color:#fff;
      font-size:10px;
      font-weight:700;
      line-height:1;
      letter-spacing:.2px;
    }

    /* 10px corners for trailers / soundtrack / related posters */
    .pr-content-view .pr-trailer-card,
    .pr-content-view .pr-soundtrack-card,
    .pr-content-view .pr-related-card{
      border-radius:10px !important;
      overflow:hidden !important;
    }

    .pr-content-view .pr-trailer-card__thumb,
    .pr-content-view .pr-soundtrack-card__thumb,
    .pr-content-view .pr-related-card__thumb{
      border-radius:10px !important;
      overflow:hidden !important;
    }

    /* News description = 3 lines */
    .pr-content-view .pr-news-desc{
      -webkit-line-clamp:3 !important;
    }

    /* Cast size +2px */
    .pr-content-view .pr-cast-card__name{
      font-size:9px !important;
    }

    .pr-content-view .pr-cast-card__role{
      font-size:7px !important;
    }

    /* Share button icon */
    .pr-content-view .pr-share-btn{
      display:inline-grid;
      place-items:center;
    }

    .pr-content-view .pr-share-btn i{
      font-size:13px;
      line-height:1;
    }

    /* Related content: image only, 5:8 */
    .pr-content-view .pr-related-card__thumb{
      aspect-ratio:5/8 !important;
    }
  `;
  document.head.appendChild(patch);

  /* ---------------------------------------------------------
     HELPERS
  --------------------------------------------------------- */
  const $ = (sel, parent = document) => parent.querySelector(sel);
  const $$ = (sel, parent = document) => Array.from(parent.querySelectorAll(sel));

  const text = (sel, parent = meta) => ($(sel, parent)?.textContent || '').trim();
  const texts = (sel, parent = meta) => $$(sel, parent).map(el => el.textContent.trim()).filter(Boolean);

  const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const isRealUrl = (value) => {
    if (!value) return false;
    const v = String(value).trim();
    return /^(https?:\/\/|\/\/|data:image\/|\/)/i.test(v);
  };

  const normalizeUrl = (value) => {
    if (!value) return '';
    const v = String(value).trim();
    return v.startsWith('//') ? `${location.protocol}${v}` : v;
  };

  const toPath = (value) => {
    if (!value) return '';
    try {
      const u = new URL(value, location.origin);
      return u.pathname.replace(/\/+$/, '');
    } catch (_) {
      return String(value).replace(location.origin, '').replace(/\/+$/, '');
    }
  };

  const samePath = (a, b) => toPath(a) === toPath(b);

  const pickFirst = (...values) => values.find(v => isRealUrl(v)) || '';

  const stripHtml = (html) => {
    const div = document.createElement('div');
    div.innerHTML = html || '';
    return (div.textContent || div.innerText || '').trim();
  };

  const firstImageFromHtml = (html) => {
    const div = document.createElement('div');
    div.innerHTML = html || '';
    const img = div.querySelector('img');
    return img?.getAttribute('src') || img?.src || '';
  };

  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const chunkPageNumbers = (totalPages, currentPage) => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);

    const items = [1];
    let left = Math.max(2, currentPage - 1);
    let right = Math.min(totalPages - 1, currentPage + 1);

    if (currentPage <= 3) {
      left = 2;
      right = 4;
    } else if (currentPage >= totalPages - 2) {
      left = totalPages - 3;
      right = totalPages - 1;
    }

    if (left > 2) items.push('...');
    for (let i = left; i <= right; i++) items.push(i);
    if (right < totalPages - 1) items.push('...');
    items.push(totalPages);
    return items;
  };

  const safeScrollTo = (el) => {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toast = (() => {
    const el = document.getElementById('prToast');
    let timer = null;

    return (message) => {
      if (!el) return;
      el.textContent = message;
      el.classList.add('is-visible');
      clearTimeout(timer);
      timer = setTimeout(() => el.classList.remove('is-visible'), 1700);
    };
  })();

  const fallbackProfile = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 640">
      <defs>
        <linearGradient id="g" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="#111827"/>
          <stop offset="100%" stop-color="#334155"/>
        </linearGradient>
      </defs>
      <rect width="400" height="640" rx="32" fill="url(#g)"/>
      <circle cx="200" cy="230" r="86" fill="#d1d5db"/>
      <path d="M84 590c18-84 77-126 116-126h0c39 0 98 42 116 126" fill="#d1d5db"/>
      <text x="200" y="476" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" fill="#64748b">PROFILE</text>
    </svg>
  `);

  const getPageData = () => window.PRIVE_SERIES_PAGE_DATA || {};

  /* ---------------------------------------------------------
     META PARSING
  --------------------------------------------------------- */
  const pageMeta = {
    pageType: text('.content-type'),
    pageUrl: text('.content-type-url'),
    id: text('.content-id'),
    title: text('.content-title'),
    url: text('.content-url'),
    year: text('.content-year'),
    language: text('.content-language'),
    rating: text('.content-rating'),
    status: text('.content-status'),

    channelName: text('.content-channel-name'),
    channelUrl: text('.content-channel-url'),

    productionHouse: text('.content-production-house'),
    productionHouseUrl: text('.content-production-house-url'),
    producer: text('.content-producer'),
    producerUrl: text('.content-producer-url'),
    writer: text('.content-writer'),
    writerUrl: text('.content-writer-url'),
    lyricist: text('.content-lyricist'),
    lyricistUrl: text('.content-lyricist-url'),

    genres: texts('.content-genre').slice(0, 3),
    banner: text('.content-banner'),
    logo: text('.content-logo'),
    poster: text('.content-poster'),
    highlight: text('.content-highlight'),
    description: $('.content-description', meta)?.textContent.trim() || '',

    episodeLabel: text('.content-episode-label'),
    trailerLabel: text('.content-trailer-label'),
    musicLabel: text('.content-music-label'),
    newsLabel: text('.content-news-label'),
    trailerUrl: text('.content-trailer-url'),

    currentSeason: text('.content-current-season'),
    seasons: $$('.content-season', meta).map(el => ({
      number: text('.season-number', el),
      name: text('.season-name', el),
      url: text('.season-url', el)
    })).filter(s => s.name || s.url)
  };

  window.PRIVE_SERIES_META = pageMeta;

  document.title = pageMeta.title ? `${pageMeta.title} | ${document.title.split('|').slice(-1)[0]?.trim() || document.title}` : document.title;

  const contentCastSeed = $$('.content-cast-member', meta).map(el => ({
    id: text('.cc-id', el),
    name: text('.cc-name', el),
    role: text('.cc-role', el),
    priority: Number(text('.cc-priority', el) || 0),
    photo: text('.cc-photo', el)
  })).filter(x => x.id || x.name);

  const contentCrewSeed = $$('.content-crew-member', meta).map(el => ({
    id: text('.cc-id', el),
    name: text('.cc-name', el),
    role: text('.cc-role', el),
    priority: Number(text('.cc-priority', el) || 0),
    photo: text('.cc-photo', el)
  })).filter(x => x.id || x.name);

  const contentSeedMembers = [...contentCastSeed, ...contentCrewSeed];

  /* ---------------------------------------------------------
     DOM NODES
  --------------------------------------------------------- */
  const heroBanner = document.getElementById('prHeroBanner');
  const heroLogo = document.getElementById('prHeroLogo');
  const watchTrailerBtn = document.getElementById('prWatchTrailerBtn');
  const shareBtn = document.getElementById('prShareBtn');

  const aboutText = document.getElementById('prAboutText');
  const aboutToggle = document.getElementById('prAboutToggle');
  const creditsList = document.getElementById('prCreditsList');

  const seasonTrack = document.getElementById('prSeasonMenuTrack');
  const seasonSection = document.getElementById('prSeasonMenuSection');

  const episodesSection = document.getElementById('prEpisodesSection');
  const trailersSection = document.getElementById('prTrailersSection');
  const soundtrackSection = document.getElementById('prSoundtrackSection');
  const castSection = document.getElementById('prCastSection');
  const newsSection = document.getElementById('prNewsSection');
  const relatedSection = document.getElementById('prRelatedSection');

  const episodesList = document.getElementById('prEpisodesList');
  const trailersGrid = document.getElementById('prTrailersGrid');
  const soundtrackTrack = document.getElementById('prSoundtrackTrack');
  const castTrack = document.getElementById('prCastTrack');
  const newsList = document.getElementById('prNewsList');
  const relatedTrack = document.getElementById('prRelatedTrack');

  const epPrev = document.getElementById('prEpPrev');
  const epNext = document.getElementById('prEpNext');
  const trPrev = document.getElementById('prTrPrev');
  const trNext = document.getElementById('prTrNext');
  const stPrev = document.getElementById('prStPrev');
  const stNext = document.getElementById('prStNext');
  const ccPrev = document.getElementById('prCcPrev');
  const ccNext = document.getElementById('prCcNext');
  const newsPrev = document.getElementById('prNewsPrev');
  const newsNext = document.getElementById('prNewsNext');

  const yearEl = document.getElementById('prHeroYear');
  const genresEl = document.getElementById('prHeroGenres');
  const ratingEl = document.getElementById('prHeroRating');
  const totalEl = document.getElementById('prHeroTotalEpisodes');

  /* ---------------------------------------------------------
     HERO
  --------------------------------------------------------- */
  if (heroBanner) {
    const banner = normalizeUrl(pageMeta.banner);
    if (isRealUrl(banner)) {
      heroBanner.src = banner;
      heroBanner.alt = pageMeta.title || 'Banner';
    } else {
      heroBanner.style.display = 'none';
    }
  }

  if (heroLogo) {
    const logo = normalizeUrl(pageMeta.logo);
    if (isRealUrl(logo)) {
      heroLogo.src = logo;
      heroLogo.alt = pageMeta.title || 'Logo';
    } else {
      heroLogo.style.display = 'none';
    }
  }

  if (watchTrailerBtn) {
    const trailerUrl = normalizeUrl(pageMeta.trailerUrl);
    if (isRealUrl(trailerUrl)) {
      watchTrailerBtn.href = trailerUrl;
    } else {
      watchTrailerBtn.classList.add('pr-is-hidden');
    }
  }

  if (shareBtn) {
    shareBtn.innerHTML = '<i class="fa-solid fa-share-nodes" aria-hidden="true"></i>';
    shareBtn.setAttribute('aria-label', 'Share page');
    shareBtn.addEventListener('click', async () => {
      const payload = {
        title: pageMeta.title || document.title,
        text: pageMeta.highlight || pageMeta.description || document.title,
        url: location.href
      };

      try {
        if (navigator.share) {
          await navigator.share(payload);
          return;
        }

        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(location.href);
          toast('Link copied.');
          return;
        }

        const ta = document.createElement('textarea');
        ta.value = location.href;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        toast('Link copied.');
      } catch (err) {
        try {
          await navigator.clipboard?.writeText(location.href);
          toast('Link copied.');
        } catch (_) {
          toast('Share not available on this device.');
        }
      }
    });
  }

  if (yearEl) yearEl.textContent = pageMeta.year || '';

  if (genresEl) {
    genresEl.textContent = pageMeta.genres.join(', ');
    if (!pageMeta.genres.length) genresEl.parentElement?.classList.add('pr-is-hidden');
  }

  if (ratingEl) {
    ratingEl.textContent = pageMeta.rating ? `Rating ${pageMeta.rating}` : '';
    if (!pageMeta.rating) ratingEl.parentElement?.classList.add('pr-is-hidden');
  }

  if (totalEl) totalEl.textContent = '';

  /* ---------------------------------------------------------
     ABOUT
  --------------------------------------------------------- */
  if (aboutText) {
    aboutText.textContent = pageMeta.description || '';
    if (!pageMeta.description) {
      aboutText.parentElement?.classList.add('pr-is-hidden');
    } else if (aboutToggle) {
      if (pageMeta.description.length <= 180) {
        aboutToggle.classList.add('pr-is-hidden');
      } else {
        aboutToggle.addEventListener('click', () => {
          aboutText.classList.toggle('pr-is-expanded');
          aboutToggle.textContent = aboutText.classList.contains('pr-is-expanded') ? 'Read Less' : 'Read More';
        });
      }
    }
  }

  /* ---------------------------------------------------------
     CREDITS
     - channel and production house can be linked
     - about section cast only names, no roles
  --------------------------------------------------------- */
  if (creditsList) {
    const rows = [];

    if (pageMeta.channelName) {
      rows.push({
        label: 'Channel',
        value: pageMeta.channelUrl
          ? `<a href="${escapeHtml(pageMeta.channelUrl)}" target="_blank" rel="noopener">${escapeHtml(pageMeta.channelName)}</a>`
          : escapeHtml(pageMeta.channelName)
      });
    }

    if (pageMeta.productionHouse) {
      rows.push({
        label: 'Production House',
        value: pageMeta.productionHouseUrl
          ? `<a href="${escapeHtml(pageMeta.productionHouseUrl)}" target="_blank" rel="noopener">${escapeHtml(pageMeta.productionHouse)}</a>`
          : escapeHtml(pageMeta.productionHouse)
      });
    }

    if (pageMeta.producer) {
      rows.push({
        label: 'Producer',
        value: pageMeta.producerUrl
          ? `<a href="${escapeHtml(pageMeta.producerUrl)}" target="_blank" rel="noopener">${escapeHtml(pageMeta.producer)}</a>`
          : escapeHtml(pageMeta.producer)
      });
    }

    if (pageMeta.writer) {
      rows.push({
        label: 'Writer',
        value: pageMeta.writerUrl
          ? `<a href="${escapeHtml(pageMeta.writerUrl)}" target="_blank" rel="noopener">${escapeHtml(pageMeta.writer)}</a>`
          : escapeHtml(pageMeta.writer)
      });
    }

    if (pageMeta.lyricist) {
      rows.push({
        label: 'Lyricist',
        value: pageMeta.lyricistUrl
          ? `<a href="${escapeHtml(pageMeta.lyricistUrl)}" target="_blank" rel="noopener">${escapeHtml(pageMeta.lyricist)}</a>`
          : escapeHtml(pageMeta.lyricist)
      });
    }

    const castNames = contentSeedMembers.map(x => x.name).filter(Boolean).slice(0, 4);
    if (castNames.length) {
      const castHtml = castNames.map(n => escapeHtml(n)).join(', ');
      rows.push({
        label: 'Cast',
        value: `${castHtml}${contentSeedMembers.length > 4 ? ` <a href="#prCastSection" class="pr-viewmore-link" id="prCastViewMore">View More</a>` : ''}`
      });
    }

    creditsList.innerHTML = rows.map(item => `
      <div class="pr-credit-row">
        <span class="pr-credit-row__label">${escapeHtml(item.label)}:</span>
        <span class="pr-credit-row__value">${item.value}</span>
      </div>
    `).join('');

    const viewMore = document.getElementById('prCastViewMore');
    if (viewMore) {
      viewMore.addEventListener('click', (e) => {
        e.preventDefault();
        if (castSection) {
          safeScrollTo(castSection);
          castSection.classList.remove('pr-glow');
          void castSection.offsetWidth;
          castSection.classList.add('pr-glow');
          setTimeout(() => castSection.classList.remove('pr-glow'), 1800);
        }
      });
    }
  }

  /* ---------------------------------------------------------
     FEED PARSING
  --------------------------------------------------------- */
  const entryLink = (entry) => entry?.link?.find(l => l.rel === 'alternate')?.href || '';
  const entryPublished = (entry) => entry?.published?.$t || '';
  const entryUpdated = (entry) => entry?.updated?.$t || '';
  const entryContentHtml = (entry) => entry?.content?.$t || entry?.summary?.$t || '';

  const parseMetaFromContent = (html) => {
    const temp = document.createElement('div');
    temp.innerHTML = html || '';

    const get = (sel) => (temp.querySelector(sel)?.textContent || '').trim();
    const getAll = (sel) => $$(sel, temp).map(el => el.textContent.trim()).filter(Boolean);

    return {
      video: {
        thumbnail: get('.video-thumbnail'),
        title: get('.video-title'),
        description: get('.video-description'),
        duration: get('.video-duration')
      },
      news: {
        thumbnail: get('.news-thumb') || get('.news-image'),
        shortDesc: get('.news-short-desc'),
        badge: get('.news-badge'),
        category: get('.news-category')
      },
      cc: {
        id: get('.cc-id'),
        name: get('.cc-name'),
        role: get('.cc-role'),
        priority: Number(get('.cc-priority') || 0),
        photo: get('.cc-photo'),
        ai: /yes/i.test(get('.cc-ai'))
      },
      content: {
        id: get('.content-id'),
        type: get('.content-type'),
        title: get('.content-title'),
        year: get('.content-year'),
        rating: get('.content-rating'),
        language: get('.content-language'),
        status: get('.content-status'),
        highlight: get('.content-highlight'),
        description: get('.content-description'),
        banner: get('.content-banner'),
        logo: get('.content-logo'),
        poster: get('.content-poster'),
        episodeLabel: get('.content-episode-label'),
        trailerLabel: get('.content-trailer-label'),
        musicLabel: get('.content-music-label'),
        newsLabel: get('.content-news-label'),
        trailerUrl: get('.content-trailer-url'),
        currentSeason: get('.content-current-season'),
        genres: getAll('.content-genre'),
        seasons: $$('.content-season', temp).map(el => ({
          number: (el.querySelector('.season-number')?.textContent || '').trim(),
          name: (el.querySelector('.season-name')?.textContent || '').trim(),
          url: (el.querySelector('.season-url')?.textContent || '').trim()
        })).filter(s => s.name || s.url),
        castMembers: $$('.content-cast-member', temp).map(el => ({
          id: (el.querySelector('.cc-id')?.textContent || '').trim(),
          name: (el.querySelector('.cc-name')?.textContent || '').trim(),
          role: (el.querySelector('.cc-role')?.textContent || '').trim(),
          priority: Number((el.querySelector('.cc-priority')?.textContent || '0').trim() || 0),
          photo: (el.querySelector('.cc-photo')?.textContent || '').trim()
        })).filter(x => x.id || x.name),
        crewMembers: $$('.content-crew-member', temp).map(el => ({
          id: (el.querySelector('.cc-id')?.textContent || '').trim(),
          name: (el.querySelector('.cc-name')?.textContent || '').trim(),
          role: (el.querySelector('.cc-role')?.textContent || '').trim(),
          priority: Number((el.querySelector('.cc-priority')?.textContent || '0').trim() || 0),
          photo: (el.querySelector('.cc-photo')?.textContent || '').trim()
        })).filter(x => x.id || x.name)
      }
    };
  };

  const parseEntry = (entry) => {
    const html = entryContentHtml(entry);
    const parsed = parseMetaFromContent(html);
    const title = parsed.video.title || parsed.news.shortDesc || parsed.content.title || entry?.title?.$t || '';
    const url = entryLink(entry);
    const firstImage = firstImageFromHtml(html);

    return {
      title: entry?.title?.$t || title,
      url,
      published: entryPublished(entry),
      updated: entryUpdated(entry),
      html,
      summary: stripHtml(entry?.summary?.$t || ''),
      image: firstImage,
      video: parsed.video,
      news: parsed.news,
      cc: parsed.cc,
      content: parsed.content,
      categories: (entry?.category || []).map(c => c.term).filter(Boolean),
      raw: entry
    };
  };

  const fetchJSON = async (url) => {
    const res = await fetch(url, { credentials: 'same-origin' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  };

  const fetchLabelPosts = async (label, maxPages = 200, pageSize = 100) => {
    if (!label) return [];
    const cacheKey = `prive-feed:${label}`;
    window.PRIVE_FEED_CACHE = window.PRIVE_FEED_CACHE || {};
    if (window.PRIVE_FEED_CACHE[cacheKey]) return window.PRIVE_FEED_CACHE[cacheKey];

    const collected = [];
    let startIndex = 1;

    for (let page = 0; page < maxPages; page++) {
      const feedUrl = `${location.origin}/feeds/posts/default/-/${encodeURIComponent(label)}?alt=json&start-index=${startIndex}&max-results=${pageSize}`;
      let json;
      try {
        json = await fetchJSON(feedUrl);
      } catch (e) {
        break;
      }

      const entries = json?.feed?.entry || [];
      if (!entries.length) break;

      collected.push(...entries.map(parseEntry));

      if (entries.length < pageSize) break;
      startIndex += pageSize;
    }

    window.PRIVE_FEED_CACHE[cacheKey] = collected;
    return collected;
  };

  /* ---------------------------------------------------------
     PRESET DATA SUPPORT (optional)
  --------------------------------------------------------- */
  const pageData = getPageData();
  const getPreset = (key) => Array.isArray(pageData?.[key]) ? pageData[key] : [];

  /* ---------------------------------------------------------
     SEASON MENU
  --------------------------------------------------------- */
  const buildSeasonMenu = () => {
    if (!seasonTrack || !seasonSection) return;

    const seasons = pageMeta.seasons || [];
    if (seasons.length <= 1) {
      seasonSection.classList.add('pr-is-hidden');
      return;
    }

    const currentUrl = location.pathname.replace(/\/+$/, '');
    const activeByUrl = seasons.findIndex(s => {
      const u = toPath(s.url);
      return u && u === currentUrl;
    });

    let activeIndex = Number(pageMeta.currentSeason || 0) - 1;
    if (!Number.isFinite(activeIndex) || activeIndex < 0) {
      activeIndex = activeByUrl >= 0 ? activeByUrl : 0;
    }
    activeIndex = Math.max(0, Math.min(activeIndex, seasons.length - 1));

    seasonTrack.innerHTML = seasons.map((s, idx) => `
      <a class="pr-season-btn ${idx === activeIndex ? 'is-active' : ''}" href="${escapeHtml(s.url || '#')}" data-season-index="${idx}">
        ${escapeHtml(s.name || `Season ${String(s.number || idx + 1).padStart(2, '0')}`)}
      </a>
    `).join('');

    const activeBtn = seasonTrack.querySelector('.pr-season-btn.is-active');
    if (activeBtn) {
      requestAnimationFrame(() => {
        try {
          activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        } catch (_) {}
      });
    }
  };

  buildSeasonMenu();

  /* ---------------------------------------------------------
     GENERIC RENDER HELPERS
  --------------------------------------------------------- */
  const bindItemInteractions = (container = document) => {
    $$('.pr-episode-item, .pr-trailer-card, .pr-soundtrack-card, .pr-cast-card, .pr-news-item, .pr-related-card', container).forEach(el => {
      if (el.dataset.bound === '1') return;
      el.dataset.bound = '1';

      el.addEventListener('click', (e) => {
        el.classList.add('is-active');
        clearTimeout(el._activeTimer);
        el._activeTimer = setTimeout(() => el.classList.remove('is-active'), 240);

        // Episodes: show play icon only on click, then navigate
        if (el.classList.contains('pr-episode-item')) {
          const href = el.getAttribute('href');
          if (href && href !== '#') {
            e.preventDefault();
            setTimeout(() => {
              location.href = href;
            }, 160);
          }
        }
      }, { passive: false });
    });
  };

  const hideIfEmpty = (section, container) => {
    if (!section || !container) return;
    if (!container.children.length) section.classList.add('pr-is-hidden');
  };

  const animateReplace = (container, html, direction = 'left') => {
    if (!container) return;

    const outX = direction === 'left' ? '-18px' : '18px';
    const inX = direction === 'left' ? '18px' : '-18px';

    if (!container.innerHTML) {
      container.innerHTML = html;
      bindItemInteractions(container);
      return;
    }

    container.style.transition = 'transform .24s ease, opacity .24s ease';
    container.style.transform = `translateX(${outX})`;
    container.style.opacity = '0';

    window.setTimeout(() => {
      container.innerHTML = html;
      bindItemInteractions(container);

      container.style.transition = 'none';
      container.style.transform = `translateX(${inX})`;
      container.style.opacity = '0';

      requestAnimationFrame(() => {
        container.style.transition = 'transform .24s ease, opacity .24s ease';
        container.style.transform = 'translateX(0)';
        container.style.opacity = '1';
      });
    }, 150);
  };

  const createArrowPager = ({
    items = [],
    pageSize = 5,
    container,
    prevBtn,
    nextBtn,
    sectionEl,
    itemRenderer,
    animateDirection = 'left',
    onEmpty
  }) => {
    if (!container || !prevBtn || !nextBtn || !sectionEl) return;

    if (!Array.isArray(items) || !items.length) {
      sectionEl.classList.add('pr-is-hidden');
      if (typeof onEmpty === 'function') onEmpty();
      return;
    }

    let currentPage = 1;
    const totalPages = Math.max(1, Math.ceil(items.length / pageSize));

    const render = (direction = animateDirection) => {
      const start = (currentPage - 1) * pageSize;
      const slice = items.slice(start, start + pageSize);
      const html = slice.map(itemRenderer).join('');

      animateReplace(container, html, direction);
      prevBtn.disabled = currentPage === 1;
      nextBtn.disabled = currentPage === totalPages;

      safeScrollTo(sectionEl);
    };

    prevBtn.addEventListener('click', () => {
      if (currentPage <= 1) return;
      currentPage--;
      render('right');
    });

    nextBtn.addEventListener('click', () => {
      if (currentPage >= totalPages) return;
      currentPage++;
      render('left');
    });

    render('left');
  };

  /* ---------------------------------------------------------
     BUILD ITEM MARKUP
  --------------------------------------------------------- */
  const buildEpisodeItem = (item) => `
    <a class="pr-episode-item" href="${escapeHtml(item.url || '#')}" aria-label="${escapeHtml(item.title || 'Episode')}">
      <div class="pr-episode-thumb">
        <img src="${escapeHtml(item.thumbnail || item.image || '')}" alt="${escapeHtml(item.title || '')}" loading="lazy">
        <span class="pr-play-overlay">▶</span>
        <span class="pr-video-duration">${escapeHtml(item.duration || '')}</span>
      </div>
      <div class="pr-episode-body">
        <div class="pr-episode-title">${escapeHtml(item.title || '')}</div>
        <div class="pr-episode-desc">${escapeHtml(item.description || item.summary || '')}</div>
      </div>
    </a>
  `;

  const buildTrailerCard = (item) => `
    <a class="pr-trailer-card" href="${escapeHtml(item.url || '#')}" aria-label="${escapeHtml(item.title || 'Video')}">
      <div class="pr-trailer-card__thumb">
        <img src="${escapeHtml(item.thumbnail || item.image || '')}" alt="${escapeHtml(item.title || '')}" loading="lazy">
        <span class="pr-trailer-card__play">▶</span>
        <span class="pr-thumb-duration">${escapeHtml(item.duration || '')}</span>
      </div>
      <div class="pr-trailer-card__body">
        <div class="pr-trailer-card__title">${escapeHtml(item.title || '')}</div>
      </div>
    </a>
  `;

  const buildSoundtrackCard = (item) => `
    <a class="pr-soundtrack-card" href="${escapeHtml(item.url || '#')}" aria-label="${escapeHtml(item.title || 'Soundtrack')}">
      <div class="pr-soundtrack-card__thumb">
        <img src="${escapeHtml(item.thumbnail || item.image || '')}" alt="${escapeHtml(item.title || '')}" loading="lazy">
        <span class="pr-soundtrack-card__play">▶</span>
        <span class="pr-thumb-duration">${escapeHtml(item.duration || '')}</span>
      </div>
      <div class="pr-soundtrack-card__body">
        <div class="pr-soundtrack-card__title">${escapeHtml(item.title || '')}</div>
      </div>
    </a>
  `;

  const buildCastCard = (item) => `
    <a class="pr-cast-card" href="${escapeHtml(item.url || '#')}" aria-label="${escapeHtml(item.name || 'Cast')}">
      <img class="pr-cast-card__img" src="${escapeHtml(item.photo || fallbackProfile)}" alt="${escapeHtml(item.name || '')}" loading="lazy">
      <div class="pr-cast-card__fade"></div>
      ${item.ai ? `<div class="pr-cast-card__ai">Ai</div>` : ''}
      <div class="pr-cast-card__body">
        <div class="pr-cast-card__name">${escapeHtml(item.name || '')}</div>
        <div class="pr-cast-card__role">${escapeHtml(item.role || '')}</div>
      </div>
    </a>
  `;

  const buildNewsItem = (item) => `
    <a class="pr-news-item" href="${escapeHtml(item.url || '#')}" aria-label="${escapeHtml(item.title || 'News')}">
      <div class="pr-news-thumb">
        <img src="${escapeHtml(item.thumbnail || item.image || '')}" alt="${escapeHtml(item.title || '')}" loading="lazy">
        ${item.badge ? `<span class="pr-news-badge">${escapeHtml(item.badge)}</span>` : ''}
      </div>
      <div class="pr-news-body">
        <div class="pr-news-title">${escapeHtml(item.title || '')}</div>
        <div class="pr-news-desc">${escapeHtml(item.description || item.shortDesc || item.summary || '')}</div>
        <div class="pr-news-meta">
          <span class="pr-news-meta__category">${escapeHtml(item.category || '')}</span>
          <span>${escapeHtml(item.date || '')}</span>
          <span>${escapeHtml(item.time || '')}</span>
        </div>
      </div>
    </a>
  `;

  const buildRelatedCard = (item) => `
    <a class="pr-related-card" href="${escapeHtml(item.url || '#')}" aria-label="${escapeHtml(item.title || 'Related content')}">
      <div class="pr-related-card__thumb">
        <img src="${escapeHtml(item.thumbnail || item.image || '')}" alt="${escapeHtml(item.title || '')}" loading="lazy">
      </div>
    </a>
  `;

  /* ---------------------------------------------------------
     CAST / CREW MATCHING
     - Search and match by cc-id from label "castcrew"
     - Link comes from actual matched post permalink
     - AI badge from castcrew post cc-ai
     - Image fallback: content seed -> matched post -> default profile
  --------------------------------------------------------- */
  const matchCastCrew = (castcrewPosts) => {
    const postMap = new Map();

    castcrewPosts.forEach(post => {
      const id = (post.cc.id || post.content.id || '').toLowerCase();
      if (!id) return;
      postMap.set(id, post);
    });

    const seedList = [...contentCastSeed, ...contentCrewSeed]
      .sort((a, b) => (b.priority || 0) - (a.priority || 0));

    return seedList.map(seed => {
      const matched = postMap.get((seed.id || '').toLowerCase()) || null;

      const seedPhoto = isRealUrl(seed.photo) ? seed.photo : '';
      const matchedPhoto = matched
        ? (matched.cc.photo || matched.content.poster || matched.content.banner || matched.image || '')
        : '';

      const photo = pickFirst(seedPhoto, matchedPhoto) || fallbackProfile;

      return {
        id: seed.id,
        name: seed.name || matched?.cc?.name || '',
        role: seed.role || matched?.cc?.role || '',
        priority: seed.priority || matched?.cc?.priority || 0,
        photo,
        url: matched?.url || '',
        ai: !!matched?.cc?.ai
      };
    }).filter(x => x.name || x.id);
  };

  /* ---------------------------------------------------------
     LOAD DATA (preset if present, else fetch from feeds)
  --------------------------------------------------------- */
  const labelPromises = {
    episodes: getPreset('episodes').length ? Promise.resolve(getPreset('episodes')) : fetchLabelPosts(pageMeta.episodeLabel),
    trailers: getPreset('trailers').length ? Promise.resolve(getPreset('trailers')) : fetchLabelPosts(pageMeta.trailerLabel),
    soundtrack: getPreset('soundtrack').length ? Promise.resolve(getPreset('soundtrack')) : fetchLabelPosts(pageMeta.musicLabel),
    news: getPreset('news').length ? Promise.resolve(getPreset('news')) : fetchLabelPosts(pageMeta.newsLabel),
    castcrew: getPreset('castCrew').length ? Promise.resolve(getPreset('castCrew')) : fetchLabelPosts('castcrew'),
    series: getPreset('series').length ? Promise.resolve(getPreset('series')) : fetchLabelPosts('series'),
    movies: getPreset('movies').length ? Promise.resolve(getPreset('movies')) : fetchLabelPosts('movies')
  };

  Promise.allSettled([
    labelPromises.episodes,
    labelPromises.trailers,
    labelPromises.soundtrack,
    labelPromises.news,
    labelPromises.castcrew,
    labelPromises.series,
    labelPromises.movies
  ]).then(results => {
    const episodesRaw = results[0].status === 'fulfilled' ? results[0].value : [];
    const trailersRaw = results[1].status === 'fulfilled' ? results[1].value : [];
    const soundtrackRaw = results[2].status === 'fulfilled' ? results[2].value : [];
    const newsRaw = results[3].status === 'fulfilled' ? results[3].value : [];
    const castcrewRaw = results[4].status === 'fulfilled' ? results[4].value : [];
    const seriesRaw = results[5].status === 'fulfilled' ? results[5].value : [];
    const moviesRaw = results[6].status === 'fulfilled' ? results[6].value : [];

    const currentPath = toPath(pageMeta.url || location.pathname);

    const episodes = (episodesRaw || [])
      .filter(item => !samePath(item.url, currentPath))
      .map(item => ({
        ...item,
        title: item.video?.title || item.title,
        thumbnail: pickFirst(item.video?.thumbnail, item.content?.poster, item.image),
        description: item.video?.description || item.summary || '',
        duration: item.video?.duration || '',
        url: item.url
      }));

    const trailers = (trailersRaw || [])
      .filter(item => !samePath(item.url, currentPath))
      .map(item => ({
        ...item,
        title: item.video?.title || item.title,
        thumbnail: pickFirst(item.video?.thumbnail, item.content?.banner, item.image),
        duration: item.video?.duration || '',
        url: item.url
      }));

    const soundtrack = (soundtrackRaw || [])
      .filter(item => !samePath(item.url, currentPath))
      .map(item => ({
        ...item,
        title: item.video?.title || item.title,
        thumbnail: pickFirst(item.video?.thumbnail, item.content?.poster, item.image),
        duration: item.video?.duration || '',
        url: item.url
      }));

    const news = (newsRaw || [])
      .filter(item => !samePath(item.url, currentPath))
      .map(item => ({
        ...item,
        title: item.title || item.news?.title || '',
        thumbnail: pickFirst(item.news?.thumbnail, item.news?.image, item.image),
        description: item.news?.shortDesc || item.summary || '',
        badge: item.news?.badge || '',
        category: item.news?.category || '',
        date: item.published ? new Date(item.published).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        }) : '',
        time: item.published ? new Date(item.published).toLocaleTimeString('en-GB', {
          hour: '2-digit',
          minute: '2-digit'
        }) : '',
        url: item.url
      }));

    const castcrew = matchCastCrew(castcrewRaw || []);

    const seriesCandidates = (seriesRaw || [])
      .filter(item => !samePath(item.url, currentPath))
      .map(item => ({
        ...item,
        label: 'series',
        metaGenres: item.content?.genres || []
      }));

    const movieCandidates = (moviesRaw || [])
      .filter(item => !samePath(item.url, currentPath))
      .map(item => ({
        ...item,
        label: 'movies',
        metaGenres: item.content?.genres || []
      }));

    /* ---------------------------------------------------------
       EMPTY SECTION HIDE
    --------------------------------------------------------- */
    if (!episodes.length) episodesSection?.classList.add('pr-is-hidden');
    if (!trailers.length) trailersSection?.classList.add('pr-is-hidden');
    if (!soundtrack.length) soundtrackSection?.classList.add('pr-is-hidden');
    if (!castcrew.length) castSection?.classList.add('pr-is-hidden');
    if (!news.length) newsSection?.classList.add('pr-is-hidden');

    /* ---------------------------------------------------------
       RENDER EPISODES
       - Arrow pagination only
       - 5 items per page
       - click shows play icon and then navigates
    --------------------------------------------------------- */
    createArrowPager({
      items: episodes,
      pageSize: 5,
      container: episodesList,
      prevBtn: epPrev,
      nextBtn: epNext,
      sectionEl: episodesSection,
      itemRenderer: buildEpisodeItem
    });

    /* ---------------------------------------------------------
       RENDER TRAILERS
       - Arrow pagination only
       - 4 items per page
       - duration inside thumb bottom-right
    --------------------------------------------------------- */
    createArrowPager({
      items: trailers,
      pageSize: 4,
      container: trailersGrid,
      prevBtn: trPrev,
      nextBtn: trNext,
      sectionEl: trailersSection,
      itemRenderer: buildTrailerCard
    });

    /* ---------------------------------------------------------
       RENDER SOUNDTRACK
       - Arrow pagination only
       - 4 items per page
       - duration inside thumb bottom-right
    --------------------------------------------------------- */
    createArrowPager({
      items: soundtrack,
      pageSize: 4,
      container: soundtrackTrack,
      prevBtn: stPrev,
      nextBtn: stNext,
      sectionEl: soundtrackSection,
      itemRenderer: buildSoundtrackCard
    });

    /* ---------------------------------------------------------
       RENDER CAST & CREW
       - Arrow pagination only
       - 4 items per page
       - cc-ai badge from matched castcrew post
       - link from matched castcrew post permalink
    --------------------------------------------------------- */
    createArrowPager({
      items: castcrew,
      pageSize: 4,
      container: castTrack,
      prevBtn: ccPrev,
      nextBtn: ccNext,
      sectionEl: castSection,
      itemRenderer: buildCastCard
    });

    /* ---------------------------------------------------------
       RENDER NEWS
       - Arrow pagination only
       - 5 items per page
       - 3-line description
       - one-line divider style
    --------------------------------------------------------- */
    createArrowPager({
      items: news,
      pageSize: 5,
      container: newsList,
      prevBtn: newsPrev,
      nextBtn: newsNext,
      sectionEl: newsSection,
      itemRenderer: buildNewsItem
    });

    /* ---------------------------------------------------------
       RELATED CONTENT
       - Image only, no title / no genre
       - 12 total items
       - weighted by first 3 genres
       - mix series + movies with 3:1 pattern
       - displayed as a horizontal poster strip
    --------------------------------------------------------- */
    const currentGenres = (pageMeta.genres || []).filter(Boolean);
    const weightedGenres = currentGenres.length
      ? currentGenres.flatMap((g, i) => (i < 3 ? [g, g, g] : [g]))
      : [];

    const currentId = (pageMeta.id || '').toLowerCase();

    const normalizeCandidate = (item) => ({
      key: `${(item.content?.id || item.title || item.url || '').toLowerCase()}`,
      id: (item.content?.id || '').toLowerCase(),
      title: item.title || item.content?.title || '',
      url: item.url,
      thumbnail: pickFirst(item.content?.poster, item.content?.banner, item.content?.logo, item.image),
      label: item.label,
      genres: (item.content?.genres || item.metaGenres || item.categories || []).filter(Boolean),
      meta: item.content?.year ? `${item.content.year} • ${(item.content?.genres || []).slice(0, 2).join(' • ')}` : ''
    });

    const seriesPool = shuffle(seriesCandidates.map(normalizeCandidate))
      .filter(item => item.key && item.key !== currentId && !samePath(item.url, currentPath));

    const moviePool = shuffle(movieCandidates.map(normalizeCandidate))
      .filter(item => item.key && item.key !== currentId && !samePath(item.url, currentPath));

    const related = [];
    const used = new Set();

    const pickFromPool = (pool, genre) => {
      const withGenre = pool.filter(item => !used.has(item.key) && (!genre || item.genres.includes(genre)));
      if (withGenre.length) return withGenre[(Math.random() * withGenre.length) | 0];
      const fallback = pool.filter(item => !used.has(item.key));
      if (fallback.length) return fallback[(Math.random() * fallback.length) | 0];
      return null;
    };

    const slotPattern = ['series', 'series', 'series', 'movies'];
    let slotIndex = 0;
    let genreIndex = 0;

    while (related.length < 12 && (seriesPool.length || moviePool.length)) {
      const slotLabel = slotPattern[slotIndex % slotPattern.length];
      const genre = weightedGenres.length ? weightedGenres[genreIndex % weightedGenres.length] : '';

      let chosen = slotLabel === 'series'
        ? pickFromPool(seriesPool, genre)
        : pickFromPool(moviePool, genre);

      if (!chosen) {
        chosen = slotLabel === 'series'
          ? pickFromPool(seriesPool, '')
          : pickFromPool(moviePool, '');
      }

      if (!chosen) {
        chosen = pickFromPool([...seriesPool, ...moviePool], '');
      }

      if (chosen) {
        used.add(chosen.key);
        related.push(chosen);
      }

      slotIndex++;
      if (slotIndex % slotPattern.length === 0) genreIndex++;
      if (genreIndex > 1000) break;
    }

    if (!related.length) {
      relatedSection?.classList.add('pr-is-hidden');
    } else {
      relatedTrack.innerHTML = related.slice(0, 12).map(buildRelatedCard).join('');
      bindItemInteractions(relatedTrack);
    }

    /* ---------------------------------------------------------
       FINAL HIDE SAFETY
    --------------------------------------------------------- */
    hideIfEmpty(episodesSection, episodesList);
    hideIfEmpty(trailersSection, trailersGrid);
    hideIfEmpty(soundtrackSection, soundtrackTrack);
    hideIfEmpty(castSection, castTrack);
    hideIfEmpty(newsSection, newsList);
    hideIfEmpty(relatedSection, relatedTrack);

    /* ---------------------------------------------------------
       SEASON BUTTON LINKS
    --------------------------------------------------------- */
    $$('.pr-season-btn', seasonTrack || document).forEach(btn => {
      btn.addEventListener('click', () => {
        // Native anchor navigation handles the season switch.
      });
    });
  });
})();
