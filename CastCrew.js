(() => {
  "use strict";

  const CONFIG = {
    filmographyPageSize: 9,
    musicPageSize: 9,
    relatedMax: 18,
    feedPageSize: 100,
    feedMaxPages: 12,
    newsDefaultCategory: "celebrity",
  };

  const DOM = {
    page: document.querySelector(".pr-cast-view-page"),
    pageMeta: document.getElementById("page-meta"),
    castMeta: document.getElementById("cast-view-meta"),

    hero: document.querySelector(".pr-cast-hero"),
    heroBannerWrap: document.querySelector(".pr-cast-hero__banner-wrap"),
    heroBanner: document.querySelector(".pr-cast-hero__banner"),
    heroProfile: document.querySelector(".pr-cast-hero__photo"),
    heroAiBadge: document.querySelector(".pr-cast-hero__ai-badge"),
    heroName: document.querySelector(".pr-cast-hero__name"),
    heroProfession: document.querySelector(".pr-cast-hero__profession"),
    heroSocials: document.querySelector(".pr-cast-hero__socials"),
    heroContent: document.querySelector(".pr-cast-hero__content"),

    aboutSection: document.querySelector(".pr-about-section"),
    aboutAiNote: document.querySelector(".pr-about-section__ai-note"),
    aboutText: document.querySelector(".pr-about-section__text"),

    filmographySection: document.querySelector(".pr-filmography-section"),
    filmographyTabButtons: [...document.querySelectorAll(".pr-tab")],
    filmographyTabPanes: {
      series: document.querySelector('[data-tab-panel="series"]'),
      movies: document.querySelector('[data-tab-panel="movies"]'),
    },
    filmographyGrids: {
      series: document.querySelector(".pr-work-grid--series"),
      movies: document.querySelector(".pr-work-grid--movies"),
    },
    filmographyViewMoreButtons: {
      series: document.querySelector('[data-load-more="series"]'),
      movies: document.querySelector('[data-load-more="movies"]'),
    },

    musicSection: document.querySelector(".pr-music-section"),
    musicGrid: document.querySelector(".pr-video-grid--music"),
    musicViewMore: document.querySelector('[data-load-more="music"]'),

    newsSection: document.querySelector(".pr-news-section"),
    newsList: document.querySelector(".pr-news-list"),
    newsViewAll: document.querySelector(".pr-view-all-link"),

    relatedSection: document.querySelector(".pr-related-section"),
    relatedRail: document.querySelector(".pr-related-rail"),

    templates: {
      filmography: document.getElementById("pr-filmography-card-template"),
      music: document.getElementById("pr-music-card-template"),
      news: document.getElementById("pr-news-item-template"),
      related: document.getElementById("pr-related-member-template"),
    },
  };

  const state = {
    currentId: "",
    currentName: "",
    currentProfession: "",
    currentNewsLabel: "",
    seriesItems: [],
    moviesItems: [],
    musicItems: [],
    newsItems: [],
    relatedItems: [],
    castCrewProfiles: [],
    activeTab: "series",
    renderCursor: {
      series: 0,
      movies: 0,
      music: 0,
    },
    feedCache: new Map(),
  };

  function cleanText(value) {
    return String(value ?? "").replace(/\u00A0/g, " ").trim();
  }

  function normalizeId(value) {
    return cleanText(value)
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9._-]/g, "");
  }

  function isProbablyUrl(value) {
    const v = cleanText(value);
    return (
      /^https?:\/\//i.test(v) ||
      /^\/\//.test(v) ||
      /^data:image\//i.test(v) ||
      /^\/[^/]/.test(v)
    );
  }

  function parseHtml(html) {
    return new DOMParser().parseFromString(html || "", "text/html");
  }

  function getText(root, selector) {
    return cleanText(root.querySelector(selector)?.textContent);
  }

  function firstNonEmpty(...values) {
    for (const value of values) {
      const text = cleanText(value);
      if (text) return text;
    }
    return "";
  }

  function firstValidAsset(root, selectors, attrCandidates = ["src", "data-src", "data-original", "data-lazy-src"]) {
    for (const selector of selectors) {
      const el = root.querySelector(selector);
      if (!el) continue;

      for (const attr of attrCandidates) {
        const value = cleanText(el.getAttribute(attr));
        if (isProbablyUrl(value)) return value;
      }

      const textValue = cleanText(el.textContent);
      if (isProbablyUrl(textValue)) return textValue;
    }
    return "";
  }

  function validField(value) {
    const v = cleanText(value);
    if (!v) return "";
    if (/^IMGPROFILE$/i.test(v)) return "";
    if (/^IMGCOVER$/i.test(v)) return "";
    if (/^IMGURL$/i.test(v)) return "";
    if (
      /^https?:\/\//i.test(v) ||
      /^\/\//.test(v) ||
      /^data:image\//i.test(v) ||
      /^\/[^/]/.test(v)
    ) {
      return v;
    }
    return "";
  }

  function setImgOrHide(imgEl, url, alt = "") {
    if (!imgEl) return;
    const src = validField(url);
    if (src) {
      imgEl.src = src;
      imgEl.alt = alt || "";
      imgEl.style.display = "";
    } else {
      imgEl.removeAttribute("src");
      imgEl.alt = alt || "";
      imgEl.style.display = "none";
    }
  }

  function setText(selectorOrEl, value) {
    const el = typeof selectorOrEl === "string" ? document.querySelector(selectorOrEl) : selectorOrEl;
    if (!el) return;
    el.textContent = cleanText(value);
  }

  function hideEl(selectorOrEl) {
    const el = typeof selectorOrEl === "string" ? document.querySelector(selectorOrEl) : selectorOrEl;
    if (!el) return;
    el.classList.add("pr-hidden");
    el.style.display = "none";
  }

  function showEl(selectorOrEl) {
    const el = typeof selectorOrEl === "string" ? document.querySelector(selectorOrEl) : selectorOrEl;
    if (!el) return;
    el.classList.remove("pr-hidden");
    el.style.display = "";
  }

  function toggleEl(selectorOrEl, show) {
    if (show) showEl(selectorOrEl);
    else hideEl(selectorOrEl);
  }

  function toDateParts(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return { dateText: "", timeText: "" };
    }

    const dateText = date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const timeText = date.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    return { dateText, timeText };
  }

  function uniqueBy(arr, keyFn) {
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      const key = keyFn(item);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getTemplate(templateEl) {
    if (!templateEl) return null;
    return templateEl.content.firstElementChild.cloneNode(true);
  }

  function activeTabButton(tabName) {
    return DOM.filmographyTabButtons.find((btn) => cleanText(btn.dataset.tabTarget) === tabName);
  }

  function ensureHref(linkEl, href) {
    if (!linkEl) return;
    if (href) linkEl.href = href;
    else linkEl.removeAttribute("href");
  }

  function decodeHtmlEntities(text) {
    const ta = document.createElement("textarea");
    ta.innerHTML = text || "";
    return ta.value;
  }

  function stripHtml(html) {
    const doc = parseHtml(html || "");
    return cleanText(doc.body.textContent);
  }

  function getUrlParam(name) {
    const url = new URL(window.location.href);
    return cleanText(url.searchParams.get(name));
  }

  async function fetchJson(url) {
    const response = await fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Feed request failed: ${response.status}`);
    }

    return response.json();
  }

  function normalizeEntry(entry) {
    const link = (entry.link || []).find((l) => l.rel === "alternate")?.href || "";
    const contentHtml = cleanText(entry.content?.$t || entry.summary?.$t || "");
    const labels = (entry.category || []).map((c) => cleanText(c.term)).filter(Boolean);

    return {
      title: cleanText(entry.title?.$t),
      url: link,
      published: cleanText(entry.published?.$t),
      updated: cleanText(entry.updated?.$t),
      labels,
      html: contentHtml,
      doc: parseHtml(contentHtml),
      summaryText: cleanText(stripHtml(decodeHtmlEntities(entry.summary?.$t || ""))),
    };
  }

  async function fetchPostsByLabel(label) {
    const normalizedLabel = cleanText(label);
    if (!normalizedLabel) return [];

    const cacheKey = normalizedLabel.toLowerCase();
    if (state.feedCache.has(cacheKey)) return state.feedCache.get(cacheKey);

    const allEntries = [];
    let startIndex = 1;

    for (let page = 0; page < CONFIG.feedMaxPages; page += 1) {
      const url = `/feeds/posts/default/-/${encodeURIComponent(normalizedLabel)}?alt=json&max-results=${CONFIG.feedPageSize}&start-index=${startIndex}`;

      let data;
      try {
        data = await fetchJson(url);
      } catch (err) {
        break;
      }

      const entries = data?.feed?.entry || [];
      if (!entries.length) break;

      allEntries.push(...entries.map(normalizeEntry));

      if (entries.length < CONFIG.feedPageSize) break;
      startIndex += CONFIG.feedPageSize;
    }

    const finalPosts = uniqueBy(allEntries, (item) => item.url || `${item.title}-${item.published}`);
    state.feedCache.set(cacheKey, finalPosts);
    return finalPosts;
  }

  function getContentYear(doc, fallbackPublished) {
    const yearText = cleanText(getText(doc, ".content-year"));
    if (yearText) return yearText;
    if (fallbackPublished) {
      const year = new Date(fallbackPublished).getFullYear();
      if (!Number.isNaN(year)) return String(year);
    }
    return "";
  }

  function getContentPoster(doc) {
    return firstNonEmpty(
      firstValidAsset(doc, [".content-poster", "img.content-poster"]),
      getText(doc, ".content-poster")
    );
  }

  function getVideoThumb(doc) {
    return firstNonEmpty(
      firstValidAsset(doc, ["img.video-thumbnail", ".video-thumbnail"]),
      getText(doc, ".video-thumbnail")
    );
  }

  function getNewsThumb(doc) {
    return firstNonEmpty(
      firstValidAsset(doc, [".news-thumb", ".news-image", "img.news-thumb", "img.news-image"]),
      getText(doc, ".news-thumb"),
      getText(doc, ".news-image")
    );
  }

  function getCastPhoto(doc) {
    return firstNonEmpty(
      firstValidAsset(doc, [".cc-photo", "img.cc-photo", "img"]),
      getText(doc, ".cc-photo")
    );
  }

  function extractContentRoleMatches(doc, currentId) {
    const rows = [...doc.querySelectorAll(".content-crew-member, .content-cast-member")];
    const matches = [];

    for (const row of rows) {
      const id = normalizeId(getText(row, ".cc-id"));
      if (!id || id !== currentId) continue;

      const role = cleanText(getText(row, ".cc-role"));
      matches.push({
        id,
        role,
        kind: row.classList.contains("content-crew-member") ? "crew" : "cast",
      });
    }

    return matches;
  }

  function extractAnyVideoIdMatch(doc, currentId) {
    const nodes = [...doc.querySelectorAll([
      ".video-created-by",
      ".video-lyricist",
      ".video-cast",
      ".video-director",
      ".video-singer",
      ".video-music-director",
      ".video-producer",
      ".video-writer",
      ".video-editor",
      ".video-choreographer",
    ].join(","))];

    for (const node of nodes) {
      const dataId = cleanText(node.getAttribute("data-id"));
      if (!dataId) continue;

      const ids = dataId.split(",").map(normalizeId).filter(Boolean);
      if (ids.includes(currentId)) return true;
    }
    return false;
  }

  function extractVideoDuration(doc) {
    return firstNonEmpty(
      getText(doc, ".video-duration"),
      getText(doc, ".duration"),
      getText(doc, ".video-time"),
      getText(doc, ".runtime")
    );
  }

  function extractVideoType(doc) {
    return firstNonEmpty(getText(doc, ".content-type"), "Music");
  }

  function extractVideoTitle(post, doc) {
    return firstNonEmpty(getText(doc, ".video-title"), post.title);
  }

  function extractNewsCategory(doc) {
    return firstNonEmpty(getText(doc, ".news-category"), "News");
  }

  function extractNewsBadge(doc) {
    return firstNonEmpty(getText(doc, ".news-badge"), "News");
  }

  function extractNewsExcerpt(post, doc) {
    return firstNonEmpty(
      getText(doc, ".news-short-desc"),
      getText(doc, ".news-description"),
      getText(doc, ".news-desc"),
      stripHtml(post.html).slice(0, 160)
    );
  }

  function extractNewsDateTime(post) {
    return toDateParts(post.published || post.updated);
  }

  function extractCastProfile(entry) {
    const doc = entry.doc;
    const id = normalizeId(getText(doc, ".cc-id"));
    if (!id) return null;

    return {
      id,
      name: firstNonEmpty(getText(doc, ".cc-name"), entry.title),
      profession: getText(doc, ".cc-profession"),
      type: getText(doc, ".cc-type"),
      photo: getCastPhoto(doc),
      url: entry.url,
      newsLabel: getText(doc, ".cc-news-label"),
      ai: normalizeId(getText(doc, ".cc-ai")) === "yes",
      raw: entry,
    };
  }

  function fillFilmographyCard(post, roleText) {
    const card = getTemplate(DOM.templates.filmography);
    if (!card) return null;

    const link = card.querySelector(".pr-work-card__link");
    const img = card.querySelector(".pr-work-card__img");
    const yearEl = card.querySelector(".pr-work-card__year");
    const titleEl = card.querySelector(".pr-work-card__title");
    const roleEl = card.querySelector(".pr-work-card__role");
    const posterWrap = card.querySelector(".pr-work-card__poster");

    ensureHref(link, post.url);

    const poster = validField(getContentPoster(post.doc));
    if (poster) {
      img.src = poster;
      img.alt = post.title || "";
      img.style.display = "";
    } else {
      img.removeAttribute("src");
      img.alt = post.title || "";
      img.style.display = "none";
    }

    yearEl.textContent = getContentYear(post.doc, post.published);
    titleEl.textContent = post.title || "";
    roleEl.textContent = cleanText(roleText || "");

    if (!poster && posterWrap) {
      posterWrap.style.background =
        "linear-gradient(135deg, rgba(138,43,226,.18), rgba(230,0,168,.12), rgba(20,217,255,.10)), #121A28";
    }

    return card;
  }

  function fillMusicCard(post) {
    const card = getTemplate(DOM.templates.music);
    if (!card) return null;

    const link = card.querySelector(".pr-video-card__link");
    const img = card.querySelector(".pr-video-card__img");
    const typeEl = card.querySelector(".pr-video-card__type");
    const titleEl = card.querySelector(".pr-video-card__title");
    const durationEl = card.querySelector(".pr-video-card__duration");
    const thumbWrap = card.querySelector(".pr-video-card__thumb");

    ensureHref(link, post.url);

    const thumb = validField(getVideoThumb(post.doc));
    if (thumb) {
      img.src = thumb;
      img.alt = post.title || "";
      img.style.display = "";
    } else {
      img.removeAttribute("src");
      img.alt = post.title || "";
      img.style.display = "none";
    }

    typeEl.textContent = extractVideoType(post.doc);
    titleEl.textContent = extractVideoTitle(post, post.doc);

    const duration = extractVideoDuration(post.doc);
    if (duration) {
      durationEl.textContent = duration;
      durationEl.style.display = "";
    } else {
      durationEl.style.display = "none";
    }

    if (!thumb && thumbWrap) {
      thumbWrap.style.background =
        "linear-gradient(135deg, rgba(138,43,226,.18), rgba(230,0,168,.12), rgba(20,217,255,.10)), #121A28";
    }

    return card;
  }

  function fillNewsCard(post) {
    const card = getTemplate(DOM.templates.news);
    if (!card) return null;

    const link = card.querySelector(".pr-news-item__link");
    const img = card.querySelector(".pr-news-item__img");
    const badgeEl = card.querySelector(".pr-news-item__badge");
    const titleEl = card.querySelector(".pr-news-item__title");
    const excerptEl = card.querySelector(".pr-news-item__excerpt");
    const categoryEl = card.querySelector(".pr-news-item__category");
    const dateEl = card.querySelector(".pr-news-item__date");
    const timeEl = card.querySelector(".pr-news-item__time");
    const thumbWrap = card.querySelector(".pr-news-item__thumb");

    ensureHref(link, post.url);

    const thumb = validField(getNewsThumb(post.doc));
    if (thumb) {
      img.src = thumb;
      img.alt = post.title || "";
      img.style.display = "";
    } else {
      img.removeAttribute("src");
      img.alt = post.title || "";
      img.style.display = "none";
    }

    badgeEl.textContent = extractNewsBadge(post.doc);
    titleEl.textContent = post.title || "";
    excerptEl.textContent = extractNewsExcerpt(post, post.doc);
    categoryEl.textContent = extractNewsCategory(post.doc);

    const { dateText, timeText } = extractNewsDateTime(post);
    dateEl.textContent = dateText;
    timeEl.textContent = timeText;

    if (!thumb && thumbWrap) {
      thumbWrap.style.background =
        "linear-gradient(135deg, rgba(138,43,226,.18), rgba(230,0,168,.12), rgba(20,217,255,.10)), #121A28";
    }

    return card;
  }

  function fillRelatedCard(profile) {
    const card = getTemplate(DOM.templates.related);
    if (!card) return null;

    const link = card.querySelector(".pr-related-card");
    const img = card.querySelector(".pr-related-card__img");

    ensureHref(link, profile.url);

    const photo = validField(profile.photo);
    if (photo) {
      img.src = photo;
      img.alt = profile.name || "";
      img.style.display = "";
    } else {
      img.removeAttribute("src");
      img.alt = profile.name || "";
      img.style.display = "none";
    }

    return card;
  }

  function buildFilmographyItems(posts) {
    const items = [];

    for (const post of posts) {
      const matches = extractContentRoleMatches(post.doc, state.currentId);
      if (!matches.length) continue;

      const roles = uniqueBy(
        matches.map((m) => cleanText(m.role)).filter(Boolean),
        (r) => r.toLowerCase()
      );

      items.push({
        post,
        role: roles.join(" • ") || state.currentProfession || "",
      });
    }

    return items;
  }

  function renderFilmographyTab(tabName, reset = true) {
    const grid = DOM.filmographyGrids[tabName];
    const button = DOM.filmographyViewMoreButtons[tabName];
    const tabItems = tabName === "series" ? state.seriesItems : state.moviesItems;

    if (!grid || !button) return;

    if (reset) {
      grid.innerHTML = "";
      state.renderCursor[tabName] = 0;
    }

    const start = state.renderCursor[tabName];
    const end = Math.min(start + CONFIG.filmographyPageSize, tabItems.length);
    const slice = tabItems.slice(start, end);

    for (const item of slice) {
      const card = fillFilmographyCard(item.post, item.role);
      if (card) grid.appendChild(card);
    }

    state.renderCursor[tabName] = end;

    const hasAny = tabItems.length > 0;
    const hasMore = end < tabItems.length;

    DOM.filmographyTabPanes[tabName]?.classList.toggle("pr-has-data", hasAny);
    button.style.display = hasMore ? "" : "none";
  }

  function activateFilmographyTab(tabName) {
    state.activeTab = tabName;

    for (const name of ["series", "movies"]) {
      const pane = DOM.filmographyTabPanes[name];
      const btn = activeTabButton(name);
      if (!pane) continue;

      const isActive = name === tabName;
      pane.classList.toggle("pr-active", isActive);
      btn?.classList.toggle("pr-active", isActive);
      btn?.setAttribute("aria-selected", isActive ? "true" : "false");
    }

    if (state.renderCursor[tabName] === 0 && (tabName === "series" ? state.seriesItems.length : state.moviesItems.length)) {
      renderFilmographyTab(tabName, true);
    }
  }

  function buildMusicItems(posts) {
    return posts.filter((post) => extractAnyVideoIdMatch(post.doc, state.currentId));
  }

  function renderMusicSection() {
    if (!DOM.musicSection || !DOM.musicGrid || !DOM.musicViewMore) return;

    DOM.musicGrid.innerHTML = "";
    state.renderCursor.music = 0;

    const items = state.musicItems;
    const slice = items.slice(0, CONFIG.musicPageSize);

    for (const post of slice) {
      const card = fillMusicCard(post);
      if (card) DOM.musicGrid.appendChild(card);
    }

    state.renderCursor.music = slice.length;

    const hasAny = items.length > 0;
    DOM.musicSection.classList.toggle("pr-hidden", !hasAny);
    DOM.musicSection.style.display = hasAny ? "" : "none";

    DOM.musicViewMore.style.display = items.length > CONFIG.musicPageSize ? "" : "none";
  }

  function loadMoreMusic() {
    const start = state.renderCursor.music;
    const end = Math.min(start + CONFIG.musicPageSize, state.musicItems.length);
    const slice = state.musicItems.slice(start, end);

    for (const post of slice) {
      const card = fillMusicCard(post);
      if (card) DOM.musicGrid.appendChild(card);
    }

    state.renderCursor.music = end;
    DOM.musicViewMore.style.display = state.renderCursor.music < state.musicItems.length ? "" : "none";
  }

  function buildNewsItems(posts) {
    return posts;
  }

  function renderNewsSection() {
    if (!DOM.newsSection || !DOM.newsList) return;

    DOM.newsList.innerHTML = "";

    for (const post of state.newsItems) {
      const card = fillNewsCard(post);
      if (card) DOM.newsList.appendChild(card);
    }

    const hasAny = state.newsItems.length > 0;
    DOM.newsSection.classList.toggle("pr-has-data", hasAny);
  }

  function collectConnectionsFromOriginals(posts) {
    const counts = new Map();

    for (const post of posts) {
      const idsInPost = [...post.doc.querySelectorAll(".content-crew-member, .content-cast-member")]
        .map((row) => normalizeId(getText(row, ".cc-id")))
        .filter(Boolean);

      if (!idsInPost.includes(state.currentId)) continue;

      for (const id of idsInPost) {
        if (!id || id === state.currentId) continue;
        counts.set(id, (counts.get(id) || 0) + 1);
      }
    }

    return counts;
  }

  function buildProfileMap(castCrewPosts) {
    const map = new Map();

    for (const post of castCrewPosts) {
      const profile = extractCastProfile(post);
      if (!profile) continue;
      if (!map.has(profile.id)) {
        map.set(profile.id, profile);
      }
    }

    return map;
  }

  function buildRelatedMembers(originalsPosts, castCrewPosts) {
    const profileMap = buildProfileMap(castCrewPosts);
    const counts = collectConnectionsFromOriginals(originalsPosts);

    const relatedFromCounts = [...counts.entries()]
      .sort((a, b) => {
        const diff = b[1] - a[1];
        if (diff !== 0) return diff;
        const nameA = cleanText(profileMap.get(a[0])?.name || a[0]).toLowerCase();
        const nameB = cleanText(profileMap.get(b[0])?.name || b[0]).toLowerCase();
        return nameA.localeCompare(nameB);
      })
      .map(([id, count]) => {
        const profile = profileMap.get(id);
        if (!profile) return null;
        return {
          ...profile,
          count,
          related: true,
        };
      })
      .filter(Boolean);

    const used = new Set(relatedFromCounts.map((item) => item.id));

    const fallbackProfiles = shuffle(
      [...profileMap.values()].filter((p) => p.id !== state.currentId && !used.has(p.id))
    ).map((profile) => ({
      ...profile,
      count: 0,
      related: false,
    }));

    const merged = [...relatedFromCounts];

    for (const profile of fallbackProfiles) {
      if (merged.length >= CONFIG.relatedMax) break;
      merged.push(profile);
      used.add(profile.id);
    }

    return merged.slice(0, CONFIG.relatedMax);
  }

  function renderRelatedMembers() {
    if (!DOM.relatedRail) return;

    DOM.relatedRail.innerHTML = "";

    for (const profile of state.relatedItems) {
      const card = fillRelatedCard(profile);
      if (card) DOM.relatedRail.appendChild(card);
    }

    const hasAny = state.relatedItems.length > 0;
    if (DOM.relatedSection) {
      DOM.relatedSection.classList.toggle("pr-hidden", !hasAny);
      DOM.relatedSection.style.display = hasAny ? "" : "none";
    }
  }

  function setupSocialLinks(metaRoot) {
    const socialMap = [
      { selector: ".pr-social-link.pr-instagram", meta: ".cc-instagram", icon: "fa-brands fa-instagram", label: "Instagram" },
      { selector: ".pr-social-link.pr-facebook", meta: ".cc-facebook", icon: "fa-brands fa-facebook-f", label: "Facebook" },
      { selector: ".pr-social-link.pr-twitter", meta: ".cc-twitter", icon: "fa-brands fa-x-twitter", label: "X" },
      { selector: ".pr-social-link.pr-youtube", meta: ".cc-youtube", icon: "fa-brands fa-youtube", label: "YouTube" },
      { selector: ".pr-social-link.pr-threads", meta: ".cc-threads", icon: "fa-brands fa-threads", label: "Threads" },
    ];

    let visibleCount = 0;

    for (const item of socialMap) {
      const linkEl = document.querySelector(item.selector);
      if (!linkEl) continue;

      const url = validField(getText(metaRoot, item.meta));
      if (url) {
        linkEl.href = url;
        linkEl.target = "_blank";
        linkEl.rel = "noopener noreferrer";
        linkEl.innerHTML = `<i class="${item.icon}" aria-hidden="true"></i>`;
        linkEl.setAttribute("aria-label", item.label);
        linkEl.title = item.label;

        linkEl.style.display = "inline-flex";
        linkEl.style.alignItems = "center";
        linkEl.style.justifyContent = "center";
        linkEl.style.width = "42px";
        linkEl.style.height = "42px";
        linkEl.style.borderRadius = "999px";
        linkEl.style.background = "rgba(255,255,255,.06)";
        linkEl.style.color = "#fff";
        linkEl.style.fontSize = "17px";
        linkEl.style.flex = "0 0 auto";

        visibleCount += 1;
      } else {
        linkEl.removeAttribute("href");
        linkEl.style.display = "none";
      }
    }

    toggleEl(DOM.heroSocials, visibleCount > 0);
  }

  function buildPageStructure() {
    if (!DOM.page) return;

    const about = DOM.aboutSection;
    const filmography = DOM.filmographySection;
    const music = DOM.musicSection;
    const news = DOM.newsSection;
    const related = DOM.relatedSection;

    if (!about || !filmography || !music || !news || !related) return;

    let layout = DOM.page.querySelector(".pr-cast-layout");
    let mainCol = DOM.page.querySelector(".pr-cast-main");
    let sideCol = DOM.page.querySelector(".pr-cast-sidebar");

    if (!layout) {
      layout = document.createElement("div");
      layout.className = "pr-cast-layout";

      mainCol = document.createElement("div");
      mainCol.className = "pr-cast-main";

      sideCol = document.createElement("div");
      sideCol.className = "pr-cast-sidebar";

      layout.append(mainCol, sideCol);

      DOM.page.insertBefore(layout, about);

      mainCol.append(about, filmography);
      sideCol.append(music, news, related);
    }

    if (DOM.heroContent && DOM.heroBannerWrap && DOM.heroProfile) {
      let profileBox = DOM.heroBannerWrap.querySelector(".pr-cast-hero__profile-box");
      if (!profileBox) {
        profileBox = document.createElement("div");
        profileBox.className = "pr-cast-hero__profile-box";
        DOM.heroBannerWrap.appendChild(profileBox);
      }

      profileBox.append(DOM.heroProfile, DOM.heroContent);

      profileBox.style.position = "absolute";
      profileBox.style.left = "20px";
      profileBox.style.right = "20px";
      profileBox.style.bottom = "20px";
      profileBox.style.zIndex = "4";
      profileBox.style.display = "flex";
      profileBox.style.alignItems = "flex-end";
      profileBox.style.gap = "18px";
      profileBox.style.maxWidth = "calc(100% - 40px)";
      profileBox.style.minWidth = "0";

      DOM.heroProfile.style.width = "120px";
      DOM.heroProfile.style.height = "120px";
      DOM.heroProfile.style.aspectRatio = "1 / 1";
      DOM.heroProfile.style.borderRadius = "10px";
      DOM.heroProfile.style.overflow = "hidden";
      DOM.heroProfile.style.flex = "0 0 auto";

      DOM.heroContent.style.display = "flex";
      DOM.heroContent.style.flexDirection = "column";
      DOM.heroContent.style.alignItems = "flex-start";
      DOM.heroContent.style.justifyContent = "flex-end";
      DOM.heroContent.style.minWidth = "0";
      DOM.heroContent.style.padding = "0";
      DOM.heroContent.style.margin = "0";
    }

    if (DOM.heroBannerWrap) {
      DOM.heroBannerWrap.style.position = "relative";
      DOM.heroBannerWrap.style.overflow = "hidden";
    }

    if (DOM.heroBanner) {
      DOM.heroBanner.style.display = "block";
      DOM.heroBanner.style.width = "100%";
      DOM.heroBanner.style.height = "100%";
      DOM.heroBanner.style.objectFit = "cover";
      DOM.heroBanner.style.objectPosition = "center";
    }

    if (DOM.page) {
      DOM.page.style.width = "100%";
      DOM.page.style.overflowX = "hidden";
      DOM.page.style.display = "flex";
      DOM.page.style.flexDirection = "column";
      DOM.page.style.gap = "22px";
    }

    if (layout) {
      layout.style.width = "100%";
      layout.style.overflowX = "hidden";
    }

    if (mainCol) {
      mainCol.style.minWidth = "0";
    }

    if (sideCol) {
      sideCol.style.minWidth = "0";
      sideCol.style.display = "flex";
      sideCol.style.flexDirection = "column";
      sideCol.style.gap = "32px";
    }

    document.querySelectorAll(".pr-section__title").forEach((el) => {
      el.style.paddingLeft = "10px";
    });
  }

  function applyResponsiveLayout() {
    const layout = DOM.page?.querySelector(".pr-cast-layout");
    const mainCol = DOM.page?.querySelector(".pr-cast-main");
    const sideCol = DOM.page?.querySelector(".pr-cast-sidebar");
    const profileBox = DOM.heroBannerWrap?.querySelector(".pr-cast-hero__profile-box");

    if (layout && mainCol && sideCol) {
      const isDesktop = window.innerWidth >= 992;

      layout.style.display = isDesktop ? "grid" : "block";
      layout.style.gridTemplateColumns = isDesktop ? "55% 45%" : "";
      layout.style.gap = isDesktop ? "22px 20px" : "18px";
      layout.style.alignItems = "start";

      mainCol.style.display = "flex";
      mainCol.style.flexDirection = "column";
      mainCol.style.gap = "22px";
      mainCol.style.minWidth = "0";

      sideCol.style.display = "flex";
      sideCol.style.flexDirection = "column";
      sideCol.style.gap = "32px";
      sideCol.style.minWidth = "0";
    }

    if (profileBox) {
      const isMobile = window.innerWidth <= 768;
      profileBox.style.left = isMobile ? "14px" : "20px";
      profileBox.style.right = isMobile ? "14px" : "20px";
      profileBox.style.bottom = isMobile ? "14px" : "20px";
      profileBox.style.gap = isMobile ? "12px" : "18px";
      profileBox.style.maxWidth = isMobile ? "calc(100% - 28px)" : "calc(100% - 40px)";
      profileBox.style.alignItems = "flex-end";
      profileBox.style.flexWrap = "nowrap";
    }

    if (DOM.heroProfile) {
      const isMobile = window.innerWidth <= 768;
      DOM.heroProfile.style.width = isMobile ? "104px" : "120px";
      DOM.heroProfile.style.height = isMobile ? "104px" : "120px";
    }

    document.documentElement.style.overflowX = "hidden";
    document.body.style.overflowX = "hidden";
  }

  function readCastMeta() {
    const metaRoot = DOM.castMeta || document;
    state.currentId = normalizeId(getText(metaRoot, ".cc-id"));
    state.currentName = cleanText(getText(metaRoot, ".cc-name"));
    state.currentProfession = cleanText(getText(metaRoot, ".cc-profession"));
    state.currentNewsLabel = cleanText(getText(metaRoot, ".cc-news-label"));
    const aiFlag = normalizeId(getText(metaRoot, ".cc-ai")) === "yes";

    if (state.currentName) {
      document.title = `${state.currentName} | Cast & Crew`;
    }

    setText(DOM.heroName, state.currentName);
    setText(DOM.heroProfession, state.currentProfession);
    setText(DOM.aboutText, getText(metaRoot, ".cc-about"));

    setImgOrHide(DOM.heroBanner, getText(metaRoot, ".cc-cover"), state.currentName);
    setImgOrHide(DOM.heroProfile, getText(metaRoot, ".cc-photo"), state.currentName);

    toggleEl(DOM.heroAiBadge, aiFlag);
    toggleEl(DOM.aboutAiNote, aiFlag);

    setupSocialLinks(metaRoot);

    const viewAllHref = state.currentNewsLabel
      ? `/p/news.html?category=${encodeURIComponent(CONFIG.newsDefaultCategory)}&value=${encodeURIComponent(state.currentNewsLabel)}`
      : "";

    if (DOM.newsViewAll) {
      if (viewAllHref) {
        DOM.newsViewAll.href = viewAllHref;
        DOM.newsViewAll.style.display = "";
      } else {
        DOM.newsViewAll.style.display = "none";
      }
    }
  }

  async function initData() {
    const seriesLabel = "series";
    const moviesLabel = "movies";
    const musicLabel = "musicvideo";
    const originalsLabel = "Originals";
    const castcrewLabel = "castcrew";
    const newsLabel = state.currentNewsLabel || "";

    const [
      seriesPosts,
      moviesPosts,
      musicPosts,
      originalsPosts,
      castCrewPosts,
      newsPosts,
    ] = await Promise.all([
      fetchPostsByLabel(seriesLabel),
      fetchPostsByLabel(moviesLabel),
      fetchPostsByLabel(musicLabel),
      fetchPostsByLabel(originalsLabel),
      fetchPostsByLabel(castcrewLabel),
      newsLabel ? fetchPostsByLabel(newsLabel) : Promise.resolve([]),
    ]);

    state.seriesItems = buildFilmographyItems(seriesPosts);
    state.moviesItems = buildFilmographyItems(moviesPosts);
    state.musicItems = buildMusicItems(musicPosts);
    state.newsItems = buildNewsItems(newsPosts);
    state.relatedItems = buildRelatedMembers(originalsPosts, castCrewPosts);
    state.castCrewProfiles = buildProfileMap(castCrewPosts);

    renderFilmographyTab("series", true);
    renderFilmographyTab("movies", true);
    activateFilmographyTab("series");

    renderMusicSection();
    renderNewsSection();
    renderRelatedMembers();

    const seriesHasData = state.seriesItems.length > 0;
    const moviesHasData = state.moviesItems.length > 0;

    DOM.filmographyTabPanes.series?.classList.toggle("pr-has-data", seriesHasData);
    DOM.filmographyTabPanes.movies?.classList.toggle("pr-has-data", moviesHasData);

    if (!seriesHasData && moviesHasData) {
      activateFilmographyTab("movies");
    }
  }

  function bindEvents() {
    for (const btn of DOM.filmographyTabButtons) {
      btn.addEventListener("click", () => {
        const tabName = cleanText(btn.dataset.tabTarget);
        if (!tabName || !DOM.filmographyTabPanes[tabName]) return;
        activateFilmographyTab(tabName);
      });
    }

    DOM.filmographyViewMoreButtons.series?.addEventListener("click", () => {
      renderFilmographyTab("series", false);
    });

    DOM.filmographyViewMoreButtons.movies?.addEventListener("click", () => {
      renderFilmographyTab("movies", false);
    });

    DOM.musicViewMore?.addEventListener("click", () => {
      loadMoreMusic();
    });

    window.addEventListener("resize", applyResponsiveLayout);
  }

  async function boot() {
    readCastMeta();
    buildPageStructure();
    bindEvents();
    applyResponsiveLayout();

    try {
      await initData();
      applyResponsiveLayout();
    } catch (err) {
      DOM.filmographyTabPanes.series?.classList.remove("pr-has-data");
      DOM.filmographyTabPanes.movies?.classList.remove("pr-has-data");
      DOM.newsSection?.classList.remove("pr-has-data");

      if (DOM.musicSection) {
        DOM.musicSection.classList.add("pr-hidden");
        DOM.musicSection.style.display = "none";
      }

      if (DOM.relatedSection) {
        DOM.relatedSection.classList.add("pr-hidden");
        DOM.relatedSection.style.display = "none";
      }

      applyResponsiveLayout();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
