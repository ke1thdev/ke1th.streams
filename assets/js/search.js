"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const overlay = document.getElementById("searchOverlay");
  const openBtns = document.querySelectorAll("#openSearchBtn, #openSearchBtnMobile");
  const closeBtn = document.getElementById("searchCloseBtn");
  const input = document.getElementById("searchInput");
  const clearBtn = document.getElementById("searchClearBtn");
  const resultsEl = document.getElementById("searchResults");
  const filterBtns = document.querySelectorAll(".search-filter-option");
  const filterLabel = document.getElementById("searchFilterLabel");
  const filterToggle = document.getElementById("searchFilterToggle");
  const filterMenu = document.getElementById("searchFilterMenu");

  if (!overlay || !input) return;

  let searchFilter = "all";
  let searchDebounce = null;
  const FALLBACK_POSTER = "assets/imgs/android-chrome-192x192.png";

  const esc = (str) => {
    const div = document.createElement("div");
    div.innerText = str || "";
    return div.innerHTML;
  };

  const getHistory = () => {
    try { return JSON.parse(localStorage.getItem("search_history")) || []; }
    catch { return []; }
  };

  const saveHistory = (q) => {
    let hist = getHistory();
    hist = hist.filter(x => x.toLowerCase() !== q.toLowerCase());
    hist.unshift(q);
    if (hist.length > 10) hist.pop();
    localStorage.setItem("search_history", JSON.stringify(hist));
  };

  const clearHistory = () => {
    localStorage.removeItem("search_history");
    renderHistory();
  };

  const renderHistory = () => {
    const hist = getHistory();
    if (!hist.length) {
      resultsEl.innerHTML = `<div style="padding: 40px 20px; color: #888; text-align: center; font-size: 0.95rem;">Type to search for movies, TV shows, cast & crew,<br>or enter an exact IMDB / TMDB ID.</div>`;
      return;
    }
    resultsEl.innerHTML = `
      <div class="search-recent-header" style="display:flex; justify-content:space-between; padding: 10px 16px; align-items:center;">
        <span style="color:var(--text-bright); font-weight:600; font-size:1rem;">Recent Searches</span>
        <button id="clearRecentBtn" style="background:none; border:none; color:var(--brand); cursor:pointer; font-size:0.85rem; font-weight:600;">Clear All</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px; padding:0 12px;">
        ${hist.map(q => `
          <button type="button" class="search-recent-item" data-query="${esc(q)}" style="display:flex; align-items:center; gap:12px; padding:12px; background:rgba(255,255,255,0.05); border-radius:8px; cursor:pointer; transition:background 0.2s;">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#888" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <span style="color:#ddd; font-weight:500;">${esc(q)}</span>
          </button>
        `).join("")}
      </div>
    `;
    const clr = resultsEl.querySelector("#clearRecentBtn");
    if (clr) clr.addEventListener("click", clearHistory);
  };

  const openSearch = () => {
    overlay.classList.remove("hidden");
    input.value = "";
    if (clearBtn) clearBtn.classList.add("hidden");
    renderHistory();
    requestAnimationFrame(() => input.focus());
  };

  const closeSearch = () => {
    overlay.classList.add("hidden");
    input.value = "";
    resultsEl.innerHTML = "";
  };

  openBtns.forEach(btn => btn.addEventListener("click", openSearch));
  if (closeBtn) closeBtn.addEventListener("click", closeSearch);
  overlay.addEventListener("click", (e) => {
    if (!e.target.closest(".search-container")) closeSearch();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !overlay.classList.contains("hidden")) closeSearch();
  });

  if (filterToggle && filterMenu) {
    filterToggle.setAttribute("aria-expanded", "false");
    filterToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      const isVisible = filterMenu.style.display === "flex";
      filterMenu.style.display = isVisible ? "none" : "flex";
      filterToggle.setAttribute("aria-expanded", String(!isVisible));
      const chev = filterToggle.querySelector("svg");
      if (chev) chev.style.transform = isVisible ? "rotate(0deg)" : "rotate(180deg)";
      if (!isVisible) {
        const activeOpt = filterMenu.querySelector(".search-filter-option.active") || filterMenu.querySelector(".search-filter-option");
        activeOpt?.focus({ preventScroll: true });
      }
    });
    document.addEventListener("click", () => {
      filterMenu.style.display = "none";
      filterToggle.setAttribute("aria-expanded", "false");
      const chev = filterToggle.querySelector("svg");
      if (chev) chev.style.transform = "rotate(0deg)";
    });
    filterBtns.forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        filterBtns.forEach(b => { b.classList.remove("active"); b.style.color = "#888"; });
        btn.classList.add("active");
        btn.style.color = "#fff";
        filterLabel.textContent = btn.textContent;
        searchFilter = btn.dataset.filter || "all";
        filterMenu.style.display = "none";
        filterToggle.setAttribute("aria-expanded", "false");
        const chev = filterToggle.querySelector("svg");
        if (chev) chev.style.transform = "rotate(0deg)";
        filterToggle.focus({ preventScroll: true });
        const q = input.value.trim();
        if (q.length >= 2) doSearch(q);
      });
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      input.value = "";
      clearBtn.classList.add("hidden");
      renderHistory();
      input.focus();
    });
  }

  input.addEventListener("input", () => {
    const q = input.value.trim();
    if (clearBtn) {
      if (q.length > 0) clearBtn.classList.remove("hidden");
      else clearBtn.classList.add("hidden");
    }
    clearTimeout(searchDebounce);
    if (q.length < 2) {
      renderHistory();
      return;
    }
    searchDebounce = setTimeout(() => doSearch(q), 300);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const q = input.value.trim();
      if (q.length >= 2) {
        saveHistory(q);
        clearTimeout(searchDebounce);
        doSearch(q);
      }
    }
  });

  resultsEl.addEventListener("click", (e) => {
    const recent = e.target.closest(".search-recent-item");
    if (recent) {
      e.stopPropagation();
      input.value = recent.dataset.query;
      doSearch(recent.dataset.query);
      return;
    }

    const card = e.target.closest(".search-item");
    if (card) {
      // If clicking a button, navigate
      const navBtn = e.target.closest(".search-play-btn, .search-more-btn");
      if (navBtn) {
        const id = card.dataset.id;
        const type = card.dataset.type;
        if (id && type) {
          saveHistory(input.value.trim());
          const base = window.APP_CONFIG?.APP_BASE || "";
          window.location.href = `${base}/media.html?type=${type}&id=${id}`;
        }
        return;
      }
      
      // Otherwise toggle expanded state
      const isExpanded = card.classList.contains("expanded");
      
      // Close all others
      resultsEl.querySelectorAll(".search-item.expanded").forEach(el => {
        el.classList.remove("expanded");
        el.querySelector(".search-item-header")?.setAttribute("aria-expanded", "false");
      });
      
      // Toggle current
      if (!isExpanded) {
        card.classList.add("expanded");
        card.querySelector(".search-item-header")?.setAttribute("aria-expanded", "true");
        if (document.documentElement.classList.contains("tv-nav-active")) {
          requestAnimationFrame(() => card.querySelector(".search-play-btn")?.focus({ preventScroll: false }));
        }
      }
    }
  });

  async function doSearch(query) {
    try {
      let results = [];
      const TMDB_IMG = path => window.SiteImages.tmdb(path, 'w200');

      resultsEl.innerHTML = `<div class="spinner" style="margin: 40px auto;"></div>`;

      // Intelligent Search: IMDB or TMDB ID
      if (/^tt\d{7,8}$/.test(query)) {
        const data = await TMDB.get(`/find/${query}`, { external_source: 'imdb_id' });
        if (data.movie_results?.length) results.push(...data.movie_results.map(m => ({ ...m, media_type: 'movie' })));
        if (data.tv_results?.length) results.push(...data.tv_results.map(m => ({ ...m, media_type: 'tv' })));
      } else {
        if (/^\d{3,}$/.test(query)) {
          try {
            const [m, t] = await Promise.allSettled([
              TMDB.get(`/movie/${query}`),
              TMDB.get(`/tv/${query}`)
            ]);
            if (m.status === 'fulfilled' && m.value && m.value.id) {
              m.value.media_type = 'movie';
              results.push(m.value);
            }
            if (t.status === 'fulfilled' && t.value && t.value.id) {
              t.value.media_type = 'tv';
              results.push(t.value);
            }
          } catch (e) { }
        }

        let endpoint = '/search/multi';
        if (searchFilter === 'movie') endpoint = '/search/movie';
        if (searchFilter === 'tv') endpoint = '/search/tv';
        if (searchFilter === 'person') endpoint = '/search/person';

        const data = await TMDB.get(endpoint, { query, page: 1, include_adult: false });
        (data.results || []).forEach(item => {
          const type = item.media_type || (searchFilter === 'movie' ? 'movie' : (searchFilter === 'tv' ? 'tv' : null));
          if ((item.media_type === 'person' || searchFilter === 'person') && item.known_for) {
            results.push(...item.known_for.filter(kf => (kf.media_type === 'movie' || kf.media_type === 'tv') && (kf.poster_path || kf.backdrop_path)));
          } else if ((type === 'movie' || type === 'tv') && (item.poster_path || item.backdrop_path)) {
            item.media_type = type;
            results.push(item);
          }
        });
      }

      // Deduplicate
      const seen = new Set();
      results = results.filter(item => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      }).slice(0, 20);

      if (!results.length) {
        resultsEl.innerHTML = `<p class="search-empty" style="padding: 20px; color: #888; text-align: center;">No results for "${esc(query)}"</p>`;
        return;
      }

      resultsEl.innerHTML = results.map(item => {
        const title = item.title || item.name || "Untitled";
        const year = (item.release_date || item.first_air_date || "").slice(0, 4);
        const type = item.media_type === "tv" ? "TV Show" : "Movie";
        const artwork = item.poster_path || item.backdrop_path;
        const poster = artwork ? TMDB_IMG(artwork) : FALLBACK_POSTER;
        const artworkAttrs = artwork ? window.SiteImages.attrs(artwork, 'w200', item.backdrop_path) : '';
        const rating = Number(item.vote_average || 0).toFixed(1);
        const overview = item.overview || "No description available.";

        return `
          <div class="search-item" data-id="${item.id}" data-type="${item.media_type}" data-title="${esc(title)}">
            <button type="button" class="search-item-header" aria-expanded="false">
              <img ${artworkAttrs} class="search-item-poster" src="${poster}" alt="${esc(title)}" loading="lazy" decoding="async" />
              <div class="search-item-info">
                <div class="search-item-title">${esc(title)}</div>
                <div class="search-item-meta">${type} | ${year} | <span>★ ${rating}</span></div>
              </div>
              <div class="search-item-chevron" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </div>
            </button>
            <div class="search-item-details">
              <div class="search-item-desc">${esc(overview)}</div>
              <div class="search-item-actions">
                <button type="button" class="search-play-btn">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"></path></svg>
                  Play
                </button>
                <button type="button" class="search-more-btn">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                  More Info
                </button>
              </div>
            </div>
          </div>
        `;
      }).join("");
    } catch (err) {
      console.error(err);
      resultsEl.innerHTML = `<p class="search-error" style="padding: 20px; color: #e50914; text-align: center;">Search failed. Try again.</p>`;
    }
  }
});
