(() => {
  'use strict';
const pageMeta = document.getElementById('page-meta');

  if (
    !pageMeta ||
    pageMeta.dataset.activeMenu !== 'news' ||
    !document.querySelector('.pr-news-view')
  ) {
    return;
  }
  const ORIGINAL_TITLE = document.title || '';

  const CFG = {
    feedUrl: '/feeds/posts/default?alt=json&max-results=150',
    relatedLimit: 5,
    latestLimit: 10,
    featuredLimit: 5,
    autoSlideDelay: 4500
  };

  const SEL = {
    pageMeta: '#page-meta',
    newsMeta: '#news-metadata',
    heroImage: '.pr-news-hero__image',
    title: '.pr-news-view__title',
    metaText: '.pr-news-view__meta-text',
    shareBtns: '.pr-news-share-btn',
    prevNextGrid: '.pr-news-nav__grid',
    relatedList: '.pr-news-related__list',
    featuredSlider: '.pr-news-featured__slider',
    latestList: '.pr-news-latest__list',
    relatedViewAll: '.pr-news-related .pr-news-side-section__link',
    latestViewAll: '.pr-news-latest .pr-news-side-section__link',
    categoryCards: '.pr-news-category-card'
  };

  let allPosts = [];
  let currentPost = null;
  let featuredTimer = null;
  let featuredIndex = 0;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  function clean(v) {
    return (v == null ? '' : String(v)).trim();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(str) {
    return escapeHtml(str);
  }

  function textFrom(root, selector) {
    const el = $(selector, root);
    return el ? clean(el.textContent) : '';
  }

  function parseDate(dateStr) {
    const d = new Date(dateStr);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function fmtDate(d) {
    if (!d) return '';
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function fmtTime(d) {
    if (!d) return '';
    return d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }

  function stripHtml(html) {
    const div = document.createElement('div');
    div.innerHTML = html || '';
    return clean(div.textContent || div.innerText || '');
  }

  function summarize(text, len = 140) {
    const t = clean(text).replace(/\s+/g, ' ');
    if (t.length <= len) return t;
    return t.slice(0, len).trim() + '...';
  }

  function splitList(text) {
    return clean(text)
      .split(/[,|•\n\r]+/g)
      .map(s => clean(s))
      .filter(Boolean);
  }

  function safeUrl(url) {
    try {
      const u = new URL(url, location.href);
      return u.origin + u.pathname.replace(/\/$/, '');
    } catch {
      return clean(url).replace(/[?#].*$/, '').replace(/\/$/, '');
    }
  }

  function metaValue(root, className) {
    return textFrom(root, '.' + className);
  }

  function getMetaRoot() {
    return $(SEL.newsMeta) || document;
  }

  function parseHiddenMeta(html) {
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    const meta = $('#news-metadata', doc);
    if (!meta) return {};

    return {
      image: metaValue(meta, 'news-image'),
      thumb: metaValue(meta, 'news-thumb'),
      shortDesc: metaValue(meta, 'news-short-desc'),
      content: metaValue(meta, 'news-content'),
      celebrity: metaValue(meta, 'news-celebrity'),
      category: metaValue(meta, 'news-category'),
      categoryLink: metaValue(meta, 'news-category-link'),
      badge: metaValue(meta, 'news-badge'),
      trending: metaValue(meta, 'news-trending'),
      featured: metaValue(meta, 'news-featured')
    };
  }

  function getFeedLink(entry) {
    const alt = (entry.link || []).find(l => l.rel === 'alternate');
    return alt ? clean(alt.href) : '';
  }

  function entryToItem(entry) {
    const html =
      (entry.content && entry.content.$t) ||
      (entry.summary && entry.summary.$t) ||
      '';

    const hidden = parseHiddenMeta(html);
    const plain = stripHtml(html);

    const published = parseDate(entry.published && entry.published.$t);
    const updated = parseDate(entry.updated && entry.updated.$t);
    const labels = (entry.category || []).map(c => clean(c.term)).filter(Boolean);

    return {
      id: clean(entry.id && entry.id.$t),
      url: getFeedLink(entry),
      title: clean(entry.title && entry.title.$t),
      labels,
      published,
      updated,
      dateText: fmtDate(published || updated),
      timeText: fmtTime(published || updated),
      excerpt: hidden.shortDesc || summarize(plain, 150),
      heroImage: hidden.image || hidden.thumb || '',
      thumbImage: hidden.thumb || hidden.image || '',
      contentTokens: splitList(hidden.content),
      celebrityTokens: splitList(hidden.celebrity),
      category: hidden.category || labels[0] || 'News',
      categoryLink: hidden.categoryLink || '/p/news.html',
      badge: hidden.badge || 'News',
      trending: /^yes$/i.test(hidden.trending),
      featured: /^yes$/i.test(hidden.featured),
      html,
      plain
    };
  }

  function isNewsItem(item) {
    return (item.labels || []).some(l => clean(l).toLowerCase() === 'news');
  }

  function currentPageUrl() {
    return safeUrl(location.href);
  }

  function currentPostMatch(item) {
    const cur = currentPageUrl();
    const itemUrl = safeUrl(item.url || '');
    return cur === itemUrl || cur.includes(itemUrl) || itemUrl.includes(cur);
  }

  function detectCurrentPost(items) {
    const byUrl = items.find(currentPostMatch);
    if (byUrl) return byUrl;

    const h1 = $('.pr-news-view__title')?.textContent || document.title || '';
    const title = clean(h1).toLowerCase();
    const byTitle = items.find(item => clean(item.title).toLowerCase() === title);
    if (byTitle) return byTitle;

    return items[0] || null;
  }

  function imgFor(item, mode = 'thumb') {
    if (mode === 'hero') return item.heroImage || item.thumbImage || '';
    return item.thumbImage || item.heroImage || '';
  }

  function relatedScore(item, current) {
    let score = 0;

    const hay = [
      item.title,
      item.plain,
      item.category,
      item.badge,
      item.labels.join(' '),
      item.contentTokens.join(' '),
      item.celebrityTokens.join(' ')
    ].join(' ').toLowerCase();

    const tokens = [
      ...current.contentTokens,
      ...current.celebrityTokens,
      current.category,
      ...(current.labels || [])
    ]
      .map(x => clean(x).toLowerCase())
      .filter(Boolean);

    [...new Set(tokens)].forEach(token => {
      if (token && hay.includes(token)) score += 8;
    });

    if (clean(item.category).toLowerCase() === clean(current.category).toLowerCase()) score += 3;
    if (item.featured) score += 1;
    if (item.trending) score += 1;

    return score;
  }

  function toast(message) {
    let node = document.getElementById('pr-news-toast');
    if (!node) {
      node = document.createElement('div');
      node.id = 'pr-news-toast';
      node.style.cssText = `
        position:fixed;
        left:50%;
        bottom:18px;
        transform:translateX(-50%);
        z-index:9999;
        padding:10px 14px;
        border-radius:999px;
        background:rgba(16,17,26,.96);
        color:#fff;
        border:1px solid rgba(255,255,255,.08);
        box-shadow:0 12px 30px rgba(0,0,0,.35);
        font-size:12px;
        opacity:0;
        pointer-events:none;
        transition:opacity .25s ease, transform .25s ease;
      `;
      document.body.appendChild(node);
    }

    node.textContent = message;
    requestAnimationFrame(() => {
      node.style.opacity = '1';
      node.style.transform = 'translateX(-50%) translateY(0)';
    });

    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
      node.style.opacity = '0';
      node.style.transform = 'translateX(-50%) translateY(8px)';
    }, 1800);
  }

  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }

  function setHero(current) {
    const hero = $(SEL.heroImage);
    if (!hero || !current) return;

    const src = current.heroImage || current.thumbImage || textFrom(getMetaRoot(), '.news-image') || textFrom(getMetaRoot(), '.news-thumb') || '';
    if (src) {
      hero.src = src;
      hero.alt = current.title || '';
    }
  }

  function setTitleAndMeta(current) {
    const titleEl = $(SEL.title);
    const metaEl = $(SEL.metaText);

    if (titleEl && current?.title) {
      titleEl.textContent = current.title;
    }

    if (metaEl && current) {
      metaEl.innerHTML = `
        <span class="pr-news-view__meta-item">${current.category || 'News'}</span>
        <span class="pr-news-view__meta-sep">•</span>
        <span class="pr-news-view__meta-item">${current.dateText || ''}</span>
        <span class="pr-news-view__meta-sep">•</span>
        <span class="pr-news-view__meta-item">${current.timeText || ''}</span>
        <span class="pr-news-view__meta-sep">•</span>
        <span class="pr-news-view__meta-badge">${current.badge || 'News'}</span>
      `;
    }

    if (current?.title) {
      document.title = `${current.title} | ${ORIGINAL_TITLE}`;
    }
  }

  function setShareButtons(current) {
    const title = current?.title || document.title || '';
    const pageUrl = location.href;
    const shareText = `${title} ${pageUrl}`;

    $$(SEL.shareBtns).forEach(btn => {
      const icon = btn.querySelector('i');
      const cls = icon ? icon.className : '';

      const action = async (e) => {
        e.preventDefault();

        if (cls.includes('fa-facebook-f')) {
          window.open(
            'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(pageUrl),
            '_blank',
            'noopener,noreferrer'
          );
          return;
        }

        if (cls.includes('fa-whatsapp')) {
          window.open(
            'https://wa.me/?text=' + encodeURIComponent(shareText),
            '_blank',
            'noopener,noreferrer'
          );
          return;
        }

        if (cls.includes('fa-x-twitter')) {
          window.open(
            'https://twitter.com/intent/tweet?text=' + encodeURIComponent(title) + '&url=' + encodeURIComponent(pageUrl),
            '_blank',
            'noopener,noreferrer'
          );
          return;
        }

        if (cls.includes('fa-share-nodes')) {
          if (navigator.share) {
            try {
              await navigator.share({
                title,
                text: title,
                url: pageUrl
              });
            } catch (_) {}
          } else {
            if (await copyToClipboard(pageUrl)) {
              toast('Link copied');
            } else {
              toast('Copy failed');
            }
          }
        }
      };

      btn.addEventListener('click', action);
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') action(e);
      });
    });
  }

  function relatedCardHTML(item) {
    const img = imgFor(item, 'thumb');
    return `
      <a href="${item.url || '#'}" class="pr-news-related__item">
        <div class="pr-news-related__thumb">
          <span class="pr-news-related__badge">${item.badge || 'News'}</span>
          <img src="${img}" alt="${item.title || ''}" loading="lazy">
        </div>
        <div class="pr-news-related__content">
          <h3 class="pr-news-related__title">${item.title || ''}</h3>
          <p class="pr-news-related__desc">${item.excerpt || ''}</p>
          <div class="pr-news-related__meta">
            <span>${item.category || 'News'}</span>
            <span>•</span>
            <span>${item.dateText || ''}</span>
            <span>•</span>
            <span>${item.timeText || ''}</span>
          </div>
        </div>
      </a>
    `;
  }

  function prevNextHTML(item, type) {
    const img = imgFor(item, 'thumb');
    if (type === 'prev') {
      return `
        <a href="${item.url || '#'}" class="pr-news-nav__card pr-news-nav__prev">
          <div class="pr-news-nav__thumb">
            <img src="${img}" alt="${item.title || ''}" loading="lazy">
          </div>
          <div class="pr-news-nav__content">
            <span class="pr-news-nav__label">Previous</span>
            <h3 class="pr-news-nav__card-title">${item.title || ''}</h3>
            <p class="pr-news-nav__desc">${item.excerpt || ''}</p>
          </div>
        </a>
      `;
    }

    return `
      <a href="${item.url || '#'}" class="pr-news-nav__card pr-news-nav__next">
        <div class="pr-news-nav__content">
          <span class="pr-news-nav__label">Next</span>
          <h3 class="pr-news-nav__card-title">${item.title || ''}</h3>
          <p class="pr-news-nav__desc">${item.excerpt || ''}</p>
        </div>
        <div class="pr-news-nav__thumb">
          <img src="${img}" alt="${item.title || ''}" loading="lazy">
        </div>
      </a>
    `;
  }

  function fitFeaturedReadMore(el, fullText, url, lines = 3) {
    const text = clean(fullText);
    const linkUrl = clean(url) || '#';
    if (!el || !text) return;

    const styles = getComputedStyle(el);
    const lineHeight = parseFloat(styles.lineHeight) || (parseFloat(styles.fontSize) * 1.45) || 18;
    const maxHeight = Math.ceil(lineHeight * lines);

    const probe = document.createElement('div');
    probe.style.position = 'fixed';
    probe.style.left = '-99999px';
    probe.style.top = '0';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    probe.style.boxSizing = 'border-box';
    probe.style.width = `${Math.max(120, el.clientWidth || el.offsetWidth || 280)}px`;
    probe.style.fontFamily = styles.fontFamily;
    probe.style.fontSize = styles.fontSize;
    probe.style.fontWeight = styles.fontWeight;
    probe.style.fontStyle = styles.fontStyle;
    probe.style.lineHeight = styles.lineHeight;
    probe.style.letterSpacing = styles.letterSpacing;
    probe.style.wordSpacing = styles.wordSpacing;
    probe.style.whiteSpace = 'normal';
    probe.style.wordBreak = 'break-word';
    probe.style.overflow = 'hidden';

    document.body.appendChild(probe);

    const linkHtml = ` <a href="${escapeAttr(linkUrl)}" class="pr-news-featured__readmore">... Read More</a>`;

    let low = 0;
    let high = text.length;
    let best = text;

    while (low <= high) {
      const mid = (low + high) >> 1;
      const cut = text.slice(0, mid).replace(/\s+\S*$/, '').trim();
      probe.innerHTML = `${escapeHtml(cut)}${linkHtml}`;

      if (probe.scrollHeight <= maxHeight) {
        best = cut;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    document.body.removeChild(probe);

    if (best.length < text.length) {
      el.innerHTML = `${escapeHtml(best)}<span class="pr-news-featured__ellipsis">...</span> <a href="${escapeAttr(linkUrl)}" class="pr-news-featured__readmore">Read More</a>`;
    } else {
      el.innerHTML = `${escapeHtml(text)} <a href="${escapeAttr(linkUrl)}" class="pr-news-featured__readmore">Read More</a>`;
    }
  }

  function initFeaturedReadMore() {
    $$('.pr-news-featured__desc').forEach((el) => {
      const full = clean(el.dataset.fullDesc || el.textContent || '');
      const url = clean(el.dataset.readmoreUrl || '#');
      if (!full) return;

      const run = () => {
        if (el.offsetWidth < 20) return false;
        fitFeaturedReadMore(el, full, url, 3);
        return true;
      };

      if (!run()) {
        requestAnimationFrame(() => {
          if (!run()) {
            setTimeout(run, 60);
          }
        });
      }
    });
  }

  function featuredHTML(item, index) {
    const img = imgFor(item, 'hero'); // featured uses news-image preferred
    const desc = item.excerpt || '';
    const url = item.url || '#';

    return `
      <a href="${url}" class="pr-news-featured__slide" data-featured-index="${index}" ${index === 0 ? '' : 'hidden'}>
        <div class="pr-news-featured__thumb">
          <img src="${img}" alt="${item.title || ''}" loading="lazy">
          <div class="pr-news-featured__fade"></div>
        </div>
        <div class="pr-news-featured__content">
          <div class="pr-news-featured__meta">
            <span>${item.category || 'News'}</span>
            <span>•</span>
            <span>${item.dateText || ''}</span>
            <span>•</span>
            <span>${item.timeText || ''}</span>
          </div>
          <h3 class="pr-news-featured__title">${item.title || ''}</h3>
          <div class="pr-news-featured__desc" data-full-desc="${escapeAttr(desc)}" data-readmore-url="${escapeAttr(url)}">${escapeHtml(desc)}</div>
        </div>
      </a>
    `;
  }

  function renderRelated(current) {
    const box = $(SEL.relatedList);
    if (!box || !current) return;

    const items = allPosts
      .filter(item => isNewsItem(item))
      .filter(item => !currentPostMatch(item))
      .map(item => ({ item, score: relatedScore(item, current) }))
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score || (b.item.published?.getTime?.() || 0) - (a.item.published?.getTime?.() || 0))
      .slice(0, CFG.relatedLimit)
      .map(x => x.item);

    box.innerHTML = items.length
      ? items.map((item, i) => {
          const divider = i < items.length - 1 ? '<div class="pr-news-related__divider"></div>' : '';
          return relatedCardHTML(item) + divider;
        }).join('')
      : '';
  }

  function renderLatest(current) {
    const box = $(SEL.latestList);
    if (!box) return;

    const items = allPosts
      .filter(item => isNewsItem(item))
      .filter(item => !currentPostMatch(item))
      .sort((a, b) => (b.published?.getTime?.() || 0) - (a.published?.getTime?.() || 0))
      .slice(0, CFG.latestLimit);

    box.innerHTML = items.length
      ? items.map((item, i) => {
          const divider = i < items.length - 1 ? '<div class="pr-news-related__divider"></div>' : '';
          return relatedCardHTML(item) + divider;
        }).join('')
      : '';
  }

  function renderPrevNext(current) {
    const box = $(SEL.prevNextGrid);
    if (!box || !current) return;

    const sorted = [...allPosts]
      .filter(item => isNewsItem(item))
      .sort((a, b) => (b.published?.getTime?.() || 0) - (a.published?.getTime?.() || 0));

    const idx = sorted.findIndex(item => currentPostMatch(item));
    const prev = sorted[idx + 1] || null;
    const next = sorted[idx - 1] || null;

    box.innerHTML = [
      prev ? prevNextHTML(prev, 'prev') : '',
      next ? prevNextHTML(next, 'next') : ''
    ].join('');
  }

  function renderFeatured() {
    const box = $(SEL.featuredSlider);
    if (!box) return;

    const items = allPosts
      .filter(item => isNewsItem(item))
      .filter(item => item.featured)
      .sort((a, b) => (b.published?.getTime?.() || 0) - (a.published?.getTime?.() || 0))
      .slice(0, CFG.featuredLimit);

    box.innerHTML = items.length ? items.map((item, i) => featuredHTML(item, i)).join('') : '';

    requestAnimationFrame(() => {
      initFeaturedReadMore();
    });

    const slides = $$('[data-featured-index]', box);

    if (featuredTimer) clearInterval(featuredTimer);
    featuredTimer = null;
    featuredIndex = 0;

    if (slides.length > 1) {
      featuredTimer = setInterval(() => {
        featuredIndex = (featuredIndex + 1) % slides.length;
        slides.forEach((slide, i) => {
          slide.hidden = i !== featuredIndex;
        });

        requestAnimationFrame(() => {
          initFeaturedReadMore();
        });
      }, CFG.autoSlideDelay);
    }
  }

  function setCategoryLinks(current) {
    const links = {
      series: '/p/news.html?category=series',
      movies: '/p/news.html?category=movies',
      celebrity: '/p/news.html?category=celebrity',
      spoiler: '/p/news.html?category=spoiler'
    };

    $$(SEL.categoryCards).forEach(card => {
      const t = clean(card.textContent).toLowerCase();
      if (t.includes('series')) card.href = links.series;
      else if (t.includes('movies')) card.href = links.movies;
      else if (t.includes('celebrity')) card.href = links.celebrity;
      else if (t.includes('spoiler')) card.href = links.spoiler;
      else card.href = current?.categoryLink || '/p/news.html';
    });

    if ($(SEL.relatedViewAll)) $(SEL.relatedViewAll).href = current?.categoryLink || '/p/news.html';
    if ($(SEL.latestViewAll)) $(SEL.latestViewAll).href = '/p/news.html';
  }

  function applyCurrent(current) {
    if (!current) return;
    currentPost = current;

    setHero(current);
    setTitleAndMeta(current);
    setShareButtons(current);
    setCategoryLinks(current);
    renderRelated(current);
    renderFeatured();
    renderLatest(current);
    renderPrevNext(current);

    document.documentElement.classList.add('pr-news-ready');
    document.body.classList.add('pr-news-ready');
  }

  function fallbackCurrentFromMeta() {
    const meta = getMetaRoot();
    const hero = textFrom(meta, '.news-image');
    const thumb = textFrom(meta, '.news-thumb');
    const shortDesc = textFrom(meta, '.news-short-desc');
    const content = textFrom(meta, '.news-content');
    const celebrity = textFrom(meta, '.news-celebrity');
    const category = textFrom(meta, '.news-category');
    const categoryLink = textFrom(meta, '.news-category-link');
    const badge = textFrom(meta, '.news-badge');

    return {
      id: 'fallback',
      url: location.href,
      title: clean($('.pr-news-view__title')?.textContent || document.title || 'News'),
      labels: ['news'],
      published: null,
      updated: null,
      dateText: '',
      timeText: '',
      excerpt: shortDesc || '',
      heroImage: hero || thumb || '',
      thumbImage: thumb || hero || '',
      contentTokens: splitList(content),
      celebrityTokens: splitList(celebrity),
      category: category || 'News',
      categoryLink: categoryLink || '/p/news.html',
      badge: badge || 'News',
      trending: false,
      featured: false,
      html: '',
      plain: ''
    };
  }

  async function loadFeed() {
    try {
      const res = await fetch(CFG.feedUrl, { credentials: 'same-origin' });
      const json = await res.json();
      const entries = json?.feed?.entry || [];
      return entries.map(entryToItem).filter(item => isNewsItem(item));
    } catch (e) {
      console.error('[News JS] feed load error:', e);
      return [];
    }
  }

  function initFallbackHero() {
    const hero = $(SEL.heroImage);
    if (!hero || hero.getAttribute('src')) return;

    const meta = getMetaRoot();
    const heroSrc = textFrom(meta, '.news-image') || textFrom(meta, '.news-thumb');
    if (heroSrc) hero.src = heroSrc;
  }

  async function init() {
    const pageMeta = $(SEL.pageMeta);
    const newsMeta = $(SEL.newsMeta);
    if (!pageMeta || !newsMeta) return;

    // immediate fallback so page never stays blank
    const fallback = fallbackCurrentFromMeta();
    applyCurrent(fallback);
    initFallbackHero();

    allPosts = await loadFeed();

    if (!allPosts.length) {
      setCategoryLinks(fallback);
      renderRelated(fallback);
      renderFeatured();
      renderLatest(fallback);
      renderPrevNext(fallback);
      return;
    }

    const current = detectCurrentPost(allPosts) || fallback;
    applyCurrent(current);
  }

  document.addEventListener('DOMContentLoaded', init);

  window.PriveNewsView = {
    refresh: async () => {
      allPosts = await loadFeed();
      const current = detectCurrentPost(allPosts) || fallbackCurrentFromMeta();
      applyCurrent(current);
      initFallbackHero();
    }
  };
})();
