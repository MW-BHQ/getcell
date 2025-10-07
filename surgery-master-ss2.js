  // Replace with your Web App URL
    const webAppUrlTH = 'https://script.google.com/macros/s/AKfycbzGJPpJGBSxU46EHUuON6LEhBHZPTXvkn5lp6S_exF4jHsYK0HcifAtoevjUpZyGE-T/exec';
    const webAppUrlEN = 'https://script.google.com/macros/s/AKfycbxdy03-lTUuaG_1KXyyMFPGYpK2JSVZ8spSJ6_dMUF4HBCe7D1J2uAbW_WF5_2KjEYojw/exec';

    // ---- 14-day client cache ----
  const CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
  const FETCH_TIMEOUT_MS = 8000; // abort slow fetches

  const cacheKey = (lang, cells) => {
    const sorted = [...new Set(cells)].sort().join(',');
    return `sheet:${lang}:${sorted}`;
  };
  const readCache = (key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const { at, data } = JSON.parse(raw);
      if (!at || !data) return null;
      if (Date.now() - at > CACHE_TTL_MS) return null;
      return data;
    } catch { return null; }
  };
  const writeCache = (key, data) => {
    try {
      localStorage.setItem(key, JSON.stringify({ at: Date.now(), data }));
    } catch {}
  };

  // Global object to store cell data
  let cellData = {};

  function renderAll() {
    document.querySelectorAll('[data-cell]').forEach(el => {
      const cell = el.getAttribute('data-cell');
      const value = fetchData(cell);

      if (el.tagName === 'IMG') {
        el.loading = el.loading || 'lazy';
        el.src = value || 'https://static.bangkokhospital.com/uploads/2025/02/default-image.png';
      } else if (el.tagName === 'A') {
        el.href = value || '#';
      } else {
        el.textContent = value;
      }
    });
  }

  function paintPlaceholders() {
    document.querySelectorAll('[data-cell]').forEach(el => {
      if (el.tagName !== 'IMG' && (!el.textContent || el.textContent.trim() === '')) {
        el.textContent = '…';
      }
    });
  }

  function loadData(cells, webAppUrl, langKey) {
    // try cache first
    const key = cacheKey(langKey, cells);
    const cached = readCache(key);
    if (cached) {
      cellData = cached;
      renderAll(); // instant paint from cache
    } else {
      paintPlaceholders(); // show placeholders while fetching first time
    }

    // then fetch fresh with timeout; if success, update cache + repaint
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort('timeout'), FETCH_TIMEOUT_MS);

    fetch(`${webAppUrl}?cells=${encodeURIComponent([...new Set(cells)].join(','))}`, { signal: ctl.signal })
      .then(r => {
        clearTimeout(t);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(data => {
        if (!data || typeof data !== 'object') return;
        writeCache(key, data);
        cellData = data;
        renderAll();
      })
      .catch(err => {
        clearTimeout(t);
        // keep cached UI on error; just log
        console.warn('Fetch error (using cache if available):', err);
      });
  }

  // Function to retrieve data from stored object
  function fetchData(cell) {
    return cellData[cell] ?? 'Loading...';
  }

  // Fetch the data once when the page loads
  window.onload = () => {
    const cellsToFetch = Array.from(document.querySelectorAll('[data-cell]'))
      .map(el => el.getAttribute('data-cell'))
      .filter(Boolean);

    const pathSegments = window.location.pathname.split('/').filter(Boolean);
    const firstPath = pathSegments.length > 0 ? `/${pathSegments[0]}/` : '/';
    const langKey = firstPath === '/en/' ? 'en' : 'th';

    if (cellsToFetch.length > 0) {
      if (langKey === 'en') {
        loadData(cellsToFetch, webAppUrlEN, langKey);
      } else {
        loadData(cellsToFetch, webAppUrlTH, langKey);
      }
    }
  };
