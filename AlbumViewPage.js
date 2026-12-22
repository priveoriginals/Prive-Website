(function () {
  "use strict";
if (!document.querySelector(".avp-page")) {
    return;
}
  const AVP = {
    state: {
      album: null,
      feedCache: new Map(),
      descriptionFullText: ""
    },

    SEL: {
      meta: "#album-view-post-meta",

      heroBanner: ".avp-hero__banner",
      heroPoster: ".avp-hero__poster",
      heroTitle: ".avp-hero__title",
      heroArtist: ".avp-hero__artist",
      heroYear: ".avp-hero__year",
      heroLanguage: ".avp-hero__language",
      heroTracks: ".avp-hero__tracks",
      heroDuration: ".avp-hero__duration",
      heroLabel: ".avp-hero__label",
      heroDesc: ".avp-hero__desc",
      readMoreInline: "#avp-read-more-inline",

      playerWrap: "#avp-player-wrap",
      playerFrame: "#avp-player-frame",
      playerTitle: "#avp-player-title",

      trackCount: "#avp-track-count",
      trackList: "#avp-track-list",
      trackItem: ".avp-track",

      aboutSection: "#avp-about",
      aboutBox: ".avp-about__box",
      aboutAlbum: "#avp-about-album",
      aboutDesc: "#avp-about-desc",
      aboutDirector: "#avp-about-director",
      aboutLyricist: "#avp-about-lyricist",
      aboutSinger: "#avp-about-singer",
      aboutMusicDirector: "#avp-about-music-director",
      aboutProducer: "#avp-about-producer",
      aboutCast: "#avp-about-cast",
      aboutLabel: "#avp-about-label",
      aboutProduction: "#avp-about-production",
      aboutLanguage: "#avp-about-language",
      aboutGenre: "#avp-about-genre",
      aboutYear: "#avp-about-year",
      aboutTracks: "#avp-about-tracks",
      aboutDuration: "#avp-about-duration",

      recentAlbums: "#avp-recent-albums",
      relatedAlbums: "#avp-related-albums",
      trendingAlbums: "#avp-trending-albums",
      latestVideos: "#avp-latest-videos",
      latestNews: "#avp-latest-news",

      adSlot: "#avp-ad-slot"
    }
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function cleanText(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function escapeHtml(value) {
    return cleanText(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getText(root, selector, fallback = "") {
    const el = $(selector, root);
    return el ? cleanText(el.textContent) : fallback;
  }

  function getImageSrc(root, selector, fallback = "") {
    const el = $(selector, root);
    if (!el) return fallback;

    const tag = (el.tagName || "").toLowerCase();

    if (tag === "img") {
      return cleanText(el.getAttribute("src") || el.src || fallback);
    }

    const innerImg = el.querySelector ? el.querySelector("img") : null;
    if (innerImg) {
      return cleanText(innerImg.getAttribute("src") || innerImg.src || fallback);
    }

    return cleanText(
      el.getAttribute("src") ||
      el.getAttribute("data-src") ||
      fallback
    );
  }

  function getFirstLink(entry) {
    const links = entry && entry.link ? entry.link : [];
    for (const link of links) {
      if (link.rel === "alternate" && link.href) return link.href;
    }
    return "#";
  }

  function domFromEntry(entry) {
    const html =
      (entry && entry.content && entry.content.$t) ||
      (entry && entry.summary && entry.summary.$t) ||
      "";
    const parser = new DOMParser();
    return parser.parseFromString(`<div>${html}</div>`, "text/html");
  }

  function renderEmpty(container, message) {
    if (!container) return;
    container.innerHTML = `<div style="padding:16px 0;color:#c7ccda;font-size:.95rem;">${escapeHtml(message)}</div>`;
  }

  function youtubeEmbedUrl(videoId, autoplay = true) {
    if (!videoId) return "";
    const params = new URLSearchParams({
      autoplay: autoplay ? "1" : "0",
      playsinline: "1",
      rel: "0",
      modestbranding: "1",
      iv_load_policy: "3"
    });
    return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`;
  }

  function scrollToElement(el, offset = 18) {
    if (!el) return;
    const top = Math.max(0, window.pageYOffset + el.getBoundingClientRect().top - offset);
    window.scrollTo({ top, behavior: "smooth" });
  }

  function revealPlayer() {
    const wrap = $(AVP.SEL.playerWrap);
    if (!wrap) return;

    if (wrap.style.display === "none" || getComputedStyle(wrap).display === "none") {
      wrap.style.display = "";
      wrap.style.opacity = "0";
      wrap.style.transform = "translateY(12px)";
      wrap.style.transition = "opacity .25s ease, transform .25s ease";

      requestAnimationFrame(() => {
        wrap.style.opacity = "1";
        wrap.style.transform = "translateY(0)";
      });
    }
  }

  function buildPeopleLine(items) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return "—";

    return list
      .map((item) => {
        const href = item.href || "#";
        const name = escapeHtml(item.name || "");
        const target = href && href !== "#" ? ` href="${href}"` : "";
        const dataId = item.id ? ` data-id="${escapeHtml(item.id)}"` : "";
        return `<a class="avp-about-link"${target}${dataId}>${name}</a>`;
      })
      .join(", ");
  }

  function parseAlbumMeta(root) {
    const crew = $$(".avp-crew-list a", root)
      .map((el) => {
        const classes = (el.className || "").split(/\s+/).filter(Boolean);
        const role = classes.find((c) => c.startsWith("avp-")) || "";
        return {
          name: cleanText(el.textContent),
          href: cleanText(el.getAttribute("href") || ""),
          id: cleanText(el.getAttribute("data-id") || ""),
          role
        };
      })
      .filter((x) => x.name);

    const cast = $$(".avp-cast-list a", root)
      .map((el) => ({
        name: cleanText(el.textContent),
        href: cleanText(el.getAttribute("href") || ""),
        id: cleanText(el.getAttribute("data-id") || ""),
        role: "avp-cast"
      }))
      .filter((x) => x.name);

    return {
      banner: getText(root, ".avp-album-banner", ""),
      poster: getText(root, ".avp-album-poster", ""),
      title: getText(root, ".avp-album-title", ""),
      artist: getText(root, ".avp-album-artist", ""),
      year: getText(root, ".avp-album-year", ""),
      language: getText(root, ".avp-album-language", ""),
      label: getText(root, ".avp-album-label", ""),
      genre: getText(root, ".avp-album-genre", ""),
      totalSongs: getText(root, ".avp-album-total-songs", ""),
      totalDuration: getText(root, ".avp-album-total-duration", ""),
      videoLabel: getText(root, ".avp-album-video-label", ""),
      desc: getText(root, ".avp-album-desc", ""),
      crew,
      cast
    };
  }

  function fitHeroDescription(fullText) {
    const descEl = $(AVP.SEL.heroDesc);
    if (!descEl) return;

    const raw = cleanText(fullText || "");
    AVP.state.descriptionFullText = raw;

    if (!raw) {
      descEl.textContent = "";
      return;
    }

    const render = () => {
      const width = descEl.clientWidth || descEl.getBoundingClientRect().width || 600;
      const computed = window.getComputedStyle(descEl);
      const fontSize = parseFloat(computed.fontSize) || 13;
      let lineHeight = parseFloat(computed.lineHeight);
      if (!Number.isFinite(lineHeight)) lineHeight = fontSize * 1.55;

      const maxHeight = lineHeight * 3 + 2;
      const measure = document.createElement("div");
      measure.style.position = "absolute";
      measure.style.left = "-99999px";
      measure.style.top = "0";
      measure.style.visibility = "hidden";
      measure.style.pointerEvents = "none";
      measure.style.width = `${Math.max(280, width)}px`;
      measure.style.fontSize = computed.fontSize;
      measure.style.fontFamily = computed.fontFamily;
      measure.style.fontWeight = computed.fontWeight;
      measure.style.lineHeight = computed.lineHeight;
      measure.style.letterSpacing = computed.letterSpacing;
      measure.style.whiteSpace = "normal";
      measure.style.wordBreak = "break-word";

      const buildHtml = (text) => `${escapeHtml(text)}...<a href="#avp-about" class="avp-read-more-inline" id="avp-read-more-inline">Read More</a>`;

      const fits = (text) => {
        measure.innerHTML = buildHtml(text);
        document.body.appendChild(measure);
        const ok = measure.scrollHeight <= maxHeight;
        measure.remove();
        return ok;
      };

      if (fits(raw)) {
        descEl.textContent = raw;
        return;
      }

      let low = 0;
      let high = raw.length;
      let best = 0;

      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const candidate = raw.slice(0, mid).trim();
        if (fits(candidate)) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }

      let cut = raw.slice(0, best).trim();
      const lastSpace = cut.lastIndexOf(" ");
      if (lastSpace > 40) {
        const wordSafe = cut.slice(0, lastSpace).trim();
        if (fits(wordSafe)) cut = wordSafe;
      }

      if (!cut) cut = raw.slice(0, 60).trim();

      descEl.innerHTML = buildHtml(cut);
      bindReadMore();
    };

    requestAnimationFrame(() => requestAnimationFrame(render));
  }

  function bindReadMore() {
    const link = $(AVP.SEL.readMoreInline);
    const aboutSection = $(AVP.SEL.aboutSection);
    const aboutBox = $(AVP.SEL.aboutBox);
    if (!link || !aboutSection || !aboutBox) return;

    link.onclick = (e) => {
      e.preventDefault();
      aboutSection.scrollIntoView({ behavior: "smooth", block: "start" });

      const desktop = window.matchMedia("(min-width: 1025px)").matches;
      const previousShadow = aboutBox.style.boxShadow;

      aboutBox.style.transition = "box-shadow .28s ease, transform .28s ease";
      aboutBox.style.boxShadow = desktop
        ? "0 0 0 1px rgba(255,255,255,.08), 0 0 0 2px rgba(139,43,226,.35), 0 0 28px rgba(139,43,226,.25)"
        : "0 0 0 1px rgba(139,43,226,.25), 0 0 18px rgba(139,43,226,.18)";

      window.setTimeout(() => {
        aboutBox.style.boxShadow = previousShadow || "";
      }, 1800);
    };
  }

  function renderHero(album) {
    const banner = $(AVP.SEL.heroBanner);
    const poster = $(AVP.SEL.heroPoster);

    if (banner && album.banner) {
      banner.style.backgroundImage = `
        linear-gradient(180deg, rgba(5,5,10,.12), rgba(5,5,10,.86)),
        linear-gradient(135deg, rgba(138,43,226,.22), rgba(230,0,168,.12), rgba(20,217,255,.08)),
        url("${album.banner}")
      `;
      banner.style.backgroundSize = "cover";
      banner.style.backgroundPosition = "center";
    }

    if (poster && album.poster) {
      poster.src = album.poster;
      poster.alt = album.title ? `${album.title} Poster` : "Album Poster";
    }

    const title = $(AVP.SEL.heroTitle);
    const artist = $(AVP.SEL.heroArtist);
    const year = $(AVP.SEL.heroYear);
    const language = $(AVP.SEL.heroLanguage);
    const tracks = $(AVP.SEL.heroTracks);
    const duration = $(AVP.SEL.heroDuration);
    const label = $(AVP.SEL.heroLabel);

    if (title && album.title) title.textContent = album.title;
    if (artist && album.artist) artist.textContent = album.artist;
    if (year && album.year) year.textContent = album.year;
    if (language && album.language) language.textContent = album.language;
    if (tracks) tracks.textContent = `Tracks: ${album.totalSongs || "0"}`;
    if (duration) duration.textContent = album.totalDuration || "00:00";
    if (label && album.label) label.textContent = album.label;

    fitHeroDescription(album.desc || "");
  }

  function renderAbout(album) {
    const set = (selector, html) => {
      const el = $(selector);
      if (el) el.innerHTML = html || "—";
    };

    set(AVP.SEL.aboutAlbum, escapeHtml(album.title || "—"));
    set(AVP.SEL.aboutDesc, escapeHtml(album.desc || "—"));
    set(AVP.SEL.aboutDirector, buildPeopleLine(album.crew.filter((x) => x.role === "avp-director")));
    set(AVP.SEL.aboutLyricist, buildPeopleLine(album.crew.filter((x) => x.role === "avp-lyricist")));
    set(AVP.SEL.aboutSinger, buildPeopleLine(album.crew.filter((x) => x.role === "avp-singer")));
    set(AVP.SEL.aboutMusicDirector, buildPeopleLine(album.crew.filter((x) => x.role === "avp-music-director")));
    set(AVP.SEL.aboutProducer, buildPeopleLine(album.crew.filter((x) => x.role === "avp-producer")));
    set(AVP.SEL.aboutLabel, buildPeopleLine(album.crew.filter((x) => x.role === "avp-label")));
    set(AVP.SEL.aboutProduction, buildPeopleLine(album.crew.filter((x) => x.role === "avp-production")));
    set(AVP.SEL.aboutCast, buildPeopleLine(album.cast));
    set(AVP.SEL.aboutLanguage, escapeHtml(album.language || "—"));
    set(AVP.SEL.aboutGenre, escapeHtml(album.genre || "—"));
    set(AVP.SEL.aboutYear, escapeHtml(album.year || "—"));
    set(AVP.SEL.aboutTracks, escapeHtml(album.totalSongs || "—"));
    set(AVP.SEL.aboutDuration, escapeHtml(album.totalDuration || "—"));
  }

  function renderTrackCard(track, index) {
    const article = document.createElement("article");
    article.className = "avp-track";
    article.dataset.youtubeId = track.youtubeId || "";
    article.dataset.title = track.title || "";
    article.dataset.duration = track.duration || "";
    article.dataset.thumb = track.thumb || "";
    article.dataset.artist = track.artist || "";
    article.dataset.crew = track.crew || "";
    article.dataset.cast = track.cast || "";
    article.dataset.track = track.trackNo || "";

    article.innerHTML = `
      <div class="avp-track__no">${track.trackNo || index + 1}</div>

      <div class="avp-track__thumb-wrap">
        <img class="avp-track__thumb" src="${track.thumb || ""}" alt="${escapeHtml(track.title || "Track Thumbnail")}" loading="lazy" decoding="async" />
        <span class="avp-track__duration">${track.duration || "00:00"}</span>
        <span class="avp-track__play"><i class="fa-solid fa-play"></i></span>
      </div>

      <div class="avp-track__body">
        <h3 class="avp-track__title">${escapeHtml(track.title || "Track Title")}</h3>
        <div class="avp-track__meta">
          ${track.artist ? `<span class="avp-track__artist">${escapeHtml(track.artist)}</span>` : ""}
          ${track.artist && (track.crew || track.cast) ? `<span class="avp-track__sep">•</span>` : ""}
          ${track.crew ? `<span class="avp-track__crew">${escapeHtml(track.crew)}</span>` : ""}
          ${track.crew && track.cast ? `<span class="avp-track__sep">•</span>` : ""}
          ${track.cast ? `<span class="avp-track__cast">${escapeHtml(track.cast)}</span>` : ""}
        </div>
      </div>
    `;

    article.addEventListener("click", () => playTrack(article, true));
    return article;
  }

  function playTrack(trackEl, shouldScroll = true) {
    if (!trackEl) return;

    const youtubeId = cleanText(trackEl.dataset.youtubeId || "");
    if (!youtubeId) return;

    const frame = $(AVP.SEL.playerFrame);
    const title = $(AVP.SEL.playerTitle);
    const wrap = $(AVP.SEL.playerWrap);

    if (!frame) return;

    revealPlayer();
    frame.src = youtubeEmbedUrl(youtubeId, true);

    if (title) title.textContent = cleanText(trackEl.dataset.title || "Now Playing");

    $$(AVP.SEL.trackItem).forEach((el) => el.classList.remove("is-active"));
    trackEl.classList.add("is-active");

    if (shouldScroll && wrap) {
      window.setTimeout(() => scrollToElement(wrap, 18), 80);
    }
  }

  function parseTrackEntry(entry) {
    const dom = domFromEntry(entry);

    const title = getText(dom, ".video-title", cleanText(entry?.title?.$t || ""));
    const youtubeId =
      getText(dom, ".video-youtube-id", "") ||
      cleanText(entry?.media$group?.yt$videoid?.$t || "");

    const thumb =
      getImageSrc(dom, "img.video-thumbnail", "") ||
      getImageSrc(dom, ".video-thumbnail img", "") ||
      getImageSrc(dom, ".video-thumbnail", "") ||
      cleanText(entry?.media$thumbnail?.url || "");

    const duration = getText(dom, ".video-duration", "");
    const trackNo = getText(dom, ".music-track", "");

    const crewNames = $$(".video-crew-list .video-created-by, .video-crew-list .video-lyricist", dom)
      .slice(0, 2)
      .map((el) => cleanText(el.textContent))
      .filter(Boolean);

    const castNames = $$(".video-cast-list .video-cast", dom)
      .slice(0, 2)
      .map((el) => cleanText(el.textContent))
      .filter(Boolean);

    return {
      title,
      youtubeId,
      thumb,
      duration,
      trackNo,
      artist: crewNames[0] || "",
      crew: crewNames[1] || "",
      cast: castNames.join(" • ")
    };
  }

  function renderAlbumCard(album) {
    return `
      <article class="avp-album-card">
        <a class="avp-album-card__link" href="${album.url || "#"}">
          <img class="avp-album-card__thumb" src="${album.poster || ""}" alt="${escapeHtml(album.title || "Album")}" loading="lazy" decoding="async" />
          <h3 class="avp-album-card__title">${escapeHtml(album.title || "Album")}</h3>
          <div class="avp-album-card__songs">${album.songs ? `${escapeHtml(album.songs)} Songs` : "Album"}</div>
        </a>
      </article>
    `;
  }

  function renderAlbumRowCard(album) {
    return `
      <article class="avp-album-row__card">
        <a class="avp-album-row__link" href="${album.url || "#"}">
          <img class="avp-album-row__thumb" src="${album.poster || ""}" alt="${escapeHtml(album.title || "Album")}" loading="lazy" decoding="async" />
          <h3 class="avp-album-row__title">${escapeHtml(album.title || "Album")}</h3>
          <div class="avp-album-row__songs">${album.songs ? `${escapeHtml(album.songs)} Songs` : "Album"}</div>
        </a>
      </article>
    `;
  }

  function parseAlbumEntry(entry) {
    const dom = domFromEntry(entry);

    const title = getText(dom, ".avp-album-title", cleanText(entry?.title?.$t || ""));
    const poster = getText(dom, ".avp-album-poster", "");
    const songs = getText(dom, ".avp-album-total-songs", "");
    const language = getText(dom, ".avp-album-language", "");
    const genre = getText(dom, ".avp-album-genre", "");
    const artist = getText(dom, ".avp-album-artist", "");
    const trending = cleanText(getText(dom, ".avp-album-trending", "")).toLowerCase();

    const castNames = $$(".avp-cast-list a", dom)
      .slice(0, 2)
      .map((el) => cleanText(el.textContent))
      .filter(Boolean);

    return {
      title,
      poster,
      songs,
      language,
      genre,
      artist,
      trending,
      castNames,
      url: getFirstLink(entry)
    };
  }

  function scoreAlbum(current, candidate) {
    let score = 0;

    if (current.language && candidate.language && current.language.toLowerCase() === candidate.language.toLowerCase()) score += 6;
    if (current.genre && candidate.genre && current.genre.toLowerCase() === candidate.genre.toLowerCase()) score += 4;
    if (current.artist && candidate.artist && current.artist.toLowerCase() === candidate.artist.toLowerCase()) score += 3;

    const currentCast = (current.castNames || []).map((x) => x.toLowerCase());
    (candidate.castNames || []).forEach((name) => {
      if (currentCast.includes(name.toLowerCase())) score += 2;
    });

    return score;
  }

  function renderVideoItem(item) {
    return `
      <article class="avp-video-item">
        <a class="avp-video-item__link" href="${item.url || "#"}">
          <div class="avp-video-item__thumb-wrap">
            <img class="avp-video-item__thumb" src="${item.thumb || ""}" alt="${escapeHtml(item.title || "Video Thumbnail")}" loading="lazy" decoding="async" />
            <span class="avp-video-item__duration">${item.duration || "00:00"}</span>
          </div>
          <div class="avp-video-item__body">
            <h3 class="avp-video-item__title">${escapeHtml(item.title || "Video Title")}</h3>
            <div class="avp-video-item__meta">
              ${item.crew ? `<span>${escapeHtml(item.crew)}</span>` : ""}
              ${item.crew && item.cast ? `<span>•</span>` : ""}
              ${item.cast ? `<span>${escapeHtml(item.cast)}</span>` : ""}
            </div>
          </div>
        </a>
      </article>
    `;
  }

  function parseVideoEntry(entry) {
    const dom = domFromEntry(entry);

    const title = getText(dom, ".video-title", cleanText(entry?.title?.$t || "Video"));
    const thumb =
      getImageSrc(dom, "img.video-thumbnail", "") ||
      getImageSrc(dom, ".video-thumbnail img", "") ||
      getImageSrc(dom, ".video-thumbnail", "") ||
      cleanText(entry?.media$thumbnail?.url || "");
    const duration = getText(dom, ".video-duration", "");

    const crew = $$(".video-crew-list span", dom)
      .slice(0, 2)
      .map((el) => cleanText(el.textContent))
      .filter(Boolean)
      .join(" • ");

    const cast = $$(".video-cast-list .video-cast", dom)
      .slice(0, 2)
      .map((el) => cleanText(el.textContent))
      .filter(Boolean)
      .join(" • ");

    return {
      title,
      thumb,
      duration,
      crew,
      cast,
      url: getFirstLink(entry)
    };
  }

  function renderNewsItem(item) {
    return `
      <article class="avp-news-item">
        <a class="avp-news-item__link" href="${item.url || "#"}">
          <div class="avp-news-item__thumb-wrap">
            <img class="avp-news-item__thumb" src="${item.thumb || ""}" alt="${escapeHtml(item.title || "News Thumbnail")}" loading="lazy" decoding="async" />
            <span class="avp-news-item__badge">${escapeHtml(item.badge || "News")}</span>
          </div>
          <div class="avp-news-item__body">
            <h3 class="avp-news-item__title">${escapeHtml(item.title || "News Title")}</h3>
            <p class="avp-news-item__desc">${escapeHtml(item.shortDesc || "")}</p>
            <div class="avp-news-item__meta">
              ${item.category ? `<span class="avp-news-item__category">${escapeHtml(item.category)}</span>` : ""}
              <span class="avp-news-item__sep">•</span>
              <span class="avp-news-item__date">${escapeHtml(item.date || "")}</span>
              <span class="avp-news-item__sep">•</span>
              <span class="avp-news-item__time">${escapeHtml(item.time || "")}</span>
            </div>
          </div>
        </a>
      </article>
    `;
  }

  function parseNewsEntry(entry) {
    const dom = domFromEntry(entry);

    const thumb =
      getText(dom, ".news-thumb", "") ||
      getText(dom, ".news-image", "") ||
      getImageSrc(dom, "img.news-thumb", "") ||
      getImageSrc(dom, ".news-thumb img", "") ||
      getImageSrc(dom, "img.news-image", "") ||
      getImageSrc(dom, ".news-image img", "") ||
      cleanText(entry?.media$thumbnail?.url || "");

    const badge = getText(dom, ".news-badge", "News");
    const shortDesc = getText(dom, ".news-short-desc", "");
    const category = getText(dom, ".news-category", "");
    const title = cleanText(entry?.title?.$t || "News");
    const published = new Date(entry?.published?.$t || entry?.updated?.$t || Date.now());

    return {
      title,
      thumb,
      badge,
      shortDesc,
      category,
      date: published.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric"
      }),
      time: published.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit"
      }),
      url: getFirstLink(entry)
    };
  }

  async function fetchLabelFeed(label, maxResults = 50) {
    const safeLabel = cleanText(label);
    if (!safeLabel) return [];

    const cacheKey = `${safeLabel}::${maxResults}`;
    if (AVP.state.feedCache.has(cacheKey)) return AVP.state.feedCache.get(cacheKey);

    const url = `${location.origin}/feeds/posts/default/-/${encodeURIComponent(safeLabel)}?alt=json&max-results=${maxResults}&orderby=published`;

    try {
      const res = await fetch(url, { credentials: "same-origin" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const json = await res.json();
      const entries = (json.feed && Array.isArray(json.feed.entry)) ? json.feed.entry : [];

      AVP.state.feedCache.set(cacheKey, entries);
      return entries;
    } catch (err) {
      console.error("Feed fetch failed:", safeLabel, err);
      AVP.state.feedCache.delete(cacheKey);
      return [];
    }
  }

  async function loadTrackList() {
    const container = $(AVP.SEL.trackList);
    const countEl = $(AVP.SEL.trackCount);
    if (!container || !AVP.state.album) return;

    const label = cleanText(AVP.state.album.videoLabel || AVP.state.album.label);
    if (!label) {
      renderEmpty(container, "No music video label found in album metadata.");
      return;
    }

    const entries = await fetchLabelFeed(label, 30);
    const tracks = entries.map(parseTrackEntry).filter((item) => item.title || item.youtubeId || item.thumb);

    container.innerHTML = "";

    if (!tracks.length) {
      renderEmpty(container, "No music videos found for this label.");
      return;
    }

    tracks.slice(0, 30).forEach((track, index) => {
      container.appendChild(renderTrackCard(track, index));
    });

    if (countEl) countEl.textContent = `${Math.min(tracks.length, 30)} Tracks`;
  }

  async function loadAlbums() {
    const entries = await fetchLabelFeed("musicalbum", 50);
    const albums = entries.map(parseAlbumEntry).filter((item) => item.title);

    const current = {
      title: cleanText(AVP.state.album?.title || ""),
      language: cleanText(AVP.state.album?.language || ""),
      genre: cleanText(AVP.state.album?.genre || ""),
      artist: cleanText(AVP.state.album?.artist || ""),
      castNames: (AVP.state.album?.cast || []).map((x) => x.name).filter(Boolean)
    };

    const isSame = (album) => album.title.toLowerCase() === current.title.toLowerCase();

    const recent = albums.filter((album) => !isSame(album)).slice(0, 12);
    const related = albums
      .filter((album) => !isSame(album))
      .map((album) => ({ album, score: scoreAlbum(current, album) }))
      .sort((a, b) => b.score - a.score)
      .map((x) => x.album)
      .slice(0, 10);

    const trending = albums
      .filter((album) => !isSame(album) && album.trending === "yes")
      .slice(0, 5);

    const recentContainer = $(AVP.SEL.recentAlbums);
    const relatedContainer = $(AVP.SEL.relatedAlbums);
    const trendingContainer = $(AVP.SEL.trendingAlbums);

    if (recentContainer) {
      recentContainer.innerHTML = recent.length ? recent.map(renderAlbumCard).join("") : "";
      if (!recent.length) renderEmpty(recentContainer, "No albums found.");
    }

    if (relatedContainer) {
      relatedContainer.innerHTML = related.length ? related.map(renderAlbumRowCard).join("") : "";
      if (!related.length) renderEmpty(relatedContainer, "No related albums available.");
    }

    if (trendingContainer) {
      trendingContainer.innerHTML = trending.length ? trending.map(renderAlbumRowCard).join("") : "";
      if (!trending.length) renderEmpty(trendingContainer, "No trending albums available.");
    }
  }

  async function loadLatestVideos() {
    const container = $(AVP.SEL.latestVideos);
    if (!container) return;

    const entries = await fetchLabelFeed("musicvideo", 10);
    const items = entries.map(parseVideoEntry).filter((item) => item.title || item.thumb);

    if (!items.length) {
      renderEmpty(container, "No latest music videos found.");
      return;
    }

    container.innerHTML = items.map(renderVideoItem).join("");
  }

  async function loadLatestNews() {
    const container = $(AVP.SEL.latestNews);
    if (!container) return;

    const entries = await fetchLabelFeed("musicnews", 10);
    const items = entries.map(parseNewsEntry).filter((item) => item.title || item.thumb);

    if (!items.length) {
      renderEmpty(container, "No latest news found.");
      return;
    }

    container.innerHTML = items.map(renderNewsItem).join("");
  }

  function initAdSlot() {
    const slot = $(AVP.SEL.adSlot);
    if (slot) slot.dataset.ready = "true";
  }

  function bindTrackClicks() {
    $$(AVP.SEL.trackItem).forEach((trackEl) => {
      trackEl.style.cursor = "pointer";
      trackEl.addEventListener("click", () => playTrack(trackEl, true));
    });
  }

  function playTrack(trackEl, shouldScroll = true) {
    if (!trackEl) return;

    const youtubeId = cleanText(trackEl.dataset.youtubeId || "");
    if (!youtubeId) return;

    const frame = $(AVP.SEL.playerFrame);
    const title = $(AVP.SEL.playerTitle);
    const wrap = $(AVP.SEL.playerWrap);

    if (!frame) return;

    revealPlayer();
    frame.src = youtubeEmbedUrl(youtubeId, true);

    if (title) title.textContent = cleanText(trackEl.dataset.title || "Now Playing");

    $$(AVP.SEL.trackItem).forEach((el) => el.classList.remove("is-active"));
    trackEl.classList.add("is-active");

    if (shouldScroll && wrap) {
      window.setTimeout(() => scrollToElement(wrap, 18), 80);
    }
  }

  async function init() {
    const metaRoot = $(AVP.SEL.meta);
    if (!metaRoot) return;

    AVP.state.album = parseAlbumMeta(metaRoot);

    renderHero(AVP.state.album);
    renderAbout(AVP.state.album);
    initAdSlot();

    await loadTrackList();
    bindTrackClicks();

    await loadAlbums();
    await loadLatestVideos();
    await loadLatestNews();

    const wrap = $(AVP.SEL.playerWrap);
    if (wrap) wrap.style.display = "none";

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (AVP.state.descriptionFullText) {
          fitHeroDescription(AVP.state.descriptionFullText);
        }
      }, 120);
    });
  }

  window.AVP = AVP;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
