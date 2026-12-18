
(() => {
  const root = document.querySelector('.pr-movie-view');
  const meta = document.getElementById('movie-view-meta');
  if (!root || !meta) return;

  /* ---------------------------------------------------------
     BROWSER SCROLL SAFETY
  --------------------------------------------------------- */
  try {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  } catch (_) {}

  if (location.hash) {
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (_) {}
  }

  /* ---------------------------------------------------------
     HELPERS
  --------------------------------------------------------- */
  const $ = (sel, parent = document) => parent.querySelector(sel);
  const $$ = (sel, parent = document) => Array.from(parent.querySelectorAll(sel));

  const text = (sel, parent = meta) => ($(sel, parent)?.textContent || '').trim();
  const texts = (sel, parent = meta) => $$(sel, parent).map(el => el.textContent.trim()).filter(Boolean);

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

  const slugify = (value) => String(value || '')
    .toLowerCase()
    .replace(/https?:\/\/[^/]+/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .replace(/^_+|_+$/g, '');

  const pickFirst = (...values) => values.find(v => isRealUrl(v)) || '';

  const uniqueBy = (arr, keyFn) => {
    const seen = new Set();
    return arr.filter(item => {
      const key = keyFn(item);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const parseYouTubeId = (value) => {
    if (!value) return '';
    const raw = String(value).trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;

    const patterns = [
      /youtu\.be\/([a-zA-Z0-9_-]{11})/i,
      /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/i,
      /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/i,
      /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/i
    ];

    for (const re of patterns) {
      const m = raw.match(re);
      if (m?.[1]) return m[1];
    }

    return '';
  };

  const buildYouTubeEmbed = (value) => {
    const id = parseYouTubeId(value);
    if (!id) return '';
    return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1&controls=1&iv_load_policy=3`;
  };

  const smoothScrollTo = (el) => {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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

  const toast = (() => {
    const el = document.getElementById('prToast');
    let timer = null;

    return (message) => {
      if (!el) return;
      el.textContent = message;
      el.classList.add('is-visible');
      clearTimeout(timer);
      timer = setTimeout(() => el.classList.remove('is-visible'), 1800);
    };
  })();

  const hideSectionIfEmpty = (section, container) => {
    if (!section || !container) return;
    if (!container.children.length) section.classList.add('pr-is-hidden');
  };

  /* ---------------------------------------------------------
     PAGE METADATA
  --------------------------------------------------------- */
  const pageMeta = {
    pageType: text('.content-type'),
    pageUrl: text('.content-type-url'),
    id: text('.content-id'),
    currentMovie: text('.content-current-movie'),
    title: text('.content-title'),
    url: text('.content-url'),

    year: text('.content-year'),
    language: text('.content-language'),
    rating: text('.content-rating'),
    status: text('.content-status'),
    duration: text('.content-duration'),

    channelName: text('.content-channel-name'),
    channelUrl: text('.content-channel-url'),
    productionHouse: text('.content-production-house'),
    productionHouseUrl: text('.content-production-house-url'),
    producer: text('.content-producer'),
    producerUrl: text('.content-producer-url'),
    director: text('.content-director'),
    directorUrl: text('.content-director-url'),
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

    youtubeId: text('.video-youtube-id'),

    movieLabel: text('.content-movie-label'),
    trailerLabel: text('.content-trailer-label'),
    musicLabel: text('.content-music-label'),
    newsLabel: text('.content-news-label'),
    trailerUrl: text('.content-trailer-url'),

    castSeed: $$('.content-cast-member', meta).map(el => ({
      id: text('.cc-id', el),
      name: text('.cc-name', el),
      role: text('.cc-role', el),
      priority: Number(text('.cc-priority', el) || 0),
      photo: text('.cc-photo', el)
    })).filter(x => x.id || x.name),

    crewSeed: $$('.content-crew-member', meta).map(el => ({
      id: text('.cc-id', el),
      name: text('.cc-name', el),
      role: text('.cc-role', el),
      priority: Number(text('.cc-priority', el) || 0),
      photo: text('.cc-photo', el)
    })).filter(x => x.id || x.name)
  };

  window.PRIVE_MOVIE_META = pageMeta;

  if (pageMeta.title) {
    const suffix = document.title.split('|').slice(-1)[0]?.trim() || document.title;
    document.title = `${pageMeta.title} | ${suffix}`;
  }

  /* ---------------------------------------------------------
     DOM NODES
  --------------------------------------------------------- */
  const heroBanner = document.getElementById('prMovieHeroBanner');
  const heroLogo = document.getElementById('prMovieHeroLogo');
  const breadcrumb = document.getElementById('prMovieBreadcrumb');
  const watchNowBtn = document.getElementById('prWatchNowBtn');
  const trailerBtn = document.getElementById('prMovieTrailerBtn');

  const playerWrap = document.getElementById('prMoviePlayerWrap');
  const playerPlaceholder = document.getElementById('prMoviePlayerPlaceholder');
  const playerEl = document.getElementById('prMoviePlayer');

  const aboutText = document.getElementById('prMovieAboutText');
  const aboutToggle = document.getElementById('prMovieAboutToggle');
  const creditsList = document.getElementById('prMovieCreditsList');

  const relatedMoviesSection = document.getElementById('prRelatedMoviesSection');
  const relatedMoviesTrack = document.getElementById('prRelatedMoviesTrack');
  const relMoviesPrev = document.getElementById('prRelMoviesPrev');
  const relMoviesNext = document.getElementById('prRelMoviesNext');

  const trailersSection = document.getElementById('prMovieTrailersSection');
  const trailersGrid = document.getElementById('prMovieTrailersGrid');
  const trPrev = document.getElementById('prMovieTrPrev');
  const trNext = document.getElementById('prMovieTrNext');

  const soundtrackSection = document.getElementById('prMovieSoundtrackSection');
  const soundtrackTrack = document.getElementById('prMovieSoundtrackTrack');
  const stPrev = document.getElementById('prMovieStPrev');
  const stNext = document.getElementById('prMovieStNext');

  const castSection = document.getElementById('prMovieCastSection');
  const castTrack = document.getElementById('prMovieCastTrack');
  const ccPrev = document.getElementById('prMovieCcPrev');
  const ccNext = document.getElementById('prMovieCcNext');

  const newsSection = document.getElementById('prMovieNewsSection');
  const newsList = document.getElementById('prMovieNewsList');
  const newsPrev = document.getElementById('prMovieNewsPrev');
  const newsNext = document.getElementById('prMovieNewsNext');

  const relatedContentSection = document.getElementById('prRelatedContentSection');
  const relatedContentTrack = document.getElementById('prRelatedContentTrack');

  /* ---------------------------------------------------------
     HERO IMAGE / LOGO / TRAILER LINK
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

  if (trailerBtn) {
    const trailerUrl = normalizeUrl(pageMeta.trailerUrl);
    if (isRealUrl(trailerUrl)) {
      trailerBtn.href = trailerUrl;
    } else {
      trailerBtn.classList.add('pr-is-hidden');
    }
  }

  /* ---------------------------------------------------------
     BREADCRUMB
     year, first 3 genres, duration, rating
  --------------------------------------------------------- */
  const parts = [];

if (pageMeta.year)
  parts.push(pageMeta.year);

if (pageMeta.genres.length)
  parts.push(pageMeta.genres.join(', '));

if (pageMeta.duration)
  parts.push(pageMeta.duration);

if (pageMeta.rating)
  parts.push(pageMeta.rating);

breadcrumb.textContent = parts.join(' \u2022 ');
  /* ---------------------------------------------------------
     HERO PLAYER (Watch Now)
  --------------------------------------------------------- */
  let playerLoaded = false;
  const desktopMq = window.matchMedia('(min-width: 1025px)');

  const applyIdlePlayerState = () => {
    if (!playerWrap || playerLoaded) return;

    playerWrap.style.display = 'block';
    playerWrap.style.visibility = 'hidden';
    playerWrap.style.opacity = '0';
    playerWrap.style.pointerEvents = 'none';
  };

  const showPlayerWrap = () => {
    if (!playerWrap) return;
    playerWrap.style.display = 'block';
    playerWrap.style.visibility = 'visible';
    playerWrap.style.opacity = '1';
    playerWrap.style.pointerEvents = 'auto';
  };

  const loadYouTubePlayer = () => {
    const source = pageMeta.youtubeId || pageMeta.watchUrl || pageMeta.youtubeUrl || '';
    const embedUrl = buildYouTubeEmbed(source);

    if (!embedUrl) {
      toast('Watch Now video unavailable.');
      return;
    }

    showPlayerWrap();

    if (playerPlaceholder) playerPlaceholder.style.display = 'block';

    if (playerEl) {
      playerEl.style.display = 'block';
      playerEl.innerHTML = `
        <iframe
          src="${embedUrl}"
          title="${(pageMeta.title || 'Movie Player').replace(/"/g, '&quot;')}"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowfullscreen
          referrerpolicy="strict-origin-when-cross-origin">
        </iframe>
      `;
    }

    playerLoaded = true;

    const iframe = playerEl?.querySelector('iframe');
    if (iframe && playerPlaceholder) {
      iframe.addEventListener('load', () => {
        playerPlaceholder.style.display = 'none';
      }, { once: true });
    } else if (playerPlaceholder) {
      playerPlaceholder.style.display = 'none';
    }
  };

  applyIdlePlayerState();

  if (desktopMq.addEventListener) {
    desktopMq.addEventListener('change', () => {
      if (!playerLoaded) applyIdlePlayerState();
    });
  } else if (desktopMq.addListener) {
    desktopMq.addListener(() => {
      if (!playerLoaded) applyIdlePlayerState();
    });
  }

  if (watchNowBtn) {
    if (!pageMeta.youtubeId && !pageMeta.watchUrl && !pageMeta.youtubeUrl) {
      watchNowBtn.classList.add('pr-is-hidden');
    } else {
      watchNowBtn.addEventListener('click', () => {
        loadYouTubePlayer();
      });
    }
  }

  /* ---------------------------------------------------------
     ABOUT SECTION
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
  --------------------------------------------------------- */
  if (creditsList) {
    const rows = [];

    if (pageMeta.channelName) {
      rows.push({
        label: 'Channel',
        value: pageMeta.channelUrl
          ? `<a href="${pageMeta.channelUrl}" target="_blank" rel="noopener">${pageMeta.channelName}</a>`
          : pageMeta.channelName
      });
    }

    if (pageMeta.productionHouse) {
      rows.push({
        label: 'Production House',
        value: pageMeta.productionHouseUrl
          ? `<a href="${pageMeta.productionHouseUrl}" target="_blank" rel="noopener">${pageMeta.productionHouse}</a>`
          : pageMeta.productionHouse
      });
    }

    if (pageMeta.director) {
      rows.push({
        label: 'Director',
        value: pageMeta.directorUrl
          ? `<a href="${pageMeta.directorUrl}" target="_blank" rel="noopener">${pageMeta.director}</a>`
          : pageMeta.director
      });
    }

    if (pageMeta.writer) {
      rows.push({
        label: 'Writer',
        value: pageMeta.writerUrl
          ? `<a href="${pageMeta.writerUrl}" target="_blank" rel="noopener">${pageMeta.writer}</a>`
          : pageMeta.writer
      });
    }

    if (pageMeta.lyricist) {
      rows.push({
        label: 'Lyricist',
        value: pageMeta.lyricistUrl
          ? `<a href="${pageMeta.lyricistUrl}" target="_blank" rel="noopener">${pageMeta.lyricist}</a>`
          : pageMeta.lyricist
      });
    }

    if (pageMeta.producer) {
      rows.push({
        label: 'Producer',
        value: pageMeta.producerUrl
          ? `<a href="${pageMeta.producerUrl}" target="_blank" rel="noopener">${pageMeta.producer}</a>`
          : pageMeta.producer
      });
    }

    const castNames = [...pageMeta.castSeed, ...pageMeta.crewSeed]
      .map(x => x.name)
      .filter(Boolean)
      .slice(0, 4);

    if (castNames.length) {
      rows.push({
        label: 'Cast',
        value: `${castNames.join(', ')}${(pageMeta.castSeed.length + pageMeta.crewSeed.length) > 4 ? ` <a href="#prMovieCastSection" class="pr-viewmore-link" id="prMovieCastViewMore">View More</a>` : ''}`
      });
    }

    creditsList.innerHTML = rows.map(item => `
      <div class="pr-credit-row">
        <span class="pr-credit-row__label">${item.label}:</span>
        <span class="pr-credit-row__value">${item.value}</span>
      </div>
    `).join('');

    const viewMore = document.getElementById('prMovieCastViewMore');
    if (viewMore) {
      viewMore.addEventListener('click', (e) => {
        e.preventDefault();
        if (castSection) {
          smoothScrollTo(castSection);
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
        duration: get('.content-duration'),
        highlight: get('.content-highlight'),
        description: get('.content-description'),
        banner: get('.content-banner'),
        logo: get('.content-logo'),
        poster: get('.content-poster'),
        trailerUrl: get('.content-trailer-url'),
        currentMovie: get('.content-current-movie'),
        movieLabel: get('.content-movie-label'),
        trailerLabel: get('.content-trailer-label'),
        musicLabel: get('.content-music-label'),
        newsLabel: get('.content-news-label'),
        genres: getAll('.content-genre')
      }
    };
  };

  const parseEntry = (entry) => {
    const html = entryContentHtml(entry);
    const parsed = parseMetaFromContent(html);

    const title = parsed.video.title || parsed.news.shortDesc || parsed.content.title || entry?.title?.$t || '';
    const url = entryLink(entry);

    const temp = document.createElement('div');
    temp.innerHTML = html || '';
    const img = temp.querySelector('img');
    const firstImage = img?.getAttribute('src') || img?.src || '';

    return {
      title: entry?.title?.$t || title,
      url,
      published: entryPublished(entry),
      updated: entryUpdated(entry),
      html,
      summary: (entry?.summary?.$t || '').replace(/<[^>]+>/g, '').trim(),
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

  const getPreset = (key) => {
    const data = window.PRIVE_MOVIE_PAGE_DATA || {};
    return Array.isArray(data[key]) ? data[key] : [];
  };

  /* ---------------------------------------------------------
     NAVIGATION HELPERS
  --------------------------------------------------------- */
  const bindCardNavigation = (container) => {
    if (!container) return;

    $$('a[href]', container).forEach(a => {
      if (a.dataset.navBound === '1') return;
      a.dataset.navBound = '1';

      a.addEventListener('click', (e) => {
        const href = a.getAttribute('href') || '';
        if (!href || href === '#' || href.startsWith('javascript:')) return;

        e.preventDefault();
        a.classList.add('is-active');
        setTimeout(() => {
          location.href = href;
        }, 120);
      });
    });
  };

  const animateReplace = (container, html, direction = 'left') => {
    if (!container) return;

    const outX = direction === 'left' ? '-18px' : '18px';
    const inX = direction === 'left' ? '18px' : '-18px';

    if (!container.innerHTML) {
      container.innerHTML = html;
      bindCardNavigation(container);
      return;
    }

    container.style.transition = 'transform .24s ease, opacity .24s ease';
    container.style.transform = `translateX(${outX})`;
    container.style.opacity = '0';

    window.setTimeout(() => {
      container.innerHTML = html;
      bindCardNavigation(container);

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
    onRender
  }) => {
    if (!container || !prevBtn || !nextBtn || !sectionEl) return;

    if (!Array.isArray(items) || !items.length) {
      sectionEl.classList.add('pr-is-hidden');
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

      if (typeof onRender === 'function') {
        onRender(slice, currentPage, totalPages);
      }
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
     CARD RENDERERS
  --------------------------------------------------------- */
  const buildRelatedMovieCard = (item, nowPlaying = false) => `
    <a class="pr-related-movie-card" href="${item.url || '#'}" aria-label="${item.title || 'Related movie'}">
      <div class="pr-related-movie-card__thumb">
        ${nowPlaying ? `<div class="pr-related-movie-card__badge">Now Playing</div>` : ''}
        <img src="${item.thumbnail || item.image || ''}" alt="${item.title || ''}" loading="lazy">
      </div>
    </a>
  `;

  const buildVideoCard = (item) => `
    <a class="pr-trailer-card" href="${item.url || '#'}" aria-label="${item.title || 'Video'}">
      <div class="pr-trailer-card__thumb">
        <img src="${item.thumbnail || item.image || ''}" alt="${item.title || ''}" loading="lazy">
        <span class="pr-trailer-card__play">▶</span>
        <span class="pr-thumb-duration">${item.duration || ''}</span>
      </div>
      <div class="pr-trailer-card__body">
        <div class="pr-trailer-card__title">${item.title || ''}</div>
      </div>
    </a>
  `;

  const buildSoundtrackCard = (item) => `
    <a class="pr-soundtrack-card" href="${item.url || '#'}" aria-label="${item.title || 'Soundtrack'}">
      <div class="pr-soundtrack-card__thumb">
        <img src="${item.thumbnail || item.image || ''}" alt="${item.title || ''}" loading="lazy">
        <span class="pr-soundtrack-card__play">▶</span>
        <span class="pr-thumb-duration">${item.duration || ''}</span>
      </div>
      <div class="pr-soundtrack-card__body">
        <div class="pr-soundtrack-card__title">${item.title || ''}</div>
      </div>
    </a>
  `;

  const buildCastCard = (item) => `
    <a class="pr-cast-card" href="${item.url || '#'}" aria-label="${item.name || 'Cast'}">
      <img class="pr-cast-card__img" src="${item.photo || fallbackProfile}" alt="${item.name || ''}" loading="lazy">
      <div class="pr-cast-card__fade"></div>
      ${item.ai ? `<div class="pr-cast-card__ai">Ai</div>` : ''}
      <div class="pr-cast-card__body">
        <div class="pr-cast-card__name">${item.name || ''}</div>
        <div class="pr-cast-card__role">${item.role || ''}</div>
      </div>
    </a>
  `;

  const buildNewsCard = (item) => `
    <a class="pr-news-item" href="${item.url || '#'}" aria-label="${item.title || 'News'}">
      <div class="pr-news-thumb">
        <img src="${item.thumbnail || item.image || ''}" alt="${item.title || ''}" loading="lazy">
        ${item.badge ? `<span class="pr-news-badge">${item.badge}</span>` : ''}
      </div>
      <div class="pr-news-body">
        <div class="pr-news-title">${item.title || ''}</div>
        <div class="pr-news-desc">${item.description || item.shortDesc || item.summary || ''}</div>
        <div class="pr-news-meta">
          <span class="pr-news-meta__category">${item.category || ''}</span>
          <span>${item.date || ''}</span>
          <span>${item.time || ''}</span>
        </div>
      </div>
    </a>
  `;

  const buildRelatedContentCard = (item) => `
    <a class="pr-related-content-card" href="${item.url || '#'}" aria-label="${item.title || 'Related content'}">
      <div class="pr-related-content-card__thumb">
        <img src="${item.thumbnail || item.image || ''}" alt="${item.title || ''}" loading="lazy">
      </div>
      <div class="pr-related-content-card__body"></div>
    </a>
  `;

  const matchCastCrew = (castcrewPosts) => {
    const postMap = new Map();

    castcrewPosts.forEach(post => {
      const id = (post.cc.id || post.content.id || '').toLowerCase();
      if (!id) return;
      postMap.set(id, post);
    });

    const seedList = [...pageMeta.castSeed, ...pageMeta.crewSeed]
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
     DATA LOAD
  --------------------------------------------------------- */
  (async () => {
    const [
      relatedMoviesRaw,
      trailersRaw,
      soundtrackRaw,
      castcrewRaw,
      newsRaw,
      relatedMoviesFeedRaw,
      relatedSeriesFeedRaw
    ] = await Promise.all([
      getPreset('relatedMovies').length ? Promise.resolve(getPreset('relatedMovies')) : fetchLabelPosts(pageMeta.movieLabel),
      getPreset('trailers').length ? Promise.resolve(getPreset('trailers')) : fetchLabelPosts(pageMeta.trailerLabel),
      getPreset('soundtrack').length ? Promise.resolve(getPreset('soundtrack')) : fetchLabelPosts(pageMeta.musicLabel),
      getPreset('castCrew').length ? Promise.resolve(getPreset('castCrew')) : fetchLabelPosts('castcrew'),
      getPreset('news').length ? Promise.resolve(getPreset('news')) : fetchLabelPosts(pageMeta.newsLabel),
      fetchLabelPosts('movies'),
      fetchLabelPosts('series')
    ]);

    /* ---------------------------------------------------------
       RELATED MOVIES
    --------------------------------------------------------- */
    const currentMovieKey = slugify(pageMeta.currentMovie || pageMeta.id || pageMeta.title);
    const currentMoviePath = toPath(pageMeta.url || location.pathname);

    const relatedMovies = uniqueBy((relatedMoviesRaw || []).map(item => ({
      ...item,
      title: item.title || item.content?.title || '',
      thumbnail: pickFirst(item.content?.poster, item.content?.banner, item.content?.logo, item.image),
      url: item.url,
      key: slugify(item.content?.id || item.content?.currentMovie || item.title || item.content?.title || item.url || ''),
      path: toPath(item.url || ''),
      nowPlaying: slugify(item.content?.id || item.content?.currentMovie || item.title || item.content?.title || item.url || '') === currentMovieKey ||
                  (toPath(item.url || '') && toPath(item.url || '') === currentMoviePath)
    })), item => item.key || item.path || item.url || item.title);

    if (!relatedMovies.length) {
      relatedMoviesSection?.classList.add('pr-is-hidden');
    } else {
      createArrowPager({
        items: relatedMovies,
        pageSize: 3,
        container: relatedMoviesTrack,
        prevBtn: relMoviesPrev,
        nextBtn: relMoviesNext,
        sectionEl: relatedMoviesSection,
        itemRenderer: (item) => buildRelatedMovieCard(item, !!item.nowPlaying)
      });
    }

    /* ---------------------------------------------------------
       TRAILERS
    --------------------------------------------------------- */
    const trailers = uniqueBy((trailersRaw || []).map(item => ({
      ...item,
      title: item.video?.title || item.title || '',
      thumbnail: pickFirst(item.video?.thumbnail, item.content?.banner, item.image),
      description: item.video?.description || item.summary || '',
      duration: item.video?.duration || '',
      url: item.url
    })), item => item.url || item.title);

    createArrowPager({
      items: trailers,
      pageSize: 4,
      container: trailersGrid,
      prevBtn: trPrev,
      nextBtn: trNext,
      sectionEl: trailersSection,
      itemRenderer: buildVideoCard
    });

    /* ---------------------------------------------------------
       SOUNDTRACK
    --------------------------------------------------------- */
    const soundtrack = uniqueBy((soundtrackRaw || []).map(item => ({
      ...item,
      title: item.video?.title || item.title || '',
      thumbnail: pickFirst(item.video?.thumbnail, item.content?.poster, item.image),
      duration: item.video?.duration || '',
      url: item.url
    })), item => item.url || item.title);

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
       CAST & CREW
    --------------------------------------------------------- */
    const castcrew = matchCastCrew(uniqueBy(castcrewRaw || [], item => item.cc?.id || item.content?.id || item.url || item.title));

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
       NEWS
    --------------------------------------------------------- */
    const news = uniqueBy((newsRaw || []).map(item => ({
      ...item,
      title: item.title || item.news?.title || '',
      thumbnail: pickFirst(item.news?.thumbnail, item.news?.image, item.image),
      description: item.news?.shortDesc || item.summary || '',
      badge: item.news?.badge || '',
      category: item.news?.category || '',
      date: item.published
        ? new Date(item.published).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
          })
        : '',
      time: item.published
        ? new Date(item.published).toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit'
          })
        : '',
      url: item.url
    })), item => item.url || item.title);

    createArrowPager({
      items: news,
      pageSize: 5,
      container: newsList,
      prevBtn: newsPrev,
      nextBtn: newsNext,
      sectionEl: newsSection,
      itemRenderer: buildNewsCard
    });

    /* ---------------------------------------------------------
       RELATED CONTENT
       - 12 posts total
       - 3 movies + 1 series repeating
       - no title in cards
       - no pagination
    --------------------------------------------------------- */
    const moviePool = uniqueBy(shuffle((relatedMoviesFeedRaw || []).map(item => ({
      ...item,
      key: slugify(item.content?.id || item.content?.title || item.title || item.url || ''),
      path: toPath(item.url || ''),
      genres: item.content?.genres || [],
      thumbnail: pickFirst(item.content?.poster, item.content?.banner, item.content?.logo, item.image),
      url: item.url,
      title: item.content?.title || item.title || ''
    }))), item => item.key || item.path || item.url || item.title);

    const seriesPool = uniqueBy(shuffle((relatedSeriesFeedRaw || []).map(item => ({
      ...item,
      key: slugify(item.content?.id || item.content?.title || item.title || item.url || ''),
      path: toPath(item.url || ''),
      genres: item.content?.genres || [],
      thumbnail: pickFirst(item.content?.poster, item.content?.banner, item.content?.logo, item.image),
      url: item.url,
      title: item.content?.title || item.title || ''
    }))), item => item.key || item.path || item.url || item.title);

    const currentGenres = (pageMeta.genres || []).filter(Boolean);
    const weightedGenres = currentGenres.length
      ? currentGenres.flatMap((g, i) => (i < 3 ? [g, g, g] : [g]))
      : [];

    const currentKey = slugify(pageMeta.currentMovie || pageMeta.id || pageMeta.title);
    const used = new Set();
    const relatedContent = [];
    const pattern = ['movie', 'movie', 'movie', 'series'];
    let patternIndex = 0;
    let genreIndex = 0;

    const pickCandidate = (pool, genre) => {
      const matches = pool.filter(item =>
        !used.has(item.key) &&
        item.key !== currentKey &&
        (!genre || (item.genres || []).includes(genre))
      );
      if (matches.length) return matches[(Math.random() * matches.length) | 0];

      const fallback = pool.filter(item => !used.has(item.key) && item.key !== currentKey);
      if (fallback.length) return fallback[(Math.random() * fallback.length) | 0];

      return null;
    };

    while (relatedContent.length < 12 && (moviePool.length || seriesPool.length)) {
      const type = pattern[patternIndex % pattern.length];
      const genre = weightedGenres.length ? weightedGenres[genreIndex % weightedGenres.length] : '';

      let chosen = null;

      if (type === 'movie') {
        chosen = pickCandidate(moviePool, genre) || pickCandidate(moviePool, '') || pickCandidate(seriesPool, '');
      } else {
        chosen = pickCandidate(seriesPool, genre) || pickCandidate(seriesPool, '') || pickCandidate(moviePool, '');
      }

      if (chosen) {
        used.add(chosen.key);
        relatedContent.push(chosen);
      }

      patternIndex++;
      if (patternIndex % pattern.length === 0) genreIndex++;
      if (patternIndex > 500) break;
    }

    const relatedContentFinal = relatedContent.slice(0, 12).map(item => ({
      ...item,
      title: item.content?.title || item.title || '',
      thumbnail: pickFirst(item.content?.poster, item.content?.banner, item.content?.logo, item.image),
      url: item.url
    }));

    if (!relatedContentFinal.length) {
      relatedContentSection?.classList.add('pr-is-hidden');
    } else {
      relatedContentTrack.innerHTML = relatedContentFinal.map(buildRelatedContentCard).join('');
      bindCardNavigation(relatedContentTrack);
    }

    /* ---------------------------------------------------------
       EMPTY SECTION SAFETY
    --------------------------------------------------------- */
    hideSectionIfEmpty(relatedMoviesSection, relatedMoviesTrack);
    hideSectionIfEmpty(trailersSection, trailersGrid);
    hideSectionIfEmpty(soundtrackSection, soundtrackTrack);
    hideSectionIfEmpty(castSection, castTrack);
    hideSectionIfEmpty(newsSection, newsList);
    hideSectionIfEmpty(relatedContentSection, relatedContentTrack);

    bindCardNavigation(relatedMoviesTrack);
    bindCardNavigation(trailersGrid);
    bindCardNavigation(soundtrackTrack);
    bindCardNavigation(castTrack);
    bindCardNavigation(newsList);
    bindCardNavigation(relatedContentTrack);
  })().catch(() => {
    relatedMoviesSection?.classList.add('pr-is-hidden');
    trailersSection?.classList.add('pr-is-hidden');
    soundtrackSection?.classList.add('pr-is-hidden');
    castSection?.classList.add('pr-is-hidden');
    newsSection?.classList.add('pr-is-hidden');
    relatedContentSection?.classList.add('pr-is-hidden');
  });
})();
  
