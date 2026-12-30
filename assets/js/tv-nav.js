/*
 * Android TV / Smart TV D-Pad Spatial Navigation & Focus Controller
 * Lightweight, zero-dependency, works alongside mouse & touch seamlessly.
 */
(() => {
  'use strict';

  const TV_UA_RE = /Android.*TV|AFT[A-Z]|BRAVIA|GoogleTV|SMART-TV|SmartTV|Tizen|Web0S|webOS|Shield|MIBOX|Chromecast|CrKey|AppleTV|Roku|HbbTV|NetCast|Viera|TV Bro|Puffin.*TV/i;
  const isTV = TV_UA_RE.test(navigator.userAgent) ||
    (typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse) and (min-width: 1024px)').matches);

  const root = document.documentElement;
  if (isTV) {
    root.classList.add('is-tv', 'tv-nav-active');
  }
  window.IS_TV_DEVICE = isTV;

  const FOCUSABLE_SELECTOR = [
    'a[href]',
    'button:not([disabled])',
    'select:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  const DIR_KEYS = new Map([
    ['ArrowUp', 'up'],
    ['ArrowDown', 'down'],
    ['ArrowLeft', 'left'],
    ['ArrowRight', 'right'],
    ['Up', 'up'],
    ['Down', 'down'],
    ['Left', 'left'],
    ['Right', 'right']
  ]);

  const BACK_KEYS = new Set(['Escape', 'Esc', 'GoBack', 'BrowserBack', 'XF86Back', 'Back']);
  const BACK_KEYCODES = new Set([4, 27, 461, 10009]);

  let lastTrigger = null;
  let openedSelect = null;

  function clearOpenedSelect() {
    openedSelect = null;
  }

  function prefersReducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function isTextInput(el) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    if (tag === 'TEXTAREA') return true;
    if (tag === 'INPUT') {
      const type = (el.type || 'text').toLowerCase();
      return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(type);
    }
    return false;
  }

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    if (el.hidden || el.disabled) return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
    if (el.closest('[hidden], .hidden, [inert], [aria-hidden="true"]')) return false;
    // Skip inactive dialog elements
    const dialog = el.closest('dialog');
    if (dialog && !dialog.hasAttribute('open')) return false;
    // Skip hidden mobile dock on desktop/TV and vice versa
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;
    return true;
  }

  function getActiveScope() {
    // 1. Disclaimer modal (highest priority)
    const disclaimer = document.getElementById('disclaimerModal');
    if (disclaimer && !disclaimer.classList.contains('hidden') &&
        (disclaimer.tagName !== 'DIALOG' || disclaimer.hasAttribute('open'))) {
      return disclaimer;
    }

    // 2. Watch playback drawer
    const drawer = document.getElementById('playbackDrawer');
    if (drawer && drawer.hasAttribute('open')) {
      return drawer;
    }

    // 3. Search filter dropdown menu
    const filterMenu = document.getElementById('searchFilterMenu');
    if (filterMenu && getComputedStyle(filterMenu).display !== 'none') {
      return filterMenu;
    }

    // 4. Search overlay
    const searchOverlay = document.getElementById('searchOverlay');
    if (searchOverlay && !searchOverlay.classList.contains('hidden')) {
      return searchOverlay;
    }

    // 5. Open genre/provider dropdown menu on Home
    const openGenreMenu = document.querySelector('[data-genre-menu]:not(.hidden)');
    if (openGenreMenu) {
      return openGenreMenu;
    }

    return document;
  }

  function getCandidates(scope) {
    const raw = scope.querySelectorAll(FOCUSABLE_SELECTOR);
    const list = [];
    for (let i = 0; i < raw.length; i++) {
      const el = raw[i];
      // Skip rail scroll arrows during D-pad navigation — D-pad already scrolls rails natively!
      if (el.classList.contains('row-arrow')) continue;
      // Skip invisible/zero-opacity overlay items
      if (isVisible(el)) list.push(el);
    }
    return list;
  }

  function rectCenter(r) {
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function scoreCandidate(currentRect, candRect, dir, inSameRail) {
    const a = rectCenter(currentRect);
    const b = rectCenter(candRect);
    let primary = 0;
    let secondary = 0;

    if (dir === 'right') {
      primary = b.x - a.x;
      if (primary <= 4) return Infinity;
      // Overlap bonus along Y axis
      const overlapY = Math.min(currentRect.bottom, candRect.bottom) - Math.max(currentRect.top, candRect.top);
      secondary = Math.abs(b.y - a.y);
      if (overlapY > 0) secondary *= 0.35;
      if (inSameRail) return primary * 0.5 + secondary * 2;
      return primary + secondary * 3.5;
    }

    if (dir === 'left') {
      primary = a.x - b.x;
      if (primary <= 4) return Infinity;
      const overlapY = Math.min(currentRect.bottom, candRect.bottom) - Math.max(currentRect.top, candRect.top);
      secondary = Math.abs(b.y - a.y);
      if (overlapY > 0) secondary *= 0.35;
      if (inSameRail) return primary * 0.5 + secondary * 2;
      return primary + secondary * 3.5;
    }

    if (dir === 'down') {
      primary = b.y - a.y;
      if (primary <= 4) return Infinity;
      const overlapX = Math.min(currentRect.right, candRect.right) - Math.max(currentRect.left, candRect.left);
      secondary = Math.abs(b.x - a.x);
      if (overlapX > 0) secondary *= 0.4;
      return primary * 1.4 + secondary * 1.8;
    }

    if (dir === 'up') {
      primary = a.y - b.y;
      if (primary <= 4) return Infinity;
      const overlapX = Math.min(currentRect.right, candRect.right) - Math.max(currentRect.left, candRect.left);
      secondary = Math.abs(b.x - a.x);
      if (overlapX > 0) secondary *= 0.4;
      return primary * 1.4 + secondary * 1.8;
    }

    return Infinity;
  }

  function findNextInRail(current, rail, dir) {
    if (dir !== 'left' && dir !== 'right') return null;
    const items = Array.from(rail.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter(el => !el.classList.contains('row-arrow') && isVisible(el));
    const idx = items.indexOf(current);
    if (idx === -1) return null;
    const nextIdx = dir === 'right' ? idx + 1 : idx - 1;
    if (nextIdx < 0 || nextIdx >= items.length) return current; // stay at rail edge
    return items[nextIdx];
  }

  function findNextInVerticalContainer(current, container, dir) {
    if (dir !== 'up' && dir !== 'down') return null;
    const items = Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(isVisible);
    const idx = items.indexOf(current);
    if (idx === -1) return null;
    const nextIdx = dir === 'down' ? idx + 1 : idx - 1;
    if (nextIdx < 0 || nextIdx >= items.length) return null;
    return items[nextIdx];
  }

  function findBestTarget(current, dir, scope) {
    // 1. Inside a dropdown menu: strictly cycle Up/Down
    const menu = current.closest('[data-genre-menu], #searchFilterMenu');
    if (menu && scope === menu) {
      const next = findNextInVerticalContainer(current, menu, dir);
      return next || current;
    }

    // 2. Inside a horizontal card rail: Left/Right navigates strictly in order
    const rail = current.closest('.card-rail');
    if (rail && (dir === 'left' || dir === 'right')) {
      const next = findNextInRail(current, rail, dir);
      if (next) return next;
    }

    // 3. Inside a rail, moving Up/Down jumps cleanly to the nearest vertical band
    //    (skip other cards in the SAME rail!)
    const candidates = getCandidates(scope);
    const currentRect = current.getBoundingClientRect();

    let best = null;
    let bestScore = Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (el === current) continue;
      if (rail && (dir === 'up' || dir === 'down') && rail.contains(el)) continue;
      // Avoid jumping straight into the tiny dismiss button when moving horizontally off a continue card
      const candRect = el.getBoundingClientRect();
      const inSameRail = Boolean(rail && rail.contains(el));
      const score = scoreCandidate(currentRect, candRect, dir, inSameRail);
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }

    return best;
  }

  function scrollIntoSafeView(el) {
    const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
    const rail = el.closest('.card-rail');

    if (rail) {
      // Smoothly position horizontally inside the rail with generous margin for focus glow
      const railRect = rail.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const margin = 48;
      if (elRect.left < railRect.left + margin) {
        rail.scrollBy({ left: elRect.left - railRect.left - margin, behavior });
      } else if (elRect.right > railRect.right - margin) {
        rail.scrollBy({ left: elRect.right - railRect.right + margin, behavior });
      }
    }

    // Ensure vertical visibility with topbar clearance and overscan comfort
    const elRect = el.getBoundingClientRect();
    const topSafe = el.closest('.livetv-guide, .search-results, .watch-drawer-content') ? 24 : 96;
    const bottomSafe = 64;
    const vh = window.innerHeight || document.documentElement.clientHeight;

    const scrollParent = el.closest('.livetv-guide, .search-results, .genre-menu, .watch-drawer-content');
    if (scrollParent) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior });
      return;
    }

    if (el.closest('.topbar, .livetv-header')) {
      window.scrollTo({ top: 0, behavior });
      return;
    }

    if (elRect.top < topSafe) {
      window.scrollBy({ top: elRect.top - topSafe - 24, behavior });
    } else if (elRect.bottom > vh - bottomSafe) {
      window.scrollBy({ top: elRect.bottom - (vh - bottomSafe) + 24, behavior });
    }
  }

  function focusElement(el) {
    if (!el || !el.isConnected) return false;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
    scrollIntoSafeView(el);
    return true;
  }

  function handleBackKey(e) {
    // 1. Close search filter menu
    const filterMenu = document.getElementById('searchFilterMenu');
    if (filterMenu && getComputedStyle(filterMenu).display !== 'none') {
      e.preventDefault();
      filterMenu.style.display = 'none';
      document.getElementById('searchFilterToggle')?.setAttribute('aria-expanded', 'false');
      document.getElementById('searchFilterToggle')?.focus({ preventScroll: true });
      return true;
    }

    // 2. Close open genre menu on home
    const openMenu = document.querySelector('[data-genre-menu]:not(.hidden)');
    if (openMenu) {
      e.preventDefault();
      const picker = openMenu.closest('[data-genre-picker]');
      openMenu.classList.add('hidden');
      picker?.classList.remove('open');
      const toggle = picker?.querySelector('[data-genre-toggle]');
      toggle?.setAttribute('aria-expanded', 'false');
      toggle?.focus({ preventScroll: true });
      return true;
    }

    // 3. Close search overlay
    const searchOverlay = document.getElementById('searchOverlay');
    if (searchOverlay && !searchOverlay.classList.contains('hidden')) {
      e.preventDefault();
      document.getElementById('searchCloseBtn')?.click();
      if (lastTrigger && isVisible(lastTrigger)) {
        focusElement(lastTrigger);
        lastTrigger = null;
      } else {
        document.getElementById('openSearchBtn')?.focus({ preventScroll: true });
      }
      return true;
    }

    // 4. Close watch playback drawer
    const drawer = document.getElementById('playbackDrawer');
    if (drawer && drawer.hasAttribute('open')) {
      e.preventDefault();
      document.getElementById('closePlaybackDrawer')?.click();
      return true;
    }

    // 5. Disclaimer modal on watch/media/home
    const disclaimer = document.getElementById('disclaimerModal');
    if (disclaimer && !disclaimer.classList.contains('hidden') &&
        (disclaimer.tagName !== 'DIALOG' || disclaimer.hasAttribute('open'))) {
      if (document.getElementById('videoFrame')) {
        e.preventDefault();
        window.history.length > 1 ? window.history.back() : (window.location.href = './');
        return true;
      }
      e.preventDefault();
      document.getElementById('disclaimerOk')?.click();
      return true;
    }

    // 6. Close Live TV player when tuned
    const workspace = document.getElementById('liveTvWorkspace');
    if (workspace && workspace.classList.contains('is-tuned')) {
      e.preventDefault();
      document.getElementById('closeLiveTvPlayer')?.click();
      return true;
    }

    return false;
  }

  function handleKeyDown(e) {
    // Watch page shortcut: Menu / Info / ContextMenu / 'm' opens playback drawer
    const drawerBtn = document.getElementById('openPlaybackDrawer');
    const drawer = document.getElementById('playbackDrawer');
    if (drawerBtn && !drawerBtn.hidden && drawer && !drawer.hasAttribute('open')) {
      if (e.key === 'ContextMenu' || e.key === 'Info' || e.key === 'Menu' || e.keyCode === 82 ||
          (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'm' || e.key === 'M'))) {
        e.preventDefault();
        drawerBtn.click();
        return;
      }
    }

    // Handle Back / Escape remote keys
    const isBackKey = BACK_KEYS.has(e.key) || BACK_KEYCODES.has(e.keyCode) ||
      (e.key === 'Backspace' && !isTextInput(document.activeElement));
    if (isBackKey) {
      if (openedSelect) {
        clearOpenedSelect();
        return;
      }
      if (handleBackKey(e)) return;
      return;
    }

    // Handle remote Media Play/Pause buttons on Live TV / Radio
    if (e.key === 'MediaPlayPause' || e.keyCode === 179 || e.key === 'MediaPlay' || e.key === 'MediaPause') {
      const liveVideo = document.getElementById('liveVideoPlayer');
      const liveRadio = document.getElementById('liveRadioPlayer');
      const player = (liveRadio && !liveRadio.closest('[hidden]')) ? liveRadio
        : (liveVideo && !liveVideo.closest('[hidden]')) ? liveVideo : null;
      if (player) {
        e.preventDefault();
        if (e.key === 'MediaPause') player.pause();
        else if (e.key === 'MediaPlay') player.play().catch(() => {});
        else if (player.paused) player.play().catch(() => {});
        else player.pause();
        return;
      }
    }

    const active = document.activeElement;

    // On Android TV remotes, OK/Enter often fires 'Enter' instead of 'Space' on checkboxes/switches
    if (e.key === 'Enter' && active && active.tagName === 'INPUT' && active.type === 'checkbox') {
      e.preventDefault();
      active.click();
      return;
    }

    // Track native <select> open/closed state so ArrowUp/Down navigate spatially
    // when closed (moving to movies below!) instead of changing the selected option.
    if (active && active.tagName === 'SELECT') {
      const isOpenKey = e.key === ' ' || e.key === 'Spacebar' || e.key === 'F4' ||
        (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp'));
      if (e.key === 'Enter') {
        if (openedSelect === active) {
          // Pressing Enter inside an open picker confirms & closes it
          clearOpenedSelect();
          return;
        }
        if (typeof active.showPicker === 'function') {
          e.preventDefault();
          openedSelect = active;
          try {
            active.showPicker();
          } catch {
            // Fall back silently if browser restricts showPicker()
            clearOpenedSelect();
          }
          return;
        }
        openedSelect = active;
        return;
      }
      if (isOpenKey) {
        openedSelect = openedSelect === active ? null : active;
        return;
      }
    }

    // Only intercept arrow keys when not typing (or allow ArrowDown out of search input)
    const dir = DIR_KEYS.get(e.key);
    if (!dir) return;

    if (isTextInput(active)) {
      // Allow moving down out of search inputs straight into results / episodes / channels!
      if (dir === 'down') {
        let targetSel = '';
        if (active.id === 'searchInput') {
          targetSel = '#searchResults .search-recent-item, #searchResults .search-item-header, #searchResults button, #searchResults a';
        } else if (active.id === 'episodeSearch') {
          targetSel = '#episodesList .episode-card:not([hidden]), #actorsGrid a, #recommendGrid .recommend-card';
        } else if (active.id === 'liveTvSearchInput') {
          targetSel = '#livetvGrid .channel-card, #moreLiveTvChannels:not([hidden])';
        }
        if (targetSel) {
          const firstResult = document.querySelector(targetSel);
          if (firstResult && isVisible(firstResult)) {
            e.preventDefault();
            root.classList.add('tv-nav-active');
            focusElement(firstResult);
          }
        }
      }
      return;
    }

    // If a native <select> popup is currently open, let arrow keys browse its options
    if (active && active.tagName === 'SELECT' && openedSelect === active) {
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const scope = getActiveScope();
    root.classList.add('tv-nav-active');

    // If nothing meaningful is focused (or focus is outside the active modal), focus the best initial control
    const hasValidFocus = active && active !== document.body && active !== root &&
      (scope === document || scope.contains(active)) && isVisible(active);

    if (!hasValidFocus) {
      e.preventDefault();
      const candidates = getCandidates(scope);
      const preferred = scope.querySelector('#disclaimerOk, #heroPlayBtn, #closePlaybackDrawer, .card, .channel-card, #typeFilter');
      const target = (preferred && isVisible(preferred)) ? preferred : candidates[0];
      if (target) focusElement(target);
      return;
    }

    const target = findBestTarget(active, dir, scope);
    if (target) {
      e.preventDefault();
      if (target !== active) focusElement(target);
    }
  }

  // Track trigger button before opening search overlay so Back restores focus
  document.addEventListener('click', (e) => {
    const searchTrigger = e.target.closest('#openSearchBtn, #openSearchBtnMobile');
    if (searchTrigger) lastTrigger = searchTrigger;
  }, true);

  // Track native <select> picker lifecycle across mouse, touch, and remote
  document.addEventListener('pointerdown', (e) => {
    const sel = e.target.closest('select');
    if (sel) openedSelect = openedSelect === sel ? null : sel;
    else clearOpenedSelect();
  }, true);
  document.addEventListener('change', (e) => {
    if (e.target?.tagName === 'SELECT') clearOpenedSelect();
  }, true);
  document.addEventListener('blur', (e) => {
    if (e.target === openedSelect) clearOpenedSelect();
  }, true);
  window.addEventListener('blur', clearOpenedSelect);

  // Switch off TV focus glow if user uses a real mouse
  let lastMouseX = 0;
  let lastMouseY = 0;
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (Math.hypot(e.clientX - lastMouseX, e.clientY - lastMouseY) > 6) {
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      if (!isTV) root.classList.remove('tv-nav-active');
    }
  }, { passive: true });

  document.addEventListener('keydown', handleKeyDown, true);

  // Ensure TV disclaimer modal gets focus immediately when displayed
  function focusInitialModal() {
    const disclaimer = document.getElementById('disclaimerModal');
    const okBtn = document.getElementById('disclaimerOk');
    if (disclaimer && okBtn && !disclaimer.classList.contains('hidden') &&
        (disclaimer.tagName !== 'DIALOG' || disclaimer.hasAttribute('open'))) {
      if (isTV || root.classList.contains('tv-nav-active')) {
        requestAnimationFrame(() => focusElement(okBtn));
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', focusInitialModal, { once: true });
  } else {
    focusInitialModal();
  }

  window.TVNav = { isTV, focusElement, scrollIntoSafeView };
})();
