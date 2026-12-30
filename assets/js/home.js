(() => {
  "use strict";

  const config = window.TMDB_CONFIG || {};
  const TMDB_IMG = path => window.SiteImages.tmdb(path, 'w500');
  const TMDB_BACKDROP = path => window.SiteImages.tmdb(path, 'w1280');
  const FALLBACK_POSTER = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 450"><rect width="300" height="450" fill="#1a1a1a"/><text x="50%" y="50%" fill="#555" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="14">No Image</text></svg>`
  )}`;

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  const GENRE_MAP = {
    28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime", 99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy", 36: "History", 27: "Horror", 10402: "Music", 9648: "Mystery", 10749: "Romance", 878: "Sci-Fi", 10770: "TV Movie", 53: "Thriller", 10752: "War", 37: "Western", 10759: "Action & Adventure", 10762: "Kids", 10763: "News", 10764: "Reality", 10765: "Sci-Fi & Fantasy", 10766: "Soap", 10767: "Talk", 10768: "War & Politics"
  };

  const els = {
    topbar: $("#topbar"),
    hero: $("#hero"),
    heroTag: $("#heroTag"),
    heroTitle: $("#heroTitle"),
    heroMeta: $("#heroMeta"),
    heroOverview: $("#heroOverview"),
    heroPlayBtn: $("#heroPlayBtn"),
    heroDetailsBtn: $("#heroDetailsBtn"),
    rows: $("#rows"),
    searchOverlay: $("#searchOverlay"),
    searchInput: $("#searchInput"),
    searchResults: $("#searchResults"),
    searchCloseBtn: $("#searchCloseBtn"),
    openSearchBtn: $("#openSearchBtn"),
    playerModal: $("#playerModal"),
    trailerFrame: $("#trailerFrame"),
    toast: $("#toast")
  };

  const state = {
    featured: null,
    featuredType: null,
    heroItems: [],
    heroIdx: 0,
    heroTimer: null,
    searchOpen: false,
    searchDebounce: null,
    rowsData: [],
    activeGenres: {},
    activeServer: "videasy",
    playerIdleTimer: null,
    currentPlayback: null,
    currentCategory: 'all',
    railResizeBound: false
  };

  // Genre configuration
  const GENRE_CONFIG = {
    preferredIds: [35, 878, 53, 16, 80, 14, 9648, 99, 10751, 36],
    defaultGenreId: 35,
    defaultGenreTitle: 'Comedy'
  };

  const PROVIDER_CONFIG = {
    options: [
      { id: 8, name: "Netflix", logo_path: "/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg", local_logo: "assets/imgs/providers/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg" },
      { id: 9, name: "Prime Video", logo_path: "/pvske1MyAoymrs5bguRfVqYiM9a.jpg", local_logo: "assets/imgs/providers/pvske1MyAoymrs5bguRfVqYiM9a.jpg" },
      { id: 1899, name: "Max", logo_path: "/jbe4gVSfRlbPTdESXhEKpornsfu.jpg", local_logo: "assets/imgs/providers/jbe4gVSfRlbPTdESXhEKpornsfu.jpg" },
      { id: 337, name: "Disney+", logo_path: "/97yvRBw1GzX7fXprcF80er19ot.jpg", local_logo: "assets/imgs/providers/97yvRBw1GzX7fXprcF80er19ot.jpg" },
      { id: 350, name: "Apple TV+", logo_path: "/mcbz1LgtErU9p4UdbZ0rG6RTWHX.jpg", local_logo: "assets/imgs/providers/mcbz1LgtErU9p4UdbZ0rG6RTWHX.jpg" },
      { id: 531, name: "Paramount+", logo_path: "/h5DcR0J2EESLitnhR8xLG1QymTE.jpg", local_logo: "assets/imgs/providers/h5DcR0J2EESLitnhR8xLG1QymTE.jpg" },
      { id: 15, name: "Hulu", logo_path: "/bxBlRPEPpMVDc4jMhSrTf2339DW.jpg", local_logo: "assets/imgs/providers/bxBlRPEPpMVDc4jMhSrTf2339DW.jpg" },
      { id: 283, name: "Crunchyroll", logo_path: "/fzN5Jok5Ig1eJ7gyNGoMhnLSCfh.jpg", local_logo: "assets/imgs/providers/fzN5Jok5Ig1eJ7gyNGoMhnLSCfh.jpg" },
      { id: 158, name: "Viu", logo_path: "/o7WsYI2r1llIf9h6JTGVX9yTHPx.jpg", local_logo: "assets/imgs/providers/o7WsYI2r1llIf9h6JTGVX9yTHPx.jpg" },
      { id: 511, name: "iWantTFC", logo_path: "/jb38w281Douk6kXy1iVB2L7FJTN.jpg", local_logo: "assets/imgs/providers/jb38w281Douk6kXy1iVB2L7FJTN.jpg" },
      { id: 160, name: "iflix", logo_path: "/vCTY2WtY1oJ8EKpp0UCz4SRpE4S.jpg", local_logo: "assets/imgs/providers/vCTY2WtY1oJ8EKpp0UCz4SRpE4S.jpg" }
    ],
    defaultId: 8,
    defaultTitle: "Only on Netflix"
  };

  function getHomeRows(category = 'all') {
    const isAll = category === 'all';
    
    // Handle anime category specially
    if (category === 'anime') {
      return [
        { key: 'trending_anime', title: 'Trending Anime', fetchFn: () => TMDB.discoverAnime(1), fallbackType: '', limit: 14, allowMixed: true, tileStyle: 'landscape', isAnime: true },
        { key: 'top_anime_tv', title: 'Top Anime Series', fetchFn: () => TMDB.discoverTV(16), fallbackType: 'tv', limit: 14, allowMixed: true, tileStyle: 'poster', isAnime: true },
        { key: 'top_anime_movies', title: 'Top Anime Movies', fetchFn: () => TMDB.discoverMovies(16), fallbackType: 'movie', limit: 14, allowMixed: true, tileStyle: 'landscape', isAnime: true }
      ];
    }
    
    const catFallback = isAll ? '' : category;
    const providerFallbackType = category === 'tv' ? 'tv' : 'movie';
    const genreFallbackType = category === 'tv' ? 'tv' : 'movie';

    return [
      { key: 'trending_today', title: 'Trending Now', fetchFn: () => TMDB.getTrending(isAll ? 'all' : category, 'week'), fallbackType: catFallback, limit: 14, allowMixed: isAll, tileStyle: 'poster' },
      { key: 'top10', title: isAll ? 'Top 10 in the Philippines Today' : (category === 'tv' ? 'Top 10 TV Shows in the Philippines Today' : 'Top 10 Movies in the Philippines Today'), fetchFn: () => TMDB.getTrending(isAll ? 'all' : category, 'day'), fallbackType: catFallback, limit: 10, allowMixed: isAll, tileStyle: 'poster' },
      { key: 'new_global', title: 'New Releases', fetchFn: () => category === 'tv' ? TMDB.discoverTV('', 1, 'first_air_date.desc') : TMDB.discoverMovies('', 1, 'primary_release_date.desc'), fallbackType: catFallback, limit: 14, allowMixed: false, tileStyle: 'poster' },
      { key: 'made_in_ph', title: 'Filipino Movies & TV', fetchFn: () => TMDB.discoverFilipino('popularity.desc', 1, isAll ? 'all' : category), fallbackType: catFallback, limit: 14, allowMixed: true, tileStyle: 'poster' },
      { key: 'action', title: 'Action & Adventure', fetchFn: () => category === 'tv' ? TMDB.discoverTV(10759) : TMDB.discoverMovies(28), fallbackType: catFallback, limit: 14, allowMixed: false, tileStyle: 'poster' },
      { key: 'comedy', title: 'Comedies', fetchFn: () => category === 'tv' ? TMDB.discoverTV(35) : TMDB.discoverMovies(35), fallbackType: catFallback, limit: 14, allowMixed: false, tileStyle: 'poster' },
      { key: 'scifi', title: 'Sci-Fi & Fantasy', fetchFn: () => category === 'tv' ? TMDB.discoverTV(10765) : TMDB.discoverMovies(878), fallbackType: catFallback, limit: 14, allowMixed: false, tileStyle: 'poster' },
      { key: 'top_rated', title: 'Critically Acclaimed', fetchFn: () => category === 'tv' ? TMDB.getTopRatedTV() : TMDB.getTopRatedMovies(), fallbackType: catFallback, limit: 14, allowMixed: false, tileStyle: 'poster' },
      { key: 'provider_dropdown', title: PROVIDER_CONFIG.defaultTitle, dropdownType: 'provider', fetchFn: () => TMDB.discoverByProvider(providerFallbackType, PROVIDER_CONFIG.defaultId), fallbackType: providerFallbackType, limit: 14, allowMixed: false, tileStyle: 'poster' }
    ];
  }

  init();

  async function init() {
    bindEvents();
    window.addEventListener('pageshow', event => {
      if (event.persisted) refreshContinueRow();
    });

    renderHeroSkeleton();
    renderSkeletonRows();

    try {
      const hasAny = await fetchAndRenderRowsProgressive();
      if (!hasAny) {
        throw new Error("No rows loaded");
      }
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(() => void refreshWatchLaterArtwork(), { timeout: 3000 });
      } else {
        setTimeout(() => void refreshWatchLaterArtwork(), 1500);
      }
    } catch (err) {
      console.error(err);
      const isFileProtocol = window.location.protocol === 'file:';
      showToast(isFileProtocol ? "Open via http://localhost/STREAMMOVIES/ (XAMPP)." : "Failed to load content.");
      els.heroTag.textContent = isFileProtocol ? "Local File Mode" : "";
      els.heroMeta.textContent = "";
      els.heroTitle.textContent = isFileProtocol ? "Start XAMPP Apache" : "Error loading content";
      els.heroOverview.textContent = isFileProtocol
        ? "This site cannot load movies over file://. Open http://localhost/STREAMMOVIES/ in your browser."
        : "Please check your connection and try again.";
    }
  }

  function renderHeroSkeleton() {
    els.heroTitle.innerHTML = `<div class="skeleton skeleton-text" style="height: 1em; width: 60%; margin-bottom: 0;"></div>`;
    els.heroTag.innerHTML = `<div class="skeleton skeleton-text short" style="height: 1em; width: 80px;"></div>`;
    els.heroOverview.innerHTML = `<div class="skeleton skeleton-text"></div><div class="skeleton skeleton-text"></div><div class="skeleton skeleton-text short"></div>`;
    els.heroMeta.innerHTML = `<div class="skeleton skeleton-text" style="height: 1em; width: 150px;"></div>`;
  }

  function createSkeletonSection(rowKey, tileStyle) {
    const section = document.createElement("section");
    section.className = "row row-skeleton";
    section.dataset.rowKey = rowKey;
    
    const header = document.createElement("div");
    header.className = "row-header";
    header.innerHTML = `<h2 class="row-title"><div class="skeleton skeleton-text" style="width: 200px; margin: 0;"></div></h2>`;
    section.appendChild(header);

    const railWrap = document.createElement("div");
    railWrap.className = "rail-container";
    
    const rail = document.createElement("div");
    rail.className = "card-rail";
    
    const numCards = 8;
    for (let i = 0; i < numCards; i++) {
      const card = document.createElement("div");
      card.className = `skeleton-card ${tileStyle === 'landscape' ? 'card-landscape' : 'card-poster'}`;
      rail.appendChild(card);
    }
    
    railWrap.appendChild(rail);
    section.appendChild(railWrap);
    return section;
  }

  function renderSkeletonRows() {
    const currentRows = getHomeRows(state.currentCategory);
    els.rows.innerHTML = "";
    
    currentRows.forEach((row) => {
      els.rows.appendChild(createSkeletonSection(row.key, row.tileStyle));
    });
  }

  async function fetchAndRenderRowsProgressive() {
    const currentRows = getHomeRows(state.currentCategory);
    const resolvedRows = new Map();
    let heroSet = false;
    let successCount = 0;

    // Bind window resize listener once for all rails
    initRailResizeListener();

    // Render Watch Later synchronously from localStorage (0ms)
    if (state.currentCategory === 'all') {
      try {
        const watchLaterItems = JSON.parse(localStorage.getItem('watchLater')) || [];
        if (watchLaterItems.length > 0) {
          const wlRow = {
            key: 'watch_later',
            title: 'Watch Later',
            tileStyle: 'landscape',
            items: watchLaterItems.slice(0, 14),
            dropdownType: null
          };
          resolvedRows.set('watch_later', wlRow);
          const section = buildRow(wlRow, 99);
          els.rows.prepend(section);
          bindRail(section.querySelector('.card-rail'));
          successCount++;
        }
      } catch (e) {}
    }

    const tasks = [];

    // Fetch Continue Watching in parallel (not blocking the movie rows!)
    if (state.currentCategory === 'all') {
      tasks.push(
        loadContinueRow().then(continueRow => {
          if (!continueRow?.items?.length) return;
          resolvedRows.set('continue_watching', continueRow);
          const existing = els.rows.querySelector('[data-row-key="continue_watching"]');
          const section = buildRow(continueRow, 0);
          if (existing) existing.replaceWith(section);
          else els.rows.prepend(section);
          bindRail(section.querySelector('.card-rail'));
          successCount++;
        }).catch(() => {})
      );
    }

    // Fetch ALL catalog rows concurrently and mount each the moment it arrives
    currentRows.forEach((rowConfig, idx) => {
      const slot = els.rows.querySelector(`[data-row-key="${rowConfig.key}"]`);
      const task = rowConfig.fetchFn()
        .then(data => {
          const items = pickMediaItems(data.results || [], rowConfig.fallbackType, rowConfig.limit, rowConfig.allowMixed);
          if (!items.length) {
            slot?.remove();
            return;
          }

          if (rowConfig.key === 'top10') {
            items.forEach((item, index) => {
              item.rank = index + 1;
            });
          }

          if (rowConfig.isAnime) {
            items.forEach(item => {
              item.isAnime = true;
            });
          }

          const rowData = {
            key: rowConfig.key,
            title: rowConfig.title,
            tileStyle: rowConfig.tileStyle,
            items,
            dropdownType: rowConfig.dropdownType || null
          };

          if (rowConfig.dropdownType === 'provider') {
            rowData.dropdownOptions = PROVIDER_CONFIG.options;
            rowData.activeDropdownId = PROVIDER_CONFIG.defaultId;
          }

          resolvedRows.set(rowConfig.key, rowData);
          const section = buildRow(rowData, idx + 1);
          if (slot && slot.isConnected) slot.replaceWith(section);
          else els.rows.appendChild(section);
          bindRail(section.querySelector('.card-rail'));
          successCount++;

          // Set hero as soon as the primary row (idx === 0) or first available row arrives
          if (!heroSet && (idx === 0 || rowConfig.key === 'trending_today' || rowConfig.key === 'trending_anime')) {
            heroSet = true;
            state.heroItems = items.slice(0, 10);
            setFeatured(state.heroItems[0]);
            startHeroRotation();
          }
        })
        .catch(err => {
          console.error(`Failed to fetch row ${rowConfig.key}:`, err);
          slot?.remove();
        });
      tasks.push(task);
    });

    await Promise.allSettled(tasks);

    // Keep state.rowsData in canonical display order
    const ordered = [];
    if (resolvedRows.has('continue_watching')) ordered.push(resolvedRows.get('continue_watching'));
    if (resolvedRows.has('watch_later')) ordered.push(resolvedRows.get('watch_later'));
    currentRows.forEach(r => {
      if (resolvedRows.has(r.key)) ordered.push(resolvedRows.get(r.key));
    });
    state.rowsData = ordered;

    if (!heroSet) {
      const heroRow = ordered.find(r => r.items?.length > 0 && r.key !== 'watch_later' && r.key !== 'continue_watching')
        || ordered.find(r => r.items?.length > 0);
      if (heroRow) {
        state.heroItems = heroRow.items.slice(0, 10);
        setFeatured(state.heroItems[0]);
        startHeroRotation();
      }
    }

    return successCount > 0;
  }

  function normalizeGenreOptions(genres) {
    const byId = {};

    genres.forEach(genre => {
      if (!genre) return;
      const id = genre.id;
      const name = genre.name?.trim();
      if (id <= 0 || !name) return;

      byId[id] = { id, name };
    });

    const options = [];
    GENRE_CONFIG.preferredIds.forEach(genreId => {
      if (byId[genreId]) {
        options.push(byId[genreId]);
      }
    });

    if (options.length > 0) {
      return options;
    }

    return Object.values(byId).slice(0, 10);
  }

  function pickMediaItems(results, fallbackType, limit, allowMixed = false) {
    const items = [];

    for (const item of results) {
      if (!item) continue;

      const mediaType = normalizeMediaType(item, fallbackType);
      if (mediaType !== 'movie' && mediaType !== 'tv') continue;

      if (!allowMixed && fallbackType !== '' && mediaType !== fallbackType) continue;

      const hasImage = item.poster_path || item.backdrop_path;
      if (!hasImage) continue;

      item.mediaType = mediaType;
      items.push(item);

      if (items.length >= limit) break;
    }

    return items;
  }

  function normalizeMediaType(item, fallbackType = '') {
    const mediaType = item.media_type;
    if (mediaType === 'movie' || mediaType === 'tv') {
      return mediaType;
    }

    if (fallbackType === 'movie' || fallbackType === 'tv') {
      return fallbackType;
    }

    if (item.title || item.release_date) {
      return 'movie';
    }

    if (item.name || item.first_air_date) {
      return 'tv';
    }

    return '';
  }

  function bindEvents() {
    // Topbar scroll effect
    window.addEventListener("scroll", () => {
      els.topbar.classList.toggle("scrolled", window.scrollY > 30);
    }, { passive: true });

    // Hero buttons
    els.heroPlayBtn.addEventListener("click", () => {
      if (!state.featured) return;
      openPlayer(state.featuredType, state.featured.id);
    });

    els.heroDetailsBtn.addEventListener("click", () => {
      if (!state.featured) return;
      navigateTo(state.featuredType, state.featured.id);
    });

    // Search overlay handling moved to search.js

    // Rows click delegation
    els.rows.addEventListener("click", handleRowsClick);
    
    // Show overlay on touch (so it appears during scroll without requiring a click)
    els.rows.addEventListener("touchstart", (e) => {
      const card = e.target.closest(".card");
      if (card) {
        $$(".card.active-overlay").forEach(c => {
          if (c !== card) c.classList.remove("active-overlay");
        });
        card.classList.add("active-overlay");
      }
    }, {passive: true});

    $('[data-nav="home"]')?.addEventListener("click", () => {
      const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      window.scrollTo({ top: 0, behavior });
    });

  }

  function handleRowsClick(e) {
    const removeBtn = e.target.closest(".remove-continue");
    if (removeBtn) {
      e.preventDefault();
      e.stopPropagation();
      const key = removeBtn.dataset.key;
      if (key) {
         WatchHistory.dismiss(key);
         const card = removeBtn.closest('.continue-card');
         if (card) {
            const rail = card.closest('.card-rail');
            const nextCard = card.nextElementSibling?.querySelector('.card')
              || card.previousElementSibling?.querySelector('.card')
              || rail?.closest('.row')?.nextElementSibling?.querySelector('.card');
            card.remove();
            if (!rail.children.length) rail.closest('.row').remove();
            else updateArrows(rail);
            if (nextCard && nextCard.isConnected) nextCard.focus({ preventScroll: false });
         }
      }
      return;
    }

    // Tab click
    const tab = e.target.closest(".row-tab");
    if (tab) {
      e.preventDefault();
      switchTab(tab);
      return;
    }

    // Genre toggle
    const genreToggle = e.target.closest(".genre-toggle");
    if (genreToggle) {
      toggleGenreMenu(genreToggle);
      return;
    }

    // Genre option
    const genreOpt = e.target.closest(".genre-option");
    if (genreOpt) {
      e.preventDefault();
      selectGenre(genreOpt);
      return;
    }

    // Rail arrow
    const arrow = e.target.closest(".row-arrow");
    if (arrow) {
      scrollRail(arrow);
      return;
    }

    // Card click
    const card = e.target.closest(".card");
    if (card) {
      const id = Number(card.dataset.id);
      const type = card.dataset.type;
      const isAnime = card.dataset.anime === "1";
      const isResume = card.dataset.resume === "1";
      
      if (isResume) {
        const params = new URLSearchParams({ type, id });
        if (card.dataset.episode) {
          params.set('season', card.dataset.season);
          params.set('episode', card.dataset.episode);
        }
        if (isAnime) {
          params.set('anime', '1');
          if (card.dataset.malId) params.set('malId', card.dataset.malId);
        }
        window.location.href = 'watch.html?' + params;
        return;
      }
      
      if (isAnime) {
        handleAnimeClick(card);
      } else if (id && type) {
        navigateTo(type, id);
      }
    }
  }

  async function handleAnimeClick(card) {
    const id = Number(card.dataset.id);
    const type = card.dataset.type || "tv";
    const title = card.title || "";
    if (!id) return;

    showToast("Looking up anime...");

    try {
      const malId = await TMDB.lookupMalId(title);

      const base = window.APP_CONFIG?.APP_BASE || "";
      const target = new URL(`${base}/media.html`, window.location.origin);
      target.searchParams.set("type", type);
      target.searchParams.set("id", String(id));
      if (malId > 0) {
        target.searchParams.set("anime", "1");
        target.searchParams.set("malId", String(malId));
      } else {
        showToast("MAL ID not found, using regular source fallback.");
      }

      window.location.href = target.toString();
    } catch (err) {
      console.error(err);
      const base = window.APP_CONFIG?.APP_BASE || "";
      const target = new URL(`${base}/media.html`, window.location.origin);
      target.searchParams.set("type", type);
      target.searchParams.set("id", String(id));
      showToast("Failed to lookup anime, using regular source fallback.");
      window.location.href = target.toString();
    }
  }

  // ─── Hero ───
  async function setFeatured(item) {
    state.featured = item;
    state.featuredType = item.mediaType || inferType(item);

    let title = item.title || item.name || "Untitled";
    let year = (item.release_date || item.first_air_date || "").slice(0, 4);
    let rating = Number(item.vote_average || 0).toFixed(1);
    let typeLabel = state.featuredType === "tv" ? "TV Show" : "Movie";
    let backdrop = item.backdrop_path || item.poster_path || "";
    let overview = item.overview;

    if (!overview && item.id) {
       try {
         const details = state.featuredType === 'tv' 
             ? await TMDB.getTVDetails(item.id) 
             : await TMDB.getMovieDetails(item.id);
         if (details) {
            overview = details.overview;
            item.overview = overview; // cache it on the item
            if (!item.backdrop_path && details.backdrop_path) {
                backdrop = details.backdrop_path;
                item.backdrop_path = details.backdrop_path;
            }
         }
       } catch (err) {
         console.warn("Failed to fetch featured item details", err);
       }
    }

    // Prevent race conditions if featured item changed while fetching
    if (state.featured !== item) return;

    window.SiteImages.background(els.hero, backdrop, 'w1280', item.poster_path);

    els.heroTag.textContent = typeLabel;
    els.heroTitle.textContent = title;
    els.heroMeta.innerHTML = `
      <span class="rating">★ ${rating}</span>
      <span class="separator"></span>
      <span>${year}</span>
      <span class="separator"></span>
      <span class="tag">HD</span>
    `;
    els.heroOverview.textContent = overview || "No description available.";
  }

  function startHeroRotation() {
    if (state.heroTimer) clearInterval(state.heroTimer);
    if (state.heroItems.length <= 1) return;
    state.heroTimer = setInterval(() => {
      if (state.searchOpen || document.hidden || window.scrollY > 500) return;
      if (els.hero && els.hero.contains(document.activeElement)) return;
      state.heroIdx = (state.heroIdx + 1) % state.heroItems.length;
      setFeatured(state.heroItems[state.heroIdx]);
    }, 8000);
  }

  // ─── Rows ───
  async function loadContinueRow() {
    const entries = WatchHistory.getContinueWatching().slice(0, 12);
    if (!entries.length) return null;
    const settled = await Promise.allSettled(
      entries.map(entry => (entry.type === 'tv' ? TMDB.getTVDetails(entry.id) : TMDB.getMovieDetails(entry.id))
        .then(detail => detail ? { ...detail, mediaType: entry.type, isAnime: entry.isAnime, progressData: entry } : null))
    );
    const items = settled.filter(r => r.status === 'fulfilled' && r.value).map(r => r.value);
    return items.length ? { key: 'continue_watching', title: 'Continue Watching', tileStyle: 'landscape', items } : null;
  }

  async function refreshContinueRow() {
    if (!state.rowsData.length || state.currentCategory !== 'all') return;
    const row = await loadContinueRow();
    if (state.currentCategory !== 'all') return;
    const previous = els.rows.querySelector('[data-row-key="continue_watching"]');
    if (!row) {
      previous?.remove();
      return;
    }
    const section = buildRow(row, 0);
    if (previous) previous.replaceWith(section);
    else els.rows.prepend(section);
    bindRail(section.querySelector('.card-rail'));
  }

  async function refreshWatchLaterArtwork() {
    const row = state.rowsData.find(item => item.key === 'watch_later');
    const section = els.rows.querySelector('[data-row-key="watch_later"]');
    if (!row || !section) return;
    const items = row.items.slice(0, 14);
    let next = 0;
    // Saved entries contain historical artwork paths. Refresh only their image
    // fields after rendering, without replacing storage, cards, or rail order.
    await Promise.all(Array.from({ length: Math.min(3, items.length) }, async () => {
      while (next < items.length && section.isConnected) {
        const item = items[next++];
        const type = item.mediaType || item.media_type || (['movie', 'tv'].includes(item.type) ? item.type : inferType(item));
        if (!['movie', 'tv'].includes(type) || !/^\d+$/.test(String(item.id))) continue;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        try {
          const base = (config.BASE_URL || 'https://api.themoviedb.org/3').replace(/\/+$/, '');
          const url = new URL(`${base}/${type}/${item.id}`);
          if (config.API_KEY) url.searchParams.set('api_key', config.API_KEY);
          url.searchParams.set('language', config.LANGUAGE || 'en-US');
          const response = await fetch(url, { cache: 'no-cache', headers: { Accept: 'application/json' }, signal: controller.signal });
          if (!response.ok) continue;
          const details = await response.json();
          if (!section.isConnected || state.rowsData.find(entry => entry.key === 'watch_later') !== row) return;
          const primary = details.backdrop_path || details.poster_path;
          if (!primary) continue;
          const card = [...section.querySelectorAll('.card')].find(entry => entry.dataset.id === String(item.id) && entry.dataset.type === type);
          const image = card?.querySelector('.card-image');
          if (!image) continue;
          item.poster_path = details.poster_path || item.poster_path;
          item.backdrop_path = details.backdrop_path || item.backdrop_path;
          window.SiteImages.setImage(image, primary, 'w1280', { alternate: details.poster_path });
        } catch {
          // Saved artwork and its CDN fallback remain usable if metadata fails.
        } finally {
          clearTimeout(timeout);
        }
      }
    }));
  }

  function renderRows(rows) {
    els.rows.innerHTML = "";
    rows.forEach((row, idx) => {
      if (!row.items?.length) return;
      const el = buildRow(row, idx);
      els.rows.appendChild(el);
    });
    initRails();
  }

  function buildRow(row, idx) {
    const railId = row.key === "continue_watching" ? "rail-continue" : `rail-${idx}`;
    const tileStyle = row.tileStyle || "poster";
    const rowKey = row.key || "";
    const isGenreRow = rowKey === "genre_dropdown";

    const section = document.createElement("section");
    section.className = "row";
    section.dataset.rowKey = rowKey;
    section.dataset.tileStyle = tileStyle;
    section.dataset.railId = railId;

    // Header
    const header = document.createElement("div");
    header.className = "row-header";

    const titleGroup = document.createElement("div");
    titleGroup.className = "row-title-group";

    const title = document.createElement("h2");
    title.className = "row-title";

    if (row.dropdownType) {
      title.innerHTML = buildDropdownPicker(row, railId);
    } else {
      title.textContent = row.title || "Collection";
    }
    titleGroup.appendChild(title);
    
    // Add "View All" link if it's the Provider or Genre row
    if (row.dropdownType === 'provider' || row.dropdownType === 'genre') {
        const viewAll = document.createElement("a");
        viewAll.className = "view-all-link";
        viewAll.style.cssText = "margin-left: 12px; font-size: 0.9rem; color: #e50914; text-decoration: none; font-weight: 500;";
        viewAll.textContent = "View All →";
        const defaultParam = row.dropdownType === 'provider' ? 'provider' : 'genre';
        viewAll.href = `browse.html?type=movie&${defaultParam}=${row.activeDropdownId}`;
        
        if (!window.TMDB_STATE) window.TMDB_STATE = { activeGenres: {} };
        viewAll.id = `view-all-${rowKey}`;
        titleGroup.appendChild(viewAll);
    }

    header.appendChild(titleGroup);

    // Tabs container
    const controls = document.createElement("div");
    controls.className = "row-controls";

    if (shouldShowTabs(rowKey)) {
      const tabs = buildTabs(rowKey);
      controls.appendChild(tabs);
    }

    header.appendChild(controls);
    section.appendChild(header);

    // Rail
    const railWrap = document.createElement("div");
    railWrap.className = "rail-container";

    // Overlay arrows inside railWrap
    railWrap.innerHTML = `
      <button class="row-arrow rail-arrow-left" data-target="${railId}" disabled aria-label="Scroll left">
        <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
      </button>
      <button class="row-arrow rail-arrow-right" data-target="${railId}" aria-label="Scroll right">
        <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
      </button>
    `;

    const rail = document.createElement("div");
    rail.id = railId;
    rail.className = "card-rail";
    rail.dataset.tileStyle = tileStyle;

    const isFirstRow = idx <= 1;
    row.items.forEach((item, i) => {
      rail.appendChild(buildCard(item, tileStyle, rowKey, i, isFirstRow && i < 6));
    });

    // Add View More Card
    if (rowKey !== "continue_watching" && rowKey !== "watch_later") {
      rail.appendChild(buildViewMoreCard(section, rowKey, tileStyle, row.dropdownType, row.activeDropdownId));
    }

    railWrap.appendChild(rail);
    section.appendChild(railWrap);

    return section;
  }

  function buildViewMoreCard(section, rowKey, tileStyle, dropdownType, activeDropdownId) {
    const viewMoreCard = document.createElement("button");
    viewMoreCard.className = `card ${tileStyle === "landscape" ? "card-landscape" : "card-poster"} view-more-card`;
    viewMoreCard.type = "button";
    viewMoreCard.innerHTML = `
      <div class="card-img-wrap" style="display:flex; flex-direction:column; align-items:center; justify-content:center; background: transparent !important; border: none; box-shadow: none;">
        <svg viewBox="0 0 24 24" width="42" height="42" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #e50914; margin-bottom: 12px; transition: all 0.2s;">
           <circle cx="12" cy="12" r="10"></circle>
           <polyline points="12 16 16 12 12 8"></polyline>
           <line x1="8" y1="12" x2="16" y2="12"></line>
        </svg>
        <span style="font-weight: 600; font-size: 0.95rem; color: #fff;">View All</span>
      </div>
    `;

    viewMoreCard.addEventListener("click", () => {
      let activeTab = section.querySelector(".row-tab.active")?.dataset.tab || "movie";
      if (rowKey === "trending_anime" || rowKey === "top_anime_tv" || rowKey === "top_anime_movies") {
        activeTab = "anime";
      }
      let url = `browse.html?type=${activeTab}`;
      if (rowKey === "action") url += "&genre=28";
      if (rowKey === "comedy") url += "&genre=35";
      if (rowKey === "scifi") url += "&genre=878";
      if (rowKey === "trending_today" || rowKey === "top10") {
        url += "&sort=trending";
        if (rowKey === "top10") url += "&time=day";
      }
      if (dropdownType === 'provider') {
        const activeId = window.TMDB_STATE?.activeGenres?.[rowKey] || activeDropdownId || PROVIDER_CONFIG.defaultId;
        url += "&provider=" + activeId;
      }
      window.location.href = url;
    });

    return viewMoreCard;
  }

  function updateViewAllLink(section, rowKey, dropdownType, activeTab, activeId) {
    const link = section.querySelector(`#view-all-${rowKey}`);
    if (!link) return;
    const param = dropdownType === 'provider' ? 'provider' : 'genre';
    link.href = `browse.html?type=${encodeURIComponent(activeTab)}&${param}=${encodeURIComponent(activeId)}`;
  }

  function buildCard(item, tileStyle, rowKey, index, eager = false) {
    const title = item.title || item.name || "Untitled";
    const type = item.mediaType || item.media_type || (['movie', 'tv'].includes(item.type) ? item.type : inferType(item));
    const isLandscape = tileStyle === "landscape";
    const img = isLandscape
      ? (item.backdrop_path || item.poster_path)
      : (item.poster_path || item.backdrop_path);
    const alternate = isLandscape ? item.poster_path : item.backdrop_path;
    const src = img ? (isLandscape ? TMDB_BACKDROP(img) : TMDB_IMG(img)) : FALLBACK_POSTER;
    const artworkAttrs = img ? window.SiteImages.attrs(img, isLandscape ? 'w1280' : 'w500', alternate) : '';
    const isTop10 = rowKey === "top10" && item.rank > 0;
    const isAnime = item.isAnime === true;
    const loadingAttr = eager ? 'eager' : 'lazy';
    const priorityAttr = eager && index < 3 ? 'fetchpriority="high"' : '';

    const year = (item.release_date || item.first_air_date || "").slice(0, 4);
    const rating = Number(item.vote_average || 0).toFixed(1);
    const typeLabel = isAnime ? "Anime" : (type === "tv" ? "TV" : "Movie");

    const card = document.createElement("button");
    card.className = `card ${isLandscape ? "card-landscape" : "card-poster"}`;
    card.type = "button";
    card.dataset.id = item.id;
    card.dataset.type = type;
    card.dataset.anime = isAnime ? "1" : "0";
    
    const progress = item.progressData;
    if (progress) {
      card.dataset.resume = "1";
      if (progress.episode) {
        card.dataset.season = progress.season;
        card.dataset.episode = progress.episode;
      }
      if (progress.malId) card.dataset.malId = progress.malId;
    }
    
    card.title = title;

    const displayTitle = progress?.episode ? `${title} · S${progress.season} E${progress.episode}` : title;
    const status = progress?.status === 'up-next' ? 'Up next' : progress?.status === 'watching' ? 'In progress' : 'Ready to resume';
    const progressHtml = progress?.progress > 0
      ? `<span class="continue-progress" style="--progress: ${progress.progress}%" aria-hidden="true"></span>`
      : '';

    const genreText = item.genre_ids ? item.genre_ids.map(id => GENRE_MAP[id]).filter(Boolean).slice(0, 3).join(", ") : "";
    const overview = item.overview || "";

    card.innerHTML = `
      <div class="card-img-wrap">
        <img ${artworkAttrs} class="card-image" src="${src}" alt="${esc(title)}" loading="${loadingAttr}" ${priorityAttr} decoding="async" ${progress ? "data-glisse-backdrop" : ""} />
        ${progress ? `<span class="continue-status liquid-glass-bar" data-glisse-surface>${status}</span>` : ""}
        ${isTop10 ? `<span class="card-rank">${item.rank}</span>` : ""}
        ${progressHtml}
        <div class="card-overlay">
          <div class="card-overlay-content">
            <span class="card-overlay-title">${esc(displayTitle)}</span>
            <div class="card-overlay-meta">
              <span class="rating">★ ${rating}</span>
              ${genreText ? `<span class="genres">${esc(genreText)}</span>` : ""}
            </div>
            ${overview ? `<div class="card-overlay-desc">${esc(overview)}</div>` : ""}
          </div>
        </div>
      </div>
      <div class="card-info">
        <span class="card-info-title">${esc(displayTitle)}</span>
        <span class="card-info-meta">★ ${rating} · ${year} · ${typeLabel}</span>
      </div>
    `;

    if (!progress) return card;

    const tile = document.createElement('article');
    tile.className = 'continue-card';
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'remove-continue liquid-glass-circle';
    dismiss.dataset.key = progress.key;
    dismiss.setAttribute('data-glisse-surface', '');
    dismiss.setAttribute('aria-label', 'Remove ' + title + ' from Continue Watching');
    dismiss.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
    tile.append(card, dismiss);
    return tile;
  }

  function shouldShowTabs(key) {
    return key.includes("trending") || key.includes("ph") || key === "new_global" || key === "top_rated" || key === "action" || key === "comedy" || key === "scifi" || key === "provider_dropdown";
  }

  function buildTabs(rowKey) {
    const isMovie = rowKey.includes("movie") || rowKey === "trending_today" || rowKey === "top10" || rowKey === "top_rated" || rowKey === "genre_dropdown" || rowKey === "provider_dropdown";
    const wrap = document.createElement("div");
    wrap.className = "row-tabs";
    wrap.dataset.rowKey = rowKey;

    wrap.innerHTML = `
      <button type="button" class="row-tab ${isMovie ? "active" : ""}" data-tab="movie" aria-pressed="${isMovie}">Movies</button>
      <button type="button" class="row-tab ${!isMovie ? "active" : ""}" data-tab="tv" aria-pressed="${!isMovie}">Series</button>
    `;
    return wrap;
  }

  async function switchTab(tab) {
    const tabsWrap = tab.closest(".row-tabs");
    if (!tabsWrap) return;

    const row = tab.closest(".row");
    if (!row) return;

    const targetTab = tab.dataset.tab;
    const currentTab = tabsWrap.querySelector(".row-tab.active")?.dataset.tab;
    if (targetTab === currentTab) return;

    // Update active state
    $$(".row-tab", tabsWrap).forEach(t => {
      t.classList.remove("active");
      t.setAttribute("aria-pressed", "false");
    });
    tab.classList.add("active");
    tab.setAttribute("aria-pressed", "true");

    const railId = row.dataset.railId;
    const rail = $(`#${railId}`);
    if (!rail) return;

    const rowKey = row.dataset.rowKey;
    const tileStyle = row.dataset.tileStyle || "poster";

    // Show loading state
    row.classList.add("row-loading");

    try {
      let items = [];
      if (rowKey === "genre_dropdown") {
        const genreId = state.activeGenres[rowKey] || GENRE_CONFIG.defaultGenreId;
        const data = targetTab === "tv"
          ? await TMDB.discoverTV(genreId)
          : await TMDB.discoverMovies(genreId);
        items = pickMediaItems(data.results || [], targetTab, 14, false);
      } else if (rowKey === "provider_dropdown") {
        const providerId = state.activeGenres[rowKey] || PROVIDER_CONFIG.defaultId;
        const data = await TMDB.discoverByProvider(targetTab, providerId);
        items = pickMediaItems(data.results || [], targetTab, 14, false);
      } else {
        // Fetch based on row type
        let data;
        if (rowKey === "top10") {
          data = await TMDB.getTrending(targetTab, 'day');
        } else if (rowKey === "trending_today") {
          data = targetTab === "tv"
            ? await TMDB.getTrending('tv', 'week')
            : await TMDB.getTrending('movie', 'week');
        } else if (rowKey === "top_rated") {
          data = targetTab === "tv"
            ? await TMDB.getTopRatedTV()
            : await TMDB.getTopRatedMovies();
        } else if (rowKey === "made_in_ph") {
          data = await TMDB.discoverFilipino('popularity.desc', 1, targetTab);
        } else if (rowKey === "new_ph") {
          data = await TMDB.discoverFilipino('primary_release_date.desc', 1, targetTab);
        } else if (rowKey === "top_ph") {
          data = await TMDB.discoverFilipino('vote_average.desc', 1, targetTab);
        } else if (rowKey === "new_global") {
          data = targetTab === "tv" ? await TMDB.discoverTV('', 1, 'first_air_date.desc') : await TMDB.discoverMovies('', 1, 'primary_release_date.desc');
        } else if (rowKey === "action") {
          data = targetTab === "tv" ? await TMDB.discoverTV(10759) : await TMDB.discoverMovies(28);
        } else if (rowKey === "comedy") {
          data = targetTab === "tv" ? await TMDB.discoverTV(35) : await TMDB.discoverMovies(35);
        } else if (rowKey === "scifi") {
          data = targetTab === "tv" ? await TMDB.discoverTV(10765) : await TMDB.discoverMovies(878);
        } else {
          data = targetTab === "tv"
            ? await TMDB.getTrending('tv', 'week')
            : await TMDB.getTrending('movie', 'week');
        }
        items = pickMediaItems(data.results || [], targetTab, rowKey === "top10" ? 10 : 14, false);
        if (rowKey === "top10") {
          items.forEach((item, index) => { item.rank = index + 1; });
        }
      }

      if (rowKey === "provider_dropdown") {
        const providerId = state.activeGenres[rowKey] || PROVIDER_CONFIG.defaultId;
        updateViewAllLink(row, rowKey, 'provider', targetTab, providerId);
      }

      const frag = document.createDocumentFragment();
      items.forEach((item, i) => {
        if (!item.mediaType) item.mediaType = targetTab;
        frag.appendChild(buildCard(item, tileStyle, rowKey, i));
      });
      if (rowKey !== "continue_watching" && rowKey !== "watch_later") {
        frag.appendChild(buildViewMoreCard(row, rowKey, tileStyle, rowKey === "provider_dropdown" ? "provider" : null, state.activeGenres[rowKey]));
      }
      rail.replaceChildren(frag);
      rail.scrollLeft = 0;
      updateArrows(rail);
    } catch (err) {
      console.error(err);
      showToast("Failed to load content.");
    } finally {
      row.classList.remove("row-loading");
    }
  }

  // ─── Dropdown Picker ───
  function buildDropdownPicker(row, railId) {
    const options = row.dropdownOptions || [];
    const activeId = row.activeDropdownId || options[0]?.id || 8;
    const activeName = options.find(o => o.id === activeId)?.name || "Select";

    // Track state
    state.activeGenres = state.activeGenres || {};
    state.activeGenres[row.key] = activeId;

    const isProvider = row.dropdownType === 'provider';

    const menuItems = options.map(opt => {
      let iconHtml = '';
      if (isProvider && opt.logo_path) {
        iconHtml = `<img src="${opt.local_logo}" class="provider-logo" alt="${esc(opt.name)}" loading="lazy" />`;
      }
      return `<button class="genre-option ${opt.id === activeId ? "active" : ""}" data-genre-id="${opt.id}" data-target="${railId}" data-type="${row.dropdownType}">${iconHtml}<span>${esc(opt.name)}</span></button>`;
    }).join("");

    return `
      <div class="genre-picker" data-genre-picker>
        <button class="genre-toggle" type="button" data-genre-toggle aria-haspopup="listbox" aria-expanded="false">
          <span class="genre-label">${esc(isProvider ? 'Only on ' + activeName : activeName)}</span>
          <svg class="genre-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </button>
        <div class="genre-menu${isProvider ? ' genre-menu--provider' : ''} hidden" data-genre-menu role="listbox">${menuItems}</div>
      </div>
    `;
  }

  function toggleGenreMenu(toggle) {
    const picker = toggle.closest("[data-genre-picker]");
    if (!picker) return;
    const menu = picker.querySelector("[data-genre-menu]");
    if (!menu) return;

    const isOpening = menu.classList.contains("hidden");
    closeAllGenreMenus();

    if (isOpening) {
      menu.classList.remove("hidden");
      picker.classList.add("open");
      toggle.setAttribute("aria-expanded", "true");
      const activeOpt = menu.querySelector(".genre-option.active") || menu.querySelector(".genre-option");
      if (activeOpt) activeOpt.focus({ preventScroll: false });

      // Close on outside click or Escape
      const close = (e) => {
        if (e.type === "keydown" && e.key !== "Escape") return;
        if (e.type === "click" && picker.contains(e.target)) return;
        menu.classList.add("hidden");
        picker.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
        document.removeEventListener("click", close);
        document.removeEventListener("keydown", close);
        if (e.type === "keydown") toggle.focus({ preventScroll: true });
      };
      setTimeout(() => {
        document.addEventListener("click", close);
        document.addEventListener("keydown", close);
      }, 0);
    }
  }

  function closeAllGenreMenus() {
    $$("[data-genre-menu]").forEach(m => m.classList.add("hidden"));
    $$("[data-genre-picker]").forEach(p => {
      p.classList.remove("open");
      p.querySelector("[data-genre-toggle]")?.setAttribute("aria-expanded", "false");
    });
  }

  async function selectGenre(option) {
    const dropdownId = Number(option.dataset.genreId);
    const dropdownType = option.dataset.type;
    const railId = option.dataset.target;
    if (!dropdownId || !railId) return;

    const picker = option.closest("[data-genre-picker]");
    const row = option.closest(".row");
    const rail = $(`#${railId}`);
    if (!row || !rail) return;

    const tileStyle = row.dataset.tileStyle || "poster";
    const rowKey = row.dataset.rowKey || "";
    const activeTab = row.querySelector(".row-tab.active")?.dataset.tab || "movie";

    // Update UI
    const label = picker?.querySelector(".genre-label");
    if (label) {
      label.textContent = dropdownType === 'provider' ? 'Only on ' + option.textContent.trim() : option.textContent.trim();
    }
    $$(`[data-genre-menu] .genre-option`, row).forEach(o => o.classList.remove("active"));
    option.classList.add("active");

        state.activeGenres[rowKey] = dropdownId;
        
        // Add a "View All" link if it's a provider or genre dropdown
        if (state.currentCategory !== 'all') { // Avoid adding view all logic unless they want to
          // Actually, let's just make clicking the label do it, or add a link
        }
    if (!window.TMDB_STATE) window.TMDB_STATE = { activeGenres: {} };
    window.TMDB_STATE.activeGenres[rowKey] = dropdownId;
    updateViewAllLink(row, rowKey, dropdownType, activeTab, dropdownId);
    closeAllGenreMenus();
    picker?.querySelector("[data-genre-toggle]")?.focus({ preventScroll: true });

    // Fetch
    row.classList.add("row-loading");
    try {
      let data;
      if (dropdownType === 'provider') {
        data = await TMDB.discoverByProvider(activeTab, dropdownId);
      } else {
        data = activeTab === "tv"
          ? await TMDB.discoverTV(dropdownId)
          : await TMDB.discoverMovies(dropdownId);
      }
      const items = pickMediaItems(data.results || [], activeTab, 14, false);

      const frag = document.createDocumentFragment();
      items.forEach((item, i) => {
        if (!item.mediaType) item.mediaType = activeTab;
        frag.appendChild(buildCard(item, tileStyle, rowKey, i));
      });
      frag.appendChild(buildViewMoreCard(row, rowKey, tileStyle, dropdownType, dropdownId));
      rail.replaceChildren(frag);
      rail.scrollLeft = 0;
      updateArrows(rail);
    } catch (err) {
      console.error(err);
      showToast("Failed to load genre content.");
    } finally {
      row.classList.remove("row-loading");
    }
  }

  // ─── Rails ───
  function initRailResizeListener() {
    if (state.railResizeBound) return;
    state.railResizeBound = true;
    let resizeRaf = null;
    window.addEventListener("resize", () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        $$(".card-rail").forEach(r => updateArrows(r));
      });
    }, { passive: true });
  }

  function bindRail(rail) {
    if (!rail || rail.dataset.bound === "1") return;
    rail.dataset.bound = "1";
    rail.addEventListener("scroll", () => updateArrows(rail), { passive: true });
    enableDrag(rail);
    updateArrows(rail);
  }

  function initRails() {
    $$(".card-rail").forEach(bindRail);
    initRailResizeListener();
  }

  function scrollRail(btn) {
    const targetId = btn.dataset.target;
    const rail = $(`#${targetId}`);
    if (!rail) return;

    const isLeft = btn.classList.contains("rail-arrow-left");
    const amount = rail.clientWidth * 0.8;
    rail.scrollBy({ left: isLeft ? -amount : amount, behavior: "smooth" });
    setTimeout(() => updateArrows(rail), 300);
  }

  function updateArrows(rail) {
    const wrap = rail.closest(".rail-container");
    if (!wrap) return;
    const row = rail.closest(".row");
    if (!row) return;

    const leftBtn = row.querySelector(".rail-arrow-left");
    const rightBtn = row.querySelector(".rail-arrow-right");
    const maxScroll = rail.scrollWidth - rail.clientWidth;

    if (leftBtn) leftBtn.disabled = rail.scrollLeft <= 4;
    if (rightBtn) rightBtn.disabled = rail.scrollLeft >= maxScroll - 4;
  }

  function enableDrag() {
    // Drag-to-scroll removed — touchpad users scroll natively,
    // mouse users use wheel (enableWheel) or arrow buttons.
  }

  // ─── Search ───
  // ─── Search logic migrated to search.js ───

  // ─── Player ───
  function openPlayer(type, id) {
    if (!id) return;
    
    let url = `watch.html?type=${type}&id=${id}`;
    
    // For anime lookup from home page, it uses TMDB search but wait, home page openPlayer doesn't easily know if it's anime unless passed in.
    // However, watch.js handles the TMDB id seamlessly for videasy (it uses tmdb ids for movies and tv, and anilist for anime, which home.js doesn't fetch yet for search).
    
    window.location.href = url;
  }



  function navigateTo(type, id) {
    if (!id) return;
    if (type !== "movie" && type !== "tv") return;
    const base = window.APP_CONFIG?.APP_BASE || "";
    const target = `${base}/media.html?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`;
    window.location.href = target;
  }

  function inferType(item) {
    return (item.title || item.release_date) ? "movie" : "tv";
  }

  function esc(s) {
    if (s == null) return "";
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => els.toast.classList.add("hidden"), 3000);
  }
})();
