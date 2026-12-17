    const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
    if (tg) {
      tg.ready();
      tg.expand();
      if (typeof tg.disableVerticalSwipes === 'function') tg.disableVerticalSwipes();
      if (typeof tg.enableClosingConfirmation === 'function') tg.enableClosingConfirmation();
    }

    const APP_VERSION = '5.47.0';
    const LAST_UPDATED_AT = '17.12.2026 18:39';
    function safeJsonParse(raw, fallback) {
      if (!raw) return fallback;
      try {
        const parsed = JSON.parse(raw);
        return (parsed === null || parsed === undefined) ? fallback : parsed;
      } catch (e) {
        return fallback;
      }
    }
    { const _vb = document.getElementById('appVersionBadge'); if (_vb) _vb.textContent = 'v' + APP_VERSION; }

    window._asTexCache = (function() {
      let dbPromise = null;
      function openDB() {
        if (dbPromise) return dbPromise;
        if (typeof indexedDB === 'undefined') return Promise.resolve(null);
        dbPromise = new Promise(res => {
          try {
            const req = indexedDB.open('AgentScopeTexCache', 4);
            req.onupgradeneeded = (ev) => {
              const db = req.result;
              if (ev.oldVersion < 4 && db.objectStoreNames.contains('tex')) {
                try { db.deleteObjectStore('tex'); } catch (_) {}
              }
              if (!db.objectStoreNames.contains('tex')) db.createObjectStore('tex');
            };
            req.onsuccess = () => res(req.result);
            req.onerror = () => res(null);
          } catch (_) { res(null); }
        });
        return dbPromise;
      }
      async function getBitmap(key) {
        const db = await openDB();
        if (!db) return null;
        return new Promise(res => {
          try {
            const tx = db.transaction('tex', 'readonly');
            const req = tx.objectStore('tex').get(key);
            req.onsuccess = async () => {
              const blob = req.result;
              if (!blob) return res(null);
              try {
                if (typeof createImageBitmap === 'function') {
                  const bmp = await createImageBitmap(blob);
                  return res(bmp);
                }
              } catch (_) {}
              res(null);
            };
            req.onerror = () => res(null);
          } catch (_) { res(null); }
        });
      }
      async function saveBlob(key, blob) {
        if (!blob) return;
        const db = await openDB();
        if (!db) return;
        try {
          const tx = db.transaction('tex', 'readwrite');
          tx.objectStore('tex').put(blob, key);
        } catch (_) {}
      }
      function saveCanvas(key, canvas, mime, quality) {
        if (!canvas) return;
        try {
          if (typeof canvas.convertToBlob === 'function') {
            canvas.convertToBlob({ type: mime || 'image/webp', quality: quality || 0.90 }).then(b => saveBlob(key, b)).catch(() => {});
          } else if (typeof canvas.toBlob === 'function') {
            canvas.toBlob(b => { if (b) saveBlob(key, b); }, mime || 'image/webp', quality || 0.90);
          }
        } catch (_) {}
      }
      return { getBitmap, saveBlob, saveCanvas };
    })();


    const AS_SVG = {
      spark: { c: '#fde047', p: '<path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z"/>' },
      scope: { c: '#38bdf8', p: '<path d="m10 10-5 5 2 2 5-5"/><path d="m14 6 4 4-6 6-4-4Z"/><path d="m17 3 4 4-2 2-4-4Z"/><path d="M12 13v8"/><path d="m9 21 3-4 3 4"/>' },
      target: { c: '#38bdf8', p: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>' },
      camera: { c: '#e2e8f0', p: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>' },
      lock: { c: '#94a3b8', p: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>' },
      unlock: { c: '#4ade80', p: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>' },
      cmos: { c: '#7dd3fc', p: '<rect width="14" height="10" x="2" y="7" rx="2"/><path d="m16 10 6-3v10l-6-3Z"/>' },
      laptop: { c: '#7dd3fc', p: '<rect width="18" height="12" x="3" y="4" rx="2"/><path d="M2 20h20"/>' },
      dew: { c: '#fb923c', p: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>' },
      bolt: { c: '#fde047', p: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>' },
      moon: { c: '#fde68a', p: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>' },
      fullmoon: { c: '#e2e8f0', p: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.5"/><circle cx="15" cy="14" r="1"/><circle cx="14" cy="8" r="1"/>' },
      newmoon: { c: '#94a3b8', p: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18 7 7 0 0 1 0-18Z" fill="currentColor" opacity="0.35"/>' },
      bloodmoon: { c: '#f87171', p: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>' },
      sun: { c: '#fde047', p: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-15.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41m12.73-12.73-1.41 1.41"/>' },
      dawn: { c: '#fbbf24', p: '<path d="M12 2v6M4.93 10.93l1.41 1.41M2 18h20M17.66 12.34l1.41-1.41M16 18a4 4 0 0 0-8 0"/><path d="m8 6 4-4 4 4"/>' },
      sunset: { c: '#fb923c', p: '<path d="M12 10V2M4.93 10.93l1.41 1.41M2 18h20M17.66 12.34l1.41-1.41M16 18a4 4 0 0 0-8 0"/><path d="m16 6-4 4-4-4"/>' },
      night: { c: '#a78bfa', p: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/><path d="M19 3v4M21 5h-4"/>' },
      saturn: { c: '#fde68a', p: '<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="3.8" transform="rotate(-24 12 12)"/>' },
      earth: { c: '#38bdf8', p: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>' },
      iss: { c: '#7dd3fc', p: '<path d="M13 7 9 3 5 7l4 4"/><path d="m17 11 4 4-4 4-4-4"/><path d="m8 12 4 4 6-6-4-4Z"/><path d="m16 8 3-3"/><path d="M9 21a6 6 0 0 0-6-6"/>' },
      comet: { c: '#38bdf8', p: '<circle cx="7" cy="17" r="3.5"/><path d="m9.5 14.5 9.5-9.5M11 17l9-5M7 13l5-9"/>' },
      meteor: { c: '#fde047', p: '<path d="m14.5 9.5 6-6M10 10l8-8M11 15l9-5"/><path d="m7 12 1.5 3.5L12 17l-3.5 1.5L7 22l-1.5-3.5L2 17l3.5-1.5Z"/>' },
      star: { c: '#fde047', p: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>' },
      clock: { c: '#fde68a', p: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>' },
      timer: { c: '#fda4af', p: '<path d="M10 2h4M12 14l4-4"/><circle cx="12" cy="14" r="8"/>' },
      hourglass: { c: '#cbd5e1', p: '<path d="M5 22h14M5 2h14M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>' },
      fastfwd: { c: '#7dd3fc', p: '<polygon points="13 19 22 12 13 5 13 19"/><polygon points="2 19 11 12 2 5 2 19"/>' },
      joystick: { c: '#e2e8f0', p: '<path d="M12 11V4"/><circle cx="12" cy="3" r="1.5"/><path d="M5 15h14l2 5H3Z"/><path d="M8 15v-2a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>' },
      swap: { c: '#e2e8f0', p: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>' },
      stop: { c: '#fda4af', p: '<rect width="14" height="14" x="5" y="5" rx="2"/>' },
      exit: { c: '#e2e8f0', p: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>' },
      stack: { c: '#6ee7b7', p: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>' },
      share: { c: '#e2e8f0', p: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" x2="12" y1="2" y2="15"/>' },
      save: { c: '#e2e8f0', p: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>' },
      sliders: { c: '#7dd3fc', p: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>' },
      contrast: { c: '#cbd5e1', p: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor" opacity="0.45"/>' },
      palette: { c: '#c4b5fd', p: '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>' },
      temp: { c: '#fda4af', p: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>' },
      eye: { c: '#7dd3fc', p: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>' },
      compass: { c: '#7dd3fc', p: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>' },
      pin: { c: '#7dd3fc', p: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>' },
      spy: { c: '#38bdf8', p: '<path d="M2 12h20"/><path d="m7 12 2-6h6l2 6"/><circle cx="8" cy="17" r="3"/><circle cx="16" cy="17" r="3"/><path d="M11 17h2"/>' },
      cloud: { c: '#cbd5e1', p: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>' },
      redmode: { c: '#f87171', p: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor"/>' },
      film: { c: '#fde047', p: '<rect width="18" height="14" x="3" y="5" rx="2"/><path d="m10 9 5 3-5 3Z"/>' },
      sound: { c: '#e2e8f0', p: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>' },
      vibrate: { c: '#e2e8f0', p: '<rect width="10" height="16" x="7" y="4" rx="2"/><path d="M3 8v8M21 8v8"/>' },
      calendar: { c: '#e2e8f0', p: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>' },
      trash: { c: '#fca5a5', p: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>' },
      trophy: { c: '#fde047', p: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>' },
      medal: { c: '#f9a8d4', p: '<path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><path d="M11 12 5.12 2.2M13 12l5.88-9.8M8 7h8"/><circle cx="12" cy="17" r="5"/>' },
      crown: { c: '#fde047', p: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/>' },
      quest: { c: '#86efac', p: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>' },
      bulb: { c: '#fde047', p: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6M10 22h4"/>' },
      bug: { c: '#fca5a5', p: '<path d="m8 2 1.88 1.88M14.12 3.88 16 2M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4"/>' },
      rocket: { c: '#7dd3fc', p: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>' },
      wrench: { c: '#7dd3fc', p: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>' },
      globe: { c: '#7dd3fc', p: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>' },
      check: { c: '#4ade80', p: '<path d="M20 6 9 17l-5-5"/>' },
      ban: { c: '#fda4af', p: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>' },
      shield: { c: '#fda4af', p: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>' },
      users: { c: '#7dd3fc', p: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' },
      mega: { c: '#86efac', p: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>' },
      ghost: { c: '#d8b4fe', p: '<path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z"/>' },
      mail: { c: '#c4b5fd', p: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>' },
      edit: { c: '#e2e8f0', p: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>' },
      ruler: { c: '#7dd3fc', p: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2"/>' },
      chart: { c: '#7dd3fc', p: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>' },
      tripod: { c: '#7dd3fc', p: '<circle cx="12" cy="5" r="2.5"/><path d="M12 7.5V21M12 10l-6 11M12 10l6 11"/>' },
      eyepiece: { c: '#7dd3fc', p: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>' },
      gift: { c: '#fde047', p: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>' },
      dice: { c: '#7dd3fc', p: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><path d="M16 8h.01M8 8h.01M8 16h.01M16 16h.01M12 12h.01"/>' },
      broom: { c: '#fca5a5', p: '<path d="m13 11 9-9M14.6 12.6c.8.8.9 2.1.2 3L10 22l-8-8 6.4-4.8c.9-.7 2.2-.6 3 .2Z"/>' },
      boom: { c: '#fca5a5', p: '<path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>' },
      info: { c: '#7dd3fc', p: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>' },
      nebula: { c: '#c084fc', p: '<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7a5 5 0 1 0 5 5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>' },
      halpha: { c: '#f43f5e', p: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4" fill="currentColor" opacity="0.35"/>' },
      filter: { c: '#94a3b8', p: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>' },
      frame: { c: '#7dd3fc', p: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>' },
      fire: { c: '#fb923c', p: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>' },
      spark_new: { c: '#38bdf8', p: '<path d="M12 3v18M3 12h18m-2.5-6.5-13 13m0-13 13 13"/>' },
      run: { c: '#7dd3fc', p: '<path d="M13 4v6l5 3"/><circle cx="13" cy="4" r="2"/><path d="m6 20 4-5 3 2 3-4"/>' },
      plus: { c: '#86efac', p: '<path d="M12 5v14M5 12h14"/>' },
      minus: { c: '#fca5a5', p: '<path d="M5 12h14"/>' },
      book: { c: '#38bdf8', p: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>' },
      galaxy: { c: '#7dd3fc', p: '<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 12c4-4 8-2 8 2 0 5-5 8-10 6-6-2-8-9-4-14 3-4 10-4 14 0"/>' },
      partly_cloudy: { c: '#fde68a', p: '<path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41M15.95 12.5a4 4 0 0 0-7.45-2"/><path d="M13 22H7a5 5 0 1 1 .5-9.98 6 6 0 0 1 11.45 1.98A4 4 0 0 1 17 22Z" stroke="#cbd5e1"/>' },
      thumb: { c: '#7dd3fc', p: '<path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>' },
      gold: { c: '#facc15', p: '<circle cx="12" cy="14" r="6"/><path d="M9 9 6 2h12l-3 7"/><path d="M12 11v6"/>' },
      silver: { c: '#e2e8f0', p: '<circle cx="12" cy="14" r="6"/><path d="M9 9 6 2h12l-3 7"/><path d="M10.5 12.5h3v3h-3z"/>' },
      bronze: { c: '#fb923c', p: '<circle cx="12" cy="14" r="6"/><path d="M9 9 6 2h12l-3 7"/><path d="M10.5 14h3"/>' }
    };
    const AS_EMOJI_MAP = {
      '✨':'spark','🔭':'scope','🎯':'target','📸':'camera','🔒':'lock','🔓':'unlock',
      '📹':'cmos','💻':'laptop','🔥':'dew','⚡':'bolt','🌙':'moon','🌓':'moon','🌒':'moon','🌔':'moon','🌖':'moon','🌗':'moon','🌘':'moon',
      '🌕':'fullmoon','🌑':'newmoon','🩸':'bloodmoon','☀️':'sun','☀':'sun','🌅':'dawn','🌇':'sunset','🌌':'night',
      '🪐':'saturn','🌍':'earth','🛰️':'iss','🛰':'iss','☄️':'comet','☄':'comet','🌠':'meteor','🌟':'star','⭐':'star',
      '🕒':'clock','⏱️':'timer','⏱':'timer','⏳':'hourglass','⏩':'fastfwd','🕹️':'joystick','🕹':'joystick',
      '🔄':'swap','⏹️':'stop','⏹':'stop','🚪':'exit','🧬':'stack','📤':'share','💾':'save','🎛️':'sliders','🎛':'sliders',
      '🌗':'contrast','🎨':'palette','🌡️':'temp','🌡':'temp','👁️':'eye','👁':'eye','🧭':'compass','📍':'pin',
      '🕵️':'spy','🕵':'spy','☁️':'cloud','☁':'cloud','🔴':'halpha','🎬':'film','🔊':'sound','📳':'vibrate',
      '📅':'calendar','🗑️':'trash','🗑':'trash','🏆':'trophy','🏅':'medal','👑':'crown','📋':'quest','💡':'bulb',
      '🐞':'bug','🚀':'rocket','🔧':'wrench','🛠️':'wrench','🛠':'wrench','🌐':'globe','✅':'check','🚫':'ban',
      '🛡️':'shield','🛡':'shield','👥':'users','📢':'mega','👻':'ghost','📩':'mail','✏️':'edit','✏':'edit',
      '📏':'ruler','📉':'chart','🦾':'tripod','🔍':'eyepiece','🎁':'gift','🎲':'dice','🧹':'broom','💥':'boom',
      'ℹ️':'info','ℹ':'info','🌫️':'nebula','🌫':'nebula','🖼️':'frame','🖼':'frame','🆕':'spark_new','🏃':'run',
      '➕':'plus','➖':'minus','📖':'book','🌀':'galaxy','⛅':'partly_cloudy','👍':'thumb','🥇':'gold','🥈':'silver','🥉':'bronze'
    };
    const AS_EMOJI_RE = new RegExp(Object.keys(AS_EMOJI_MAP).sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'), 'g');
    function asIco(key, size = 14, color = '') {
      if (key === 'flag_ru') return `<svg class="as-ico" width="${Math.round(size*1.35)}" height="${size}" viewBox="0 0 24 16"><rect width="24" height="5.4" fill="#f8fafc"/><rect y="5.3" width="24" height="5.4" fill="#2563eb"/><rect y="10.6" width="24" height="5.4" fill="#dc2626"/></svg>`;
      if (key === 'flag_ua') return `<svg class="as-ico" width="${Math.round(size*1.35)}" height="${size}" viewBox="0 0 24 16"><rect width="24" height="8" fill="#0ea5e9"/><rect y="8" width="24" height="8" fill="#facc15"/></svg>`;
      if (key === 'flag_en') return `<svg class="as-ico" width="${Math.round(size*1.35)}" height="${size}" viewBox="0 0 24 16"><rect width="24" height="16" fill="#1e3a8a"/><path d="M0 0l24 16M24 0L0 16" stroke="#f8fafc" stroke-width="3"/><path d="M0 0l24 16M24 0L0 16" stroke="#dc2626" stroke-width="1.4"/><path d="M12 0v16M0 8h24" stroke="#f8fafc" stroke-width="4.5"/><path d="M12 0v16M0 8h24" stroke="#dc2626" stroke-width="2.5"/></svg>`;
      const def = AS_SVG[key] || AS_SVG.spark;
      const col = color || def.c || 'currentColor';
      return `<svg class="as-ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${def.p}</svg>`;
    }
    function escHtml(s) {
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    function formatAsIcons(str, size = 14) {
      if (!str) return '';
      return String(str).split(/(<[^>]*>)/g).map((part, idx) => {
        if (idx % 2 === 1) return part;
        let out = part.replace(/\[ico:([a-z0-9_]+)\]/g, (_, k) => asIco(k, size));
        out = out.replace(/🇷🇺/g, () => asIco('flag_ru', size)).replace(/🇺🇦/g, () => asIco('flag_ua', size)).replace(/🇬🇧/g, () => asIco('flag_en', size));
        return out.replace(AS_EMOJI_RE, m => asIco(AS_EMOJI_MAP[m] || 'spark', size));
      }).join('');
    }


    // Вставь сюда свой Block ID с partner.adsgram.ai (например '1234'), чтобы включить реальную рекламу:
    const ADSGRAM_BLOCK_ID = '64685';

    let _adBusy = false;
    const MAX_ADS_PER_DAY = 5;
    const AD_COOLDOWN_SEC = 300;
    function getAdDayKey() {
      const d = new Date();
      return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    }
    function getAdLimitState() {
      const today = getAdDayKey();
      const savedDay = localStorage.getItem('ss_ad_day') || '';
      const count = savedDay === today ? Number(localStorage.getItem('ss_ad_count') || '0') : 0;
      const lastTs = Number(localStorage.getItem('ss_ad_last_ts') || '0');
      const cdLeft = Math.max(0, AD_COOLDOWN_SEC - Math.floor((Date.now() - lastTs) / 1000));
      const remaining = Math.max(0, MAX_ADS_PER_DAY - count);
      return { today, count, remaining, cdLeft, canWatch: remaining > 0 && cdLeft === 0 };
    }
    function recordAdWatched() {
      const st = getAdLimitState();
      localStorage.setItem('ss_ad_day', st.today);
      localStorage.setItem('ss_ad_count', String(st.count + 1));
      localStorage.setItem('ss_ad_last_ts', String(Date.now()));
    }
    function fmtAdCd(sec) {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${m}:${String(s).padStart(2, '0')}`;
    }
    function isRewardAdReady() {
      return Boolean(ADSGRAM_BLOCK_ID && String(ADSGRAM_BLOCK_ID).trim()) || isOwnerAdmin();
    }
    function showRewardedAd(onReward) {
      if (_adBusy) return;
      const st = getAdLimitState();
      if (st.remaining <= 0) {
        showToast(currentLang === 'en' ? '📅 Daily limit: 5/5 ads watched (come back tomorrow)' : '📅 Лимит: 5 реклам в день исчерпано (приходи завтра)');
        return;
      }
      if (st.cdLeft > 0) {
        showToast(currentLang === 'en' ? `⏳ Ad cooldown: ${fmtAdCd(st.cdLeft)}` : `⏳ Перезарядка рекламы: ${fmtAdCd(st.cdLeft)}`);
        return;
      }
      const finishSuccess = () => {
        recordAdWatched();
        onReward();
      };
      if (ADSGRAM_BLOCK_ID && String(ADSGRAM_BLOCK_ID).trim() && window.Adsgram) {
        _adBusy = true;
        try {
          const AdController = window.Adsgram.init({ blockId: String(ADSGRAM_BLOCK_ID).trim() });
          AdController.show().then((result) => {
            _adBusy = false;
            if (result && result.done) finishSuccess();
            else showToast(currentLang === 'en' ? 'ℹ️ Watch the full video to claim reward' : 'ℹ️ Досмотри ролик до конца, чтобы получить награду');
          }).catch(() => {
            _adBusy = false;
            showToast(currentLang === 'en' ? '⏳ Ads unavailable right now, try again later' : '⏳ Реклама сейчас недоступна, попробуй чуть позже');
          });
        } catch {
          _adBusy = false;
          showToast(currentLang === 'en' ? '⏳ Ads unavailable right now' : '⏳ Реклама сейчас недоступна');
        }
        return;
      }
      if (isOwnerAdmin()) {
        _adBusy = true;
        showToast('🎬 Тест-реклама (впиши ADSGRAM_BLOCK_ID с partner.adsgram.ai)...');
        setTimeout(() => {
          _adBusy = false;
          finishSuccess();
        }, 1500);
        return;
      }
      showToast(currentLang === 'en' ? '⏳ Ads coming soon' : '⏳ Реклама скоро будет доступна');
    }
    function isOwnerAdmin() {
      const u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
      if (u && (String(u.id) === '1122698145' || (u.username || '').toLowerCase() === 'agentikss')) return true;
      // Allow local Acode / localhost preview only, never on public https://
      if (!u && (location.protocol === 'file:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) return true;
      return false;
    }

    // Real Telescope Specs (D = aperture mm, F = focal length mm)
    const TRIPODS = [
      { id: 'tripod_light', tier: 1, cost: 0, minAlt: 6, maxAlt: 82, full360: false,
        name: { ru: 'Лёгкий фотоштатив LT-1', ua: 'Легкий фотоштатив LT-1', en: 'Light Tripod LT-1' },
        desc: { ru: 'Для лёгких труб (Tier 1) • Угол Alt 6°–82°', ua: 'Для легких труб (Tier 1) • Кут Alt 6°–82°', en: 'For light scopes (Tier 1) • Alt 6°–82°' } },
      { id: 'tripod_az2', tier: 2, cost: 420, minAlt: 4, maxAlt: 85, full360: false,
        name: { ru: 'Штатив AZ-2 Стандарт', ua: 'Штатив AZ-2 Стандарт', en: 'AZ-2 Standard Tripod' },
        desc: { ru: 'Держит рефракторы до Tier 2 • Угол Alt 4°–85°', ua: 'Тримає рефрактори до Tier 2 • Кут Alt 4°–85°', en: 'Supports up to Tier 2 • Alt 4°–85°' } },
      { id: 'tripod_eq3', tier: 3, cost: 1500, minAlt: 2, maxAlt: 88, full360: false,
        name: { ru: 'Штатив EQ-3 Металл', ua: 'Штатив EQ-3 Метал', en: 'EQ-3 Steel Mount' },
        desc: { ru: 'Стальные ноги с противовесом до Tier 3 • Alt 2°–88°', ua: 'Сталеві ноги з противагою до Tier 3 • Alt 2°–88°', en: 'Steel legs & counterweight up to Tier 3 • Alt 2°–88°' } },
      { id: 'tripod_heq5', tier: 4, cost: 4800, minAlt: 0, maxAlt: 88, full360: false,
        name: { ru: 'Усиленный штатив HEQ-5 Pro', ua: 'Посилений штатив HEQ-5 Pro', en: 'HEQ-5 Pro Heavy Tripod' },
        desc: { ru: 'Тяжёлая монтировка до Tier 4 (Максутов / Добсон 250) • Alt 0°–88°', ua: 'Важка монтировка до Tier 4 • Alt 0°–88°', en: 'Heavy-duty mount up to Tier 4 • Alt 0°–88°' } },
      { id: 'tripod_eq6', tier: 5, cost: 14500, minAlt: -5, maxAlt: 89, full360: false,
        name: { ru: 'Обсерваторная колонна EQ-6R', ua: 'Обсерваторна колона EQ-6R', en: 'EQ-6R Observatory Pier' },
        desc: { ru: 'Мощная колонна для астрографов Tier 5 • Alt -5°–89°', ua: 'Потужна колона для астрографів Tier 5 • Alt -5°–89°', en: 'Observatory pier up to Tier 5 • Alt -5°–89°' } },
      { id: 'tripod_omni360', tier: 6, cost: 36000, minAlt: 0, maxAlt: 360, full360: true,
        name: { ru: 'Экваториальный штатив EQ-360° Pro', ua: 'Екваторіальний штатив EQ-360° Pro', en: 'EQ-360° Pro Equatorial Mount' },
        desc: { ru: 'Для всех телескопов (Tier 6) • Полное вращение 360° по горизонтали И вертикали!', ua: 'Для всіх телескопів (Tier 6) • Повне обертання 360° горизонтально і вертикально!', en: 'All telescopes (Tier 6) • Full 360° horizontal & vertical rotation!' } }
    ];
    const TELESCOPES = [
      { id: 'binoc', aperture: 50, focal: 300, cost: 0, tier: 1,
        name: { ru: 'Труба 50/300', ua: 'Труба 50/300', en: 'Scope 50/300' },
        desc: { ru: 'D=50мм • F=300мм • Базовая оптика для Луны', ua: 'D=50мм • F=300мм • Базова оптика для Місяця', en: 'D=50mm • F=300mm • Starter Moon optics' } },
      { id: 'f30070m', aperture: 70, focal: 300, cost: 260, tier: 1,
        name: { ru: 'F30070M (70/300)', ua: 'F30070M (70/300)', en: 'F30070M (70/300)' },
        desc: { ru: 'D=70мм • F=300мм • Компактный светосильный рефрактор', ua: 'D=70мм • F=300мм • Компактний світлосильний рефрактор', en: 'D=70mm • F=300mm • Compact wide-field refractor' } },
      { id: 'ref70', aperture: 70, focal: 700, cost: 550, tier: 2,
        name: { ru: 'Рефрактор 70/700', ua: 'Рефрактор 70/700', en: 'Refractor 70/700' },
        desc: { ru: 'D=70мм • F=700мм • Чёткие кратеры Луны, Марс и Венера', ua: 'D=70мм • F=700мм • Чіткі кратери Місяця, Марс і Венера', en: 'D=70mm • F=700mm • Crisp Moon craters, Mars & Venus' } },
      { id: 'ref90', aperture: 90, focal: 900, cost: 1100, tier: 2,
        name: { ru: 'Рефрактор 90/900 EQ2', ua: 'Рефрактор 90/900 EQ2', en: 'Refractor 90/900 EQ2' },
        desc: { ru: 'D=90мм • F=900мм • Контрастный ахромат на экваториальной монтировке', ua: 'D=90мм • F=900мм • Контрастний ахромат на екваторіальній монтировці', en: 'D=90mm • F=900mm • High-contrast EQ2 achromat' } },
      { id: 'newt130', aperture: 130, focal: 650, cost: 2200, tier: 3,
        name: { ru: 'Ньютон 130/650', ua: 'Ньютон 130/650', en: 'Newtonian 130/650' },
        desc: { ru: 'D=130мм • F=650мм • Зеркальный телескоп для планет и туманностей', ua: 'D=130мм • F=650мм • Дзеркальний телескоп для планет і туманностей', en: 'D=130mm • F=650mm • Mirror reflector for planets & nebulae' } },
      { id: 'newt150', aperture: 150, focal: 750, cost: 3800, tier: 3,
        name: { ru: 'Ньютон 150/750 EQ3', ua: 'Ньютон 150/750 EQ3', en: 'Newtonian 150/750 EQ3' },
        desc: { ru: 'D=150мм • F=750мм • Кольца Сатурна и спутники Юпитера', ua: 'D=150мм • F=750мм • Кільця Сатурна та супутники Юпітера', en: 'D=150mm • F=750mm • Saturn rings & Jupiter moons' } },
      { id: 'mak127', aperture: 127, focal: 1500, cost: 6200, tier: 4,
        name: { ru: 'Максутов 127/1500', ua: 'Максутов 127/1500', en: 'Maksutov 127/1500' },
        desc: { ru: 'D=127мм • F=1500мм • Планетный телескоп с огромным фокусом', ua: 'D=127мм • F=1500мм • Планетний телескоп з великим фокусом', en: 'D=127mm • F=1500mm • Long-focus planetary killer' } },
      { id: 'dob250', aperture: 250, focal: 1200, cost: 10500, tier: 4,
        name: { ru: 'Добсон 250/1200', ua: 'Добсон 250/1200', en: 'Dobsonian 250/1200' },
        desc: { ru: 'D=250мм • F=1200мм • Туманности, Уран, Нептун и галактики', ua: 'D=250мм • F=1200мм • Туманності, Уран, Нептун і галактики', en: 'D=250mm • F=1200mm • Deep sky, Uranus & Neptune' } },
      { id: 'astro350', aperture: 350, focal: 1600, cost: 19500, tier: 5,
        name: { ru: 'Астрограф 350/1600', ua: 'Астрограф 350/1600', en: 'Astrograph 350/1600' },
        desc: { ru: 'D=350мм • F=1600мм • Максимальная детализация Плутона и туманностей', ua: 'D=350мм • F=1600мм • Максимальна деталізація Плутона і туманностей', en: 'D=350mm • F=1600mm • Extreme deep-sky & Pluto detail' } },
      { id: 'rc500', aperture: 500, focal: 4000, cost: 34000, tier: 5,
        name: { ru: 'Ричи-Кретьен 500/4000', ua: 'Річі-Кретьєн 500/4000', en: 'Ritchey-Chretien 500/4000' },
        desc: { ru: 'D=500мм • F=4000мм • Обсерваторный гигант для сверхдальнего космоса', ua: 'D=500мм • F=4000мм • Обсерваторний гігант для далекого космосу', en: 'D=500mm • F=4000mm • Observatory-grade giant telescope' } },
      { id: 'dob600', aperture: 600, focal: 3000, cost: 48000, tier: 6,
        name: { ru: 'Добсон 600/3000 Ultra', ua: 'Добсон 600/3000 Ultra', en: 'Dobsonian 600/3000 Ultra' },
        desc: { ru: 'D=600мм • F=3000мм • Сверхсветосильный рефлектор для Эриды и глубокого космоса', ua: 'D=600мм • F=3000мм • Надсвітлосильний рефлектор для Еріди', en: 'D=600mm • F=3000mm • Massive light-bucket for Eris & deep sky' } },
      { id: 'rc800', aperture: 800, focal: 6400, cost: 115000, tier: 6,
        name: { ru: 'Ричи-Кретьен 800/6400 Pro', ua: 'Річі-Кретьєн 800/6400 Pro', en: 'Ritchey-Chretien 800/6400 Pro' },
        desc: { ru: 'D=800мм • F=6400мм • Флагманский телескоп профессиональной обсерватории', ua: 'D=800мм • F=6400мм • Флагманський телескоп обсерваторії', en: 'D=800mm • F=6400mm • Flagship observatory-class flagship' } },
      { id: 'admin_hyper', aperture: 4000, focal: 30000, cost: 0, tier: 6, adminOnly: true,
        name: { ru: 'Гипер-телескоп ELT 4000/30000 [Admin]', ua: 'Гіпер-телескоп ELT 4000/30000 [Admin]', en: 'ELT 4000/30000 Hyper-Scope [Admin]' },
        desc: { ru: 'D=4000мм • F=30000мм • Экстремальный зум >50 000x (только для владельца)', ua: 'D=4000мм • F=30000мм • Екстремальний зум >50 000x (тільки для власника)', en: 'D=4000mm • F=30000mm • Extreme >50,000x zoom (Owner only)' } }
    ];
    const EYEPIECES = [
      { id: 'ep500', focal: 500, cost: 0, label: '500mm', fovMult: 17.5, minTier: 6, adminOnly: true },
      { id: 'ep450', focal: 450, cost: 0, label: '450mm', fovMult: 15.8, minTier: 6, adminOnly: true },
      { id: 'ep400', focal: 400, cost: 0, label: '400mm', fovMult: 14.0, minTier: 6, adminOnly: true },
      { id: 'ep300', focal: 300, cost: 0, label: '300mm', fovMult: 10.5, minTier: 6, adminOnly: true },
      { id: 'ep250', focal: 250, cost: 0, label: '250mm', fovMult: 8.8, minTier: 6, adminOnly: true },
      { id: 'ep200', focal: 200, cost: 0, label: '200mm', fovMult: 7.2, minTier: 6, adminOnly: true },
      { id: 'ep150', focal: 150, cost: 2300, label: '150mm', fovMult: 5.5, minTier: 6 },
      { id: 'ep140', focal: 140, cost: 1950, label: '140mm', fovMult: 5.1, minTier: 6 },
      { id: 'ep130', focal: 130, cost: 1650, label: '130mm', fovMult: 4.8, minTier: 6 },
      { id: 'ep120', focal: 120, cost: 1350, label: '120mm', fovMult: 4.4, minTier: 6 },
      { id: 'ep110', focal: 110, cost: 1100, label: '110mm', fovMult: 4.0, minTier: 6 },
      { id: 'ep100', focal: 100, cost: 850, label: '100mm', fovMult: 3.7, minTier: 5 },
      { id: 'ep90', focal: 90, cost: 680, label: '90mm', fovMult: 3.3, minTier: 5 },
      { id: 'ep80', focal: 80, cost: 540, label: '80mm', fovMult: 2.9, minTier: 5 },
      { id: 'ep70', focal: 70, cost: 420, label: '70mm', fovMult: 2.6, minTier: 5 },
      { id: 'ep60', focal: 60, cost: 240, label: '60mm', fovMult: 2.2 },
      { id: 'ep50', focal: 50, cost: 190, label: '50mm', fovMult: 1.8 },
      { id: 'ep40', focal: 40, cost: 150, label: '40mm', fovMult: 1.5 },
      { id: 'ep25', focal: 25, cost: 0, label: '25mm', fovMult: 1.0 },
      { id: 'ep10', focal: 10, cost: 320, label: '10mm', fovMult: 0.45 },
      { id: 'ep6', focal: 6, cost: 700, label: '6mm', fovMult: 0.30 },
      { id: 'ep4', focal: 4, cost: 1300, label: '4mm', fovMult: 0.20 },
      { id: 'ep3', focal: 3, cost: 2400, label: '3mm', fovMult: 0.15 },
      { id: 'ep2', focal: 2, cost: 4800, label: '2mm', fovMult: 0.10 },
      { id: 'ep1', focal: 1, cost: 9500, label: '1mm', fovMult: 0.05 },
      { id: 'ep05', focal: 0.5, cost: 18000, label: '0.5mm', fovMult: 0.025 },
      { id: 'barlow2', isBarlow: true, factor: 2, cost: 900, label: '2x Barlow' },
      { id: 'barlow3', isBarlow: true, factor: 3, cost: 2800, label: '3x Barlow' },
      { id: 'barlow5', isBarlow: true, factor: 5, cost: 7500, label: '5x Barlow' },
      { id: 'barlow7', isBarlow: true, factor: 7, cost: 24000, label: '7x Barlow' },
      { id: 'barlow10', isBarlow: true, factor: 10, cost: 55000, label: '10x Barlow' },
      { id: 'uhc', isFilter: true, cost: 2400, label: 'UHC Filter' },
      { id: 'videocam', isGear: true, icon: 'cmos', cost: 5800, label: 'CMOS AstroCam', labelI18n: { ru: 'Видео-окуляр (CMOS)', ua: 'Відео-окуляр (CMOS)', en: 'CMOS AstroCam' }, desc: { ru: 'Камера вместо окуляра + провод к ноутбуку, +45% ✨ за кадр', ua: 'Камера замість окуляра + кабель до ноутбука, +45% ✨ за кадр', en: 'CMOS camera instead of eyepiece + laptop cable, +45% ✨ per shot' } },
      { id: 'laptop', isGear: true, icon: 'laptop', cost: 3600, label: 'Field Laptop + 12V', labelI18n: { ru: 'Полевой ноутбук + 12V АКБ', ua: 'Польовий ноутбук + 12V АКБ', en: 'Field Laptop + 12V Battery' }, desc: { ru: 'Столик с ноутбуком, провода питания и автотрекинг неба', ua: 'Столик з ноутбуком, живлення і автотрекінг неба', en: 'Field table with laptop, power cables & live sky view' } },
      { id: 'goto_mount', isGear: true, icon: 'target', cost: 7200, label: 'GoTo Motorized Mount', labelI18n: { ru: 'Автонаводка GoTo (моторы)', ua: 'Автонаведення GoTo (мотори)', en: 'GoTo Motorized Mount' }, desc: { ru: 'Моторизованная наводка на любой объект (от Ньютон 130/650)', ua: 'Моторизоване наведення на будь-який об’єкт + пульт і кабелі', en: 'Motorized slewing to any target + hand controller & cables' } },
      { id: 'autofocus', isGear: true, icon: 'bolt', cost: 9800, label: 'EAF Autofocus Motor', labelI18n: { ru: 'Автофокус (EAF-мотор)', ua: 'Автофокус (EAF-мотор)', en: 'EAF Autofocus Motor' }, desc: { ru: 'Автоматически настраивает 100% резкость на трубах от Ньютон 130/650 (на 50–90мм только ручной фокус)', ua: 'Автоматично налаштовує 100% різкість при наведенні та зміні окуляра без зайвих натискань', en: 'Automatically sets 100% sharp focus on target & eyepiece swap' } },
      { id: 'dew_heater', isGear: true, icon: 'dew', cost: 2800, label: 'Dew Heater', labelI18n: { ru: 'Грелка объектива (Dew Heater)', ua: 'Грілка об’єктива (Dew Heater)', en: 'Dew Heater Band' }, desc: { ru: 'Не даёт оптике запотевать от ночной росы на поляне и в горах', ua: 'Захищає оптику від роси вночі на галявині та в горах', en: 'Prevents eyepiece dew & frost fogging on humid nights' } }
    ];

    const ASTRO_FILTERS = [
      { id: 'none', icon: 'filter', cost: 0, tint: 'transparent', contrast: 1.0,
        label: { ru: 'Без фильтра', ua: 'Без фільтра', en: 'No Filter' },
        desc: { ru: 'Чистая оптика без светофильтра', ua: 'Чиста оптика без світлофільтра', en: 'Pure unfiltered optics' } },
      { id: 'moon_nd', icon: 'moon', cost: 650, tint: 'rgba(148, 163, 184, 0.14)', contrast: 1.16,
        label: { ru: 'Лунный ND 25%', ua: 'Місячний ND 25%', en: 'Moon ND 25%' },
        desc: { ru: 'Срезает блик полной Луны и проявляет рельеф кратеров (+25% ✨ за Луну)', ua: 'Зрізає відблиск повного Місяця та проявляє рельєф кратерів (+25% ✨)', en: 'Cuts full-Moon glare & sharpens crater relief (+25% ✨)' } },
      { id: 'uhc', icon: 'nebula', cost: 2400, tint: 'rgba(20, 184, 166, 0.11)', contrast: 1.12,
        label: { ru: 'UHC-E Туманный', ua: 'UHC-E Туманний', en: 'UHC-E Nebula' },
        desc: { ru: 'Глушит городскую засветку неба в окуляре и вытягивает DSO (+35% ✨)', ua: 'Глушить міську засвітку неба в окулярі та витягує DSO (+35% ✨)', en: 'Suppresses skyglow in eyepiece & boosts DSO contrast (+35% ✨)' } },
      { id: 'halpha', icon: 'halpha', cost: 4200, tint: 'rgba(225, 29, 72, 0.15)', contrast: 1.22,
        label: { ru: 'H-Alpha 7nm', ua: 'H-Alpha 7nm', en: 'H-Alpha 7nm' },
        desc: { ru: 'Узкополосный 7nm: глубоко темнит небо, приглушает звёзды и зажигает газ H-α (+50% ✨)', ua: 'Вузькосмуговий 7nm: глибоко темнить небо, приглушує зорі та запалює газ H-α (+50% ✨)', en: 'Narrowband 7nm: darkens sky, dims field stars & boosts H-α gas (+50% ✨)' } },
      { id: 'solar', icon: 'sun', cost: 3200, tint: 'rgba(245, 158, 11, 0.05)', contrast: 1.15,
        label: { ru: 'Солнечный ND5', ua: 'Сонячний ND5', en: 'Solar Baader ND5' },
        desc: { ru: 'Обязателен для Солнца: убирает слепящий пересвет и открывает съёмку (+45% ✨). Ночью темнит кадр', ua: 'Обов’язковий для Сонця: прибирає сліпучий пересвіт і відкриває зйомку (+45% ✨)', en: 'Required for Sun: blocks blinding glare & unlocks solar capture (+45% ✨)' } }
    ];

    const LOCATIONS = [
      { id: 'balcony', cost: 0, bonus: 1.0, skyTint: 0x05070e, fogDensity: 0.016,
        name: { ru: 'Балкон в городе', ua: 'Балкон у місті', en: 'City Balcony' },
        desc: { ru: 'Стартовая точка: городская засветка горизонта (Bortle 7), удобно наблюдать из дома', ua: 'Стартова точка: міська засвітка горизонту (Bortle 7), зручно з дому', en: 'Starter urban rooftop with city light pollution (Bortle 7)' } },
      { id: 'meadow', cost: 500, bonus: 1.12, skyTint: 0x02050e, fogDensity: 0.012,
        name: { ru: 'Ночная поляна', ua: 'Нічна галявина', en: 'Night Meadow' },
        desc: { ru: 'Выезд за город (Bortle 4): меньше засветки, виден Млечный Путь и +12% ✨', ua: 'Виїзд за місто (Bortle 4): менше засвітки, Чумацький Шлях і +12% ✨', en: 'Dark country clearing (Bortle 4), Milky Way visible & +12% ✨' } },
      { id: 'mountain', cost: 3200, bonus: 1.25, skyTint: 0x010308, fogDensity: 0.006,
        name: { ru: 'Горная обсерватория', ua: 'Гірська обсерваторія', en: 'Mountain Observatory' },
        desc: { ru: 'Альпийское плато, чистейший Млечный Путь и +25% ✨', ua: 'Альпійське плато, чистий Чумацький Шлях і +25% ✨', en: 'Alpine Bortle-1 sky with +25% ✨ bonus' } },
      { id: 'atacama', cost: 6800, bonus: 1.40, skyTint: 0x050304, fogDensity: 0.0035, adminOnly: true,
        name: { ru: 'Пустыня Атакама (ALMA)', ua: 'Пустеля Атакама (ALMA)', en: 'Atacama Desert (ALMA)' },
        desc: { ru: 'Плато Чили на высоте 5000 м, радиотелескопы ALMA, сухой воздух и +40% ✨', ua: 'Плато Чилі (5000 м), радіотелескопи ALMA і +40% ✨', en: 'Chilean Andes 5000m plateau, ALMA dishes & +40% ✨' } },
      { id: 'arctic', cost: 9200, bonus: 1.48, skyTint: 0x020814, fogDensity: 0.0045, adminOnly: true,
        name: { ru: 'Арктическая станция', ua: 'Арктична станція', en: 'Arctic Station' },
        desc: { ru: 'Полярное ледяное плато, сияние на горизонте, кристальный воздух и +48% ✨', ua: 'Полярне льодове плато, сяйво на горизонті і +48% ✨', en: 'Polar ice plateau, aurora glow & +48% ✨' } },
      { id: 'orbit', cost: 12000, bonus: 1.60, skyTint: 0x000105, fogDensity: 0.0,
        name: { ru: 'Орбита «Джеймс Уэбб»', ua: 'Орбіта «Джеймс Вебб»', en: 'JWST Orbit' },
        desc: { ru: 'Точка Лагранжа L2 (1.5 млн км от Земли), без атмосферы и +60% ✨', ua: 'Точка Лагранжа L2 (1.5 млн км від Землі), без атмосфери і +60% ✨', en: 'Sun–Earth L2 point (1.5M km away), zero atmosphere & +60% ✨' } }
    ];

    const RARE_EVENTS_TEMPLATES = [
      { id: 'comet', reward: 450, idealFocus: 78, durMs: 75000, azSpeed: 0.08, altSpeed: 0.03, color: 0x38bdf8, radius: 0.045,
        name: { ru: 'Комета C/2026', ua: 'Комета C/2026', en: 'Comet C/2026' },
        fact: { ru: 'Редкая комета с яркой изумрудной комой и газовым хвостом.', ua: 'Рідкісна комета з яскравою комою і газовим хвостом.', en: 'Rare comet with glowing coma and ion tail.' } },
      { id: 'iss', reward: 350, idealFocus: 62, durMs: 50000, azSpeed: 0.35, altSpeed: 0.08, color: 0xfef08a, radius: 0.025,
        name: { ru: 'МКС (Орбитальная станция)', ua: 'МКС (Орбітальна станція)', en: 'ISS (Space Station)' },
        fact: { ru: 'Международная космическая станция на высоте 408 км.', ua: 'Міжнародна космічна станція на висоті 408 км.', en: 'International Space Station at 408 km altitude.' } },
      { id: 'supernova', reward: 600, idealFocus: 88, durMs: 65000, azSpeed: 0.0, altSpeed: 0.0, color: 0xe0f2fe, radius: 0.040,
        name: { ru: 'Сверхновая SN 2026', ua: 'Наднова SN 2026', en: 'Supernova SN 2026' },
        fact: { ru: 'Вспышка далёкой сверхновой звезды с дифракционными лучами.', ua: 'Спалах далекої наднової зірки.', en: 'Brilliant exploding star with diffraction spikes.' } },
      { id: 'meteor_shower', reward: 500, idealFocus: 68, durMs: 42000, azSpeed: 0.48, altSpeed: -0.14, color: 0x67e8f9, radius: 0.040,
        name: { ru: 'Болид Персеид', ua: 'Болід Персеїд', en: 'Perseid Fireball' },
        fact: { ru: 'Яркий метеор-болид из потока Персеид, сгорающий в атмосфере.', ua: 'Яскравий метеор-болід із потоку Персеїд.', en: 'Bright Perseid fireball meteor streaking across the upper atmosphere.' } },
      { id: 'starlink', reward: 420, idealFocus: 64, durMs: 55000, azSpeed: 0.32, altSpeed: 0.06, color: 0xe2e8f0, radius: 0.030,
        name: { ru: 'Поезд Starlink', ua: 'Поїзд Starlink', en: 'Starlink Train' },
        fact: { ru: 'Цепочка из 7 спутников Starlink на низкой орбите в лучах Солнца.', ua: 'Ланцюжок із 7 супутників Starlink на низькій орбіті.', en: 'Train of 7 Starlink satellites gliding in formation across low Earth orbit.' } },
      { id: 'hubble', reward: 550, idealFocus: 72, durMs: 60000, azSpeed: 0.24, altSpeed: 0.05, color: 0x93c5fd, radius: 0.025,
        name: { ru: 'Телескоп «Хаббл» (HST)', ua: 'Телескоп «Габбл» (HST)', en: 'Hubble Telescope (HST)' },
        fact: { ru: 'Легендарный космический телескоп «Хаббл» на орбите 540 км.', ua: 'Легендарний космічний телескоп «Габбл» на орбіті 540 км.', en: 'Hubble Space Telescope orbiting at 540 km altitude.' } },
      { id: 'aurora', reward: 650, idealFocus: 58, durMs: 75000, azSpeed: 0.0, altSpeed: 0.0, color: 0x4ade80, radius: 0.22,
        name: { ru: 'Полярное сияние (Kp 7)', ua: 'Полярне сяйво (Kp 7)', en: 'Aurora Borealis (Kp 7)' },
        fact: { ru: 'Мощная геомагнитная буря Kp 7 — зелёно-фиолетовые ленты кислорода и азота в ионосфере.', ua: 'Потужна геомагнітна буря Kp 7 — зелено-фіолетові стрічки в іоносфері.', en: 'Strong Kp 7 geomagnetic storm painting emerald oxygen and violet nitrogen curtains.' } },
      { id: 'apophis', reward: 580, idealFocus: 74, durMs: 65000, azSpeed: 0.22, altSpeed: -0.05, color: 0xd6d3d1, radius: 0.032,
        name: { ru: 'Астероид (99942) Апофис', ua: 'Астероїд (99942) Апофіс', en: 'Asteroid (99942) Apophis' },
        fact: { ru: '370-метровый околоземный астероид класса Sq, быстро пролетающий на фоне звёзд.', ua: '370-метровий навколоземний астероїд класу Sq.', en: '370m Sq-type near-Earth asteroid tumbling rapidly across the starfield.' } }
    ];

    // Realistic angular sizes at dist=180: at 25mm wide view planets look like bright pinpoint stars!
    // Only zooming with 10mm / 4mm / 2x Barlow reveals discs, rings, and moons.
    const CELESTIAL_OBJECTS = [
      { id: 'moon', ra: 55.0, dec: 22.05, az: 18, alt: 32, reqTier: 1, idealFocus: 42, reward: 80, color: 0xe2e8f0, radius: 0.78,
        name: { ru: 'Луна', ua: 'Місяць', en: 'The Moon' },
        fact: { ru: 'Единственный спутник Земли (384 400 км).', ua: 'Єдиний супутник Землі (384 400 км).', en: 'Earth’s only natural satellite (384,400 km).' } },
      { id: 'venus', ra: 12.0, dec: 3.65, az: -14, alt: 22, reqTier: 1, idealFocus: 49, reward: 115, color: 0xfef3c7, radius: 0.018,
        name: { ru: 'Венера', ua: 'Венера', en: 'Venus' },
        fact: { ru: 'Ярчайшая планета — в телескоп отлично видны её серпы и фазы.', ua: 'Найяскравіша планета — у телескоп добре видно її серпи та фази.', en: 'Brightest planet — shows clear phases like the Moon.' } },
      { id: 'mercury', ra: 24.0, dec: 11.0, az: -24, alt: 14, reqTier: 2, idealFocus: 54, reward: 150, color: 0xcbd5e1, radius: 0.011,
        name: { ru: 'Меркурий', ua: 'Меркурій', en: 'Mercury' },
        fact: { ru: 'Ближайшая к Солнцу планета с кратерами и быстрой сменой фаз.', ua: 'Найближча до Сонця планета з кратерами та швидкою зміною фаз.', en: 'Closest planet to the Sun with craters and rapid phases.' } },
      { id: 'mars', ra: 96.0, dec: 24.53, az: -38, alt: 28, reqTier: 2, idealFocus: 58, reward: 165, color: 0xf87171, radius: 0.017,
        name: { ru: 'Марс', ua: 'Марс', en: 'Mars' },
        fact: { ru: 'Красная планета с полярными шапками и тёмными плато.', ua: 'Червона планета з полярними шапками та темними плато.', en: 'The Red Planet with polar ice caps and dark plains.' } },
      { id: 'jupiter', ra: 76.0, dec: 22.02, az: 48, alt: 44, reqTier: 3, idealFocus: 68, reward: 290, color: 0xfdba74, radius: 0.020, hasMoons: true,
        name: { ru: 'Юпитер', ua: 'Юпітер', en: 'Jupiter' },
        fact: { ru: 'Крупнейшая планета с облачными поясами и 4 спутниками Галилея.', ua: 'Найбільша планета з хмарними поясами та 4 супутниками Галілея.', en: 'Largest planet with cloud belts and 4 Galilean moons.' } },
      { id: 'saturn', ra: 4.0, dec: -0.47, az: -55, alt: 48, reqTier: 3, idealFocus: 74, reward: 380, color: 0xfde047, radius: 0.010, hasRings: true,
        name: { ru: 'Сатурн', ua: 'Сатурн', en: 'Saturn' },
        fact: { ru: 'В 25мм — золотистая звёздочка, в 10мм/4мм видны кольца и щель Кассини.', ua: 'У 25мм — золотиста зірочка, у 10мм/4мм видно кільця та щілину Кассіні.', en: 'Golden star at 25mm; icy rings & Cassini Division at 10mm/4mm.' } },
      { id: 'uranus', ra: 49.0, dec: 18.52, az: 32, alt: 54, reqTier: 4, idealFocus: 79, reward: 520, color: 0x67e8f9, radius: 0.0105,
        name: { ru: 'Уран', ua: 'Уран', en: 'Uranus' },
        fact: { ru: 'Ледяной гигант бирюзового цвета, вращающийся «на боку».', ua: 'Крижаний гігант бірюзового кольору, що обертається «на боці».', en: 'Pale cyan ice giant tilted sideways on its axis.' } },
      { id: 'neptune', ra: 356.0, dec: -3.03, az: -42, alt: 58, reqTier: 4, idealFocus: 83, reward: 620, color: 0x3b82f6, radius: 0.0075,
        name: { ru: 'Нептун', ua: 'Нептун', en: 'Neptune' },
        fact: { ru: 'Самая далёкая крупная планета с глубоким синим цветом и штормами.', ua: 'Найдальша велика планета з глибоким синім кольором і штормами.', en: 'Deep-blue ice giant with supersonic winds.' } },
      { id: 'earth_l2', isL2Only: true, az: 0, alt: 0, reqTier: 1, idealFocus: 72, reward: 400, color: 0x38bdf8, radius: 0.04,
        name: { ru: 'Земля (вид с L2)', ua: 'Земля (вид з L2)', en: 'Earth (from L2)' },
        fact: { ru: 'Родная планета в 1.5 млн км от телескопа «Джеймс Уэбб» в точке Лагранжа L2.', ua: 'Рідна планета за 1.5 млн км від телескопа «Джеймс Вебб» у точці L2.', en: 'Home planet seen from JWST 1.5 million km away at Lagrange point L2.' } },
      { id: 'iss', isISS: true, ra: 45.0, dec: 28.0, az: 20, alt: 42, reqTier: 2, idealFocus: 62, reward: 350, color: 0xfef08a, radius: 0.015,
        name: { ru: 'МКС (ISS)', ua: 'МКС (ISS)', en: 'ISS Space Station' },
        fact: { ru: 'Международная космическая станция на высоте ~420 км — на большом увеличении видны солнечные батареи.', ua: 'Міжнародна космічна станція на висоті ~420 км.', en: 'International Space Station orbiting at ~420 km with visible solar arrays.' } },
      { id: 'comet', isComet: true, ra: 68.5, dec: 31.2, az: -28, alt: 46, reqTier: 2, idealFocus: 66, reward: 420, color: 0x5eead4, radius: 0.024,
        name: { ru: 'Комета C/2026 A1', ua: 'Комета C/2026 A1', en: 'Comet C/2026 A1' },
        fact: { ru: 'Яркая комета с зелёной комой, пылевым и голубым ионным хвостом, направленным от Солнца.', ua: 'Яскрава комета з подвійним хвостом, спрямованим від Сонця.', en: 'Bright comet with green coma, dust tail and blue ion tail pointing away from the Sun.' } },
      { id: 'pluto', ra: 344.0, dec: 1.69, az: 64, alt: 50, reqTier: 5, idealFocus: 89, reward: 1100, color: 0xd6d3d1, radius: 0.0115,
        name: { ru: 'Плутон', ua: 'Плутон', en: 'Pluto' },
        fact: { ru: 'Карликовая планета пояса Койпера со светлым ледяным «сердцем» Томбо.', ua: 'Карликова планета поясу Койпера зі світлим крижаним «серцем» Томбо.', en: 'Kuiper belt dwarf planet with the bright Tombaugh Regio heart.' } },
      { id: 'orion', ra: 83.82, dec: -5.39, az: 6, alt: 62, reqTier: 4, idealFocus: 85, reward: 650, color: 0xc084fc, radius: 0.55, isNebula: true,
        name: { ru: 'Туманность Ориона (M42)', ua: 'Туманність Оріона (M42)', en: 'Orion Nebula (M42)' },
        fact: { ru: 'Дымчатое облако в 1 344 св. годах от Земли.', ua: 'Димчаста хмара за 1 344 св. роки від Землі.', en: 'Glowing gas cloud 1,344 light-years away.' } },
      { id: 'andromeda', ra: 10.68, dec: 41.27, az: -78, alt: 64, reqTier: 4, idealFocus: 90, reward: 900, color: 0x93c5fd, radius: 0.65, isGalaxy: true,
        name: { ru: 'Галактика Андромеды (M31)', ua: 'Галактика Андромеди (M31)', en: 'Andromeda Galaxy (M31)' },
        fact: { ru: 'Спиральная галактика в 2.5 млн световых лет.', ua: 'Спіральна галактика за 2.5 млн світлових років.', en: 'Spiral galaxy 2.5 million light-years away.' } },
      { id: 'whirlpool', ra: 202.47, dec: 47.20, az: 112, alt: 66, reqTier: 4, idealFocus: 88, reward: 950, color: 0xf472b6, radius: 0.42, isGalaxy: true,
        name: { ru: 'Галактика Водоворот (M51)', ua: 'Галактика Вир (M51)', en: 'Whirlpool Galaxy (M51)' },
        fact: { ru: 'Спиральная галактика с двумя чёткими рукавами и спутником NGC 5195 на расстоянии 23 млн св. лет.', ua: 'Спіральна галактика з двома рукавами та супутником NGC 5195 за 23 млн св. років.', en: 'Grand-design spiral galaxy interacting with companion NGC 5195, 23M light-years away.' } },
      { id: 'sombrero', ra: 189.99, dec: -11.62, az: 124, alt: 32, reqTier: 4, idealFocus: 91, reward: 1050, color: 0xfde68a, radius: 0.40, isGalaxy: true,
        name: { ru: 'Галактика Сомбреро (M104)', ua: 'Галактика Сомбреро (M104)', en: 'Sombrero Galaxy (M104)' },
        fact: { ru: 'Галактика в Деве с гигантским светящимся балджем и чётким тёмным пылевым кольцом.', ua: 'Галактика в Діві з яскравим балджем та чітким темним пиловим кільцем.', en: 'Edge-on galaxy in Virgo with a massive luminous bulge and dark equatorial dust lane.' } },
      { id: 'ring_neb', ra: 283.40, dec: 33.03, az: 74, alt: 58, reqTier: 3, idealFocus: 82, reward: 580, color: 0x38bdf8, radius: 0.26, isNebula: true,
        name: { ru: 'Туманность Кольцо (M57)', ua: 'Туманність Кільце (M57)', en: 'Ring Nebula (M57)' },
        fact: { ru: 'Планетарная туманность в Лире с бирюзовым центром O-III, алым краем и белым карликом внутри.', ua: 'Планетарна туманність у Лірі з бірюзовим центром, багряним краєм і білим карликом.', en: 'Planetary nebula in Lyra with cyan O-III interior, crimson H-alpha rim, and central white dwarf.' } },
      { id: 'crab', ra: 83.63, dec: 22.01, az: -12, alt: 56, reqTier: 4, idealFocus: 87, reward: 780, color: 0xfb7185, radius: 0.34, isNebula: true,
        name: { ru: 'Крабовидная туманность (M1)', ua: 'Крабоподібна туманність (M1)', en: 'Crab Nebula (M1)' },
        fact: { ru: 'Остаток сверхновой 1054 года с сетью красных волокон и голубым пульсаром в центре.', ua: 'Залишок наднової 1054 року з мережею волокон і блакитним пульсаром у центрі.', en: 'Remnant of the 1054 AD supernova with tangled filaments and a central pulsar wind.' } },
      { id: 'trappist1', ra: 346.62, dec: -5.04, az: -64, alt: 36, reqTier: 3, idealFocus: 76, reward: 750, color: 0xf87171, radius: 0.015, isStarTarget: true, isExoplanetHost: true, starTemp: 'red',
        name: { ru: 'TRAPPIST-1 (Экзопланеты)', ua: 'TRAPPIST-1 (Екзопланети)', en: 'TRAPPIST-1 (Exoplanets)' },
        fact: { ru: 'Красный карлик в Водолее с 7 землеподобными экзопланетами. Ловите транзит на графике яркости в ноутбуке!', ua: 'Червоний карлик у Водолії з 7 землеподібними екзопланетами. Ловіть транзит на ноутбуці!', en: 'Ultracool red dwarf in Aquarius with 7 Earth-sized exoplanets. Watch the transit dip in Laptop mode!' } },
      { id: 'horsehead', ra: 85.25, dec: -2.46, az: 4, alt: 40, reqTier: 5, idealFocus: 93, reward: 1180, color: 0xf43f5e, radius: 0.44, isNebula: true,
        name: { ru: 'Конская Голова (IC 434)', ua: 'Кінська Голова (IC 434)', en: 'Horsehead Nebula (IC 434)' },
        fact: { ru: 'Знаменитое тёмное пылевое облако Барнард 33 на фоне алого водородного занавеса в Орионе.', ua: 'Знаменита темна пилова хмара Барнард 33 на тлі багряної водородної завіси.', en: 'Iconic dark Barnard 33 dust silhouette rising before the crimson H-alpha curtain in Orion.' } },
      { id: 'ceres', ra: 34.0, dec: 6.63, az: -118, alt: 46, reqTier: 3, idealFocus: 72, reward: 480, color: 0x9ca3af, radius: 0.0085,
        name: { ru: 'Церера', ua: 'Церера', en: 'Ceres' },
        fact: { ru: 'Крупнейшая карликовая планета пояса астероидов с яркими соляными пятнами Оккатора.', ua: 'Найбільша карликова планета поясу астероїдів із яскравими плямами Оккатора.', en: 'Largest dwarf planet in the asteroid belt with bright Occator salt spots.' } },
      { id: 'haumea', ra: 112.0, dec: 37.9, az: 134, alt: 56, reqTier: 5, idealFocus: 91, reward: 1250, color: 0xf1f5f9, radius: 0.009, hasMoons: true,
        name: { ru: 'Хаумеа', ua: 'Хаумеа', en: 'Haumea' },
        fact: { ru: 'Быстро вращающаяся вытянутая карликовая планета-эллипсоид с ледяным кольцом.', ua: 'Швидко обертова витягнута карликова планета з крижаним кільцем.', en: 'Fast-spinning ellipsoid dwarf planet with a faint icy ring.' } },
      { id: 'makemake', ra: 126.0, dec: 38.33, az: -144, alt: 52, reqTier: 5, idealFocus: 92, reward: 1300, color: 0xd97706, radius: 0.0085,
        name: { ru: 'Макемаке', ua: 'Макемаке', en: 'Makemake' },
        fact: { ru: 'Красновато-коричневая карликовая планета пояса Койпера, покрытая метановым льдом.', ua: 'Червонувато-коричнева карликова планета поясу Койпера.', en: 'Reddish-brown Kuiper belt dwarf planet coated in methane ice.' } },
      { id: 'eris', ra: 26.0, dec: -3.5, az: 166, alt: 61, reqTier: 6, idealFocus: 94, reward: 1650, color: 0xe2e8f0, radius: 0.009, hasMoons: true,
        name: { ru: 'Эрида', ua: 'Еріда', en: 'Eris' },
        fact: { ru: 'Самая массивная карликовая планета за орбитой Плутона со спутником Дисномией.', ua: 'Наймасивніша карликова планета за орбітою Плутона із супутником Дисномією.', en: 'Most massive dwarf planet beyond Pluto with its moon Dysnomia.' } },
      { id: 'pleiades', ra: 56.75, dec: 24.12, az: 140, alt: 64, reqTier: 1, idealFocus: 46, reward: 145, color: 0x93c5fd, radius: 0.72, isCluster: true, clusterType: 'pleiades',
        name: { ru: 'Плеяды (M45)', ua: 'Плеяди (M45)', en: 'Pleiades (M45)' },
        fact: { ru: 'Рассеянное звёздное скопление «Семь Сестёр» в Тельце с голубой туманностью.', ua: 'Розсіяне зоряне скупчення «Сім Сестер» у Тельці.', en: 'The Seven Sisters open star cluster in Taurus with blue reflection glow.' } },
      { id: 'doublecluster', ra: 35.0, dec: 57.14, az: -28, alt: 74, reqTier: 2, idealFocus: 59, reward: 240, color: 0xbfdbfe, radius: 0.65, isCluster: true, clusterType: 'double',
        name: { ru: 'Двойное скопление (NGC 869)', ua: 'Подвійне скупчення (NGC 869)', en: 'Double Cluster (NGC 869/884)' },
        fact: { ru: 'Пара богатых рассеянных скоплений в Персее — тысячи молодых горячих звёзд.', ua: 'Пара багатих розсіяних скупчень у Персеї.', en: 'Twin rich open clusters in Perseus packed with hot young stars.' } },
      { id: 'm37', ra: 88.08, dec: 32.55, az: 98, alt: 52, reqTier: 3, idealFocus: 70, reward: 320, color: 0xfef08a, radius: 0.52, isCluster: true, clusterType: 'open',
        name: { ru: 'Скопление Возничего (M37)', ua: 'Скупчення Візничого (M37)', en: 'Auriga Cluster (M37)' },
        fact: { ru: 'Самое яркое и плотное рассеянное скопление созвездия Возничий (~500 звёзд).', ua: 'Найяскравіше розсіяне скупчення сузір’я Візничий.', en: 'Richest open star cluster in Auriga with ~500 stars.' } },
      { id: 'm15', ra: 322.49, dec: 12.17, az: -102, alt: 16, reqTier: 4, idealFocus: 86, reward: 540, color: 0xfde68a, radius: 0.48, isCluster: true, clusterType: 'globular',
        name: { ru: 'Шаровое скопление (M15)', ua: 'Кулясте скупчення (M15)', en: 'Pegasus Globular (M15)' },
        fact: { ru: 'Древний плотный шар из 100 000 звёзд на краю созвездия Пегас.', ua: 'Давня куля зі 100 000 зірок у сузір’ї Пегаса.', en: 'Ancient dense ball of 100,000+ stars in Pegasus.' } },
      { id: 'star_betelgeuse', ra: 88.79, dec: 7.41, az: 0, alt: 46, reqTier: 1, idealFocus: 50, reward: 120, color: 0xfb923c, radius: 0.022, isStarTarget: true, starTemp: 'red',
        name: { ru: 'Бетельгейзе (α Ori)', ua: 'Бетельгейзе (α Ori)', en: 'Betelgeuse (α Ori)' },
        fact: { ru: 'Красный сверхгигант в Орионе — больше Солнца примерно в 760 раз.', ua: 'Червоний надгігант в Оріоні (~760× Сонця).', en: 'Red supergiant in Orion, ~760× wider than the Sun.' } },
      { id: 'star_rigel', ra: 78.63, dec: -8.20, az: 10, alt: 32, reqTier: 1, idealFocus: 50, reward: 115, color: 0x93c5fd, radius: 0.017, isStarTarget: true, starTemp: 'blue',
        name: { ru: 'Ригель (β Ori)', ua: 'Рігель (β Ori)', en: 'Rigel (β Ori)' },
        fact: { ru: 'Ярчайший голубой сверхгигант Ориона — светимость выше Солнца в ~120 000 раз.', ua: 'Найяскравіший блакитний надгігант Оріона.', en: 'Luminous blue supergiant in Orion (~120,000× solar luminosity).' } },
      { id: 'star_alnitak', ra: 85.19, dec: -1.94, az: 4, alt: 38, reqTier: 1, idealFocus: 50, reward: 110, color: 0xbae6fd, radius: 0.015, isStarTarget: true, starTemp: 'blue',
        name: { ru: 'Альнитак (Пояс Ориона)', ua: 'Альнітак (Пояс Оріона)', en: 'Alnitak (Orion’s Belt)' },
        fact: { ru: 'Левая звезда Пояса Ориона — тройная система с голубым сверхгигантом (~20× Солнца).', ua: 'Ліва зірка Поясу Оріона (~20× Сонця).', en: 'Eastern star of Orion’s Belt, a triple blue supergiant (~20× Sun).' } },
      { id: 'star_alnilam', ra: 84.05, dec: -1.20, az: 5, alt: 39, reqTier: 1, idealFocus: 50, reward: 110, color: 0xbfdbfe, radius: 0.016, isStarTarget: true, starTemp: 'blue',
        name: { ru: 'Альнилам (Пояс Ориона)', ua: 'Альнілам (Пояс Оріона)', en: 'Alnilam (Orion’s Belt)' },
        fact: { ru: 'Центральная звезда Пояса Ориона — мощный голубой сверхгигант (~32× Солнца).', ua: 'Центральна зірка Поясу Оріона (~32× Сонця).', en: 'Center star of Orion’s Belt, massive blue supergiant (~32× Sun).' } },
      { id: 'star_mintaka', ra: 83.00, dec: -0.30, az: 6, alt: 40, reqTier: 1, idealFocus: 50, reward: 110, color: 0xdbeafe, radius: 0.015, isStarTarget: true, starTemp: 'blue',
        name: { ru: 'Минтака (Пояс Ориона)', ua: 'Мінтака (Пояс Оріона)', en: 'Mintaka (Orion’s Belt)' },
        fact: { ru: 'Правая звезда Пояса Ориона — кратная система голубых гигантов (~16× Солнца).', ua: 'Права зірка Поясу Оріона (~16× Сонця).', en: 'Western star of Orion’s Belt, multiple blue giant (~16× Sun).' } },
      { id: 'star_sirius', ra: 101.29, dec: -16.72, az: -12, alt: 24, reqTier: 1, idealFocus: 50, reward: 105, color: 0xe0f2fe, radius: 0.015, isStarTarget: true, starTemp: 'white', hasCompanion: true,
        name: { ru: 'Сириус (α Большого Пса)', ua: 'Сіріус (α Великого Пса)', en: 'Sirius (α Canis Majoris)' },
        fact: { ru: 'Ярчайшая звезда ночного неба со спутником — белым карликом Сириус B.', ua: 'Найяскравіша зірка нічного неба із супутником Сіріус B.', en: 'Brightest star in Earth’s night sky with white dwarf companion Sirius B.' } },
      { id: 'star_regulus', ra: 152.09, dec: 11.97, az: -55, alt: 44, reqTier: 1, idealFocus: 50, reward: 120, color: 0x93c5fd, radius: 0.015, isStarTarget: true, starTemp: 'blue', isOblate: true,
        name: { ru: 'Регул (α Льва)', ua: 'Регул (α Лева)', en: 'Regulus (α Leonis)' },
        fact: { ru: 'Сердце Льва — быстро вращающаяся сплюснутая бело-голубая звезда (оборот за 15.9 ч).', ua: 'Серце Лева — швидко обертова сплюснута біло-блакитна зірка.', en: 'Heart of Leo — fast-spinning oblate blue-white star.' } },
      { id: 'star_aldebaran', ra: 68.98, dec: 16.51, az: 22, alt: 54, reqTier: 1, idealFocus: 50, reward: 115, color: 0xfdba74, radius: 0.017, isStarTarget: true, starTemp: 'orange',
        name: { ru: 'Альдебаран (α Тельца)', ua: 'Альдебаран (α Тельця)', en: 'Aldebaran (α Tauri)' },
        fact: { ru: 'Оранжевый гигант «Глаз Тельца» — крупнее Солнца примерно в 44 раза.', ua: 'Помаранчевий гігант «Око Тельця» (~44× Сонця).', en: 'Orange giant Eye of Taurus, ~44× wider than the Sun.' } },
      { id: 'star_antares', ra: 247.35, dec: -26.43, az: 120, alt: 14, reqTier: 2, idealFocus: 54, reward: 150, color: 0xf87171, radius: 0.021, isStarTarget: true, starTemp: 'red',
        name: { ru: 'Антарес (α Скорпиона)', ua: 'Антарес (α Скорпіона)', en: 'Antares (α Scorpii)' },
        fact: { ru: 'Красный сверхгигант «Соперник Марса» — больше Солнца примерно в 680 раз.', ua: 'Червоний надгігант (~680× Сонця).', en: 'Red supergiant Rival of Mars, ~680× wider than the Sun.' } },
      { id: 'star_vega', ra: 279.23, dec: 38.78, az: 82, alt: 58, reqTier: 1, idealFocus: 50, reward: 105, color: 0xdbeafe, radius: 0.014, isStarTarget: true, starTemp: 'white',
        name: { ru: 'Вега (α Лиры)', ua: 'Вега (α Ліри)', en: 'Vega (α Lyrae)' },
        fact: { ru: 'Яркая бело-голубая звезда — эталон астрономической шкалы звёздных величин.', ua: 'Яскрава біло-блакитна зірка — еталон шкали блиску.', en: 'Brilliant blue-white star and standard zero-point for magnitude.' } },
      { id: 'star_polaris', ra: 37.95, dec: 89.26, az: 0, alt: 49, reqTier: 1, idealFocus: 50, reward: 115, color: 0xfef3c7, radius: 0.015, isStarTarget: true, starTemp: 'yellow',
        name: { ru: 'Полярная звезда (α UMi)', ua: 'Полярна зірка (α UMi)', en: 'Polaris (North Star)' },
        fact: { ru: 'Жёлтый сверхгигант-цефеида у Северного полюса мира (~46× Солнца).', ua: 'Жовтий надгігант біля Північного полюса світу.', en: 'Yellow supergiant Cepheid near the North Celestial Pole.' } },
      { id: 'star_vycma', ra: 110.74, dec: -25.77, az: -18, alt: 16, reqTier: 2, idealFocus: 62, reward: 220, color: 0xf97316, radius: 0.025, isStarTarget: true, starTemp: 'red',
        name: { ru: 'VY Большого Пса', ua: 'VY Великого Пса', en: 'VY Canis Majoris' },
        fact: { ru: 'Один из крупнейших известных красных гипергигантов — больше Солнца примерно в 1 420 раз!', ua: 'Один із найбільших червоних гіпергігантів (~1 420× Сонця).', en: 'Extreme red hypergiant ~1,420× wider than the Sun!' } },
      { id: 'star_uyscuti', ra: 276.91, dec: -12.46, az: 94, alt: 22, reqTier: 3, idealFocus: 68, reward: 280, color: 0xef4444, radius: 0.026, isStarTarget: true, starTemp: 'red',
        name: { ru: 'UY Щита', ua: 'UY Щита', en: 'UY Scuti' },
        fact: { ru: 'Колоссальный красный сверхгигант в созвездии Щит — радиус около 1 700 солнечных!', ua: 'Колосальний червоний надгігант (~1 700× Сонця).', en: 'Colossal red supergiant in Scutum (~1,700× solar radii)!' } },
      { id: 'blackhole', ra: 299.59, dec: 35.2, az: 78, alt: 67, reqTier: 5, idealFocus: 95, reward: 1800, color: 0xf97316, radius: 0.0045, isBlackHole: true,
        name: { ru: 'Чёрная дыра (Стрелец A*)', ua: 'Чорна діра (Стрілець A*)', en: 'Black Hole (Sagittarius A*)' },
        fact: { ru: 'Сверхмассивный центр Млечного Пути.', ua: 'Надмасивний центр Чумацького Шляху.', en: 'Supermassive core of the Milky Way.' } }
    ];
    // State
    let points = parseInt(localStorage.getItem('ss_points'), 10);
    if (isNaN(points)) points = 150;
    let ownedScopes = safeJsonParse(localStorage.getItem('ss_scopes'), ["binoc"]);
    let ownedTripods = safeJsonParse(localStorage.getItem('ss_tripods'), ["tripod_light"]);
    let equippedTripod = localStorage.getItem('ss_eq_tripod') || 'tripod_light';
    // Migrate existing players who already own higher-tier scopes
    (function migrateTripods() {
      const maxOwnedScTier = ownedScopes.reduce((mx, sid) => Math.max(mx, (TELESCOPES.find(t => t.id === sid) || {}).tier || 1), 1);
      TRIPODS.forEach(tr => { if (tr.tier <= maxOwnedScTier && !ownedTripods.includes(tr.id)) ownedTripods.push(tr.id); });
      if (!ownedTripods.includes(equippedTripod)) {
        const best = TRIPODS.filter(tr => ownedTripods.includes(tr.id)).sort((a, b) => b.tier - a.tier)[0];
        equippedTripod = best ? best.id : 'tripod_light';
      }
    })();
    let ownedLocations = safeJsonParse(localStorage.getItem('ss_locs'), ["balcony"]);
    if (!ownedLocations.includes("balcony")) ownedLocations.unshift("balcony");
    let equippedLocation = localStorage.getItem('ss_eq_loc') || 'balcony';
    function getLocation() {
      const loc = LOCATIONS.find(l => l.id === equippedLocation);
      if (loc && (!loc.adminOnly || (typeof isOwnerAdmin === 'function' && isOwnerAdmin()))) return loc;
      return LOCATIONS[0];
    }
    let equippedScope = localStorage.getItem('ss_eq_scope') || 'binoc';
    let ownedOptics = safeJsonParse(localStorage.getItem('ss_optics'), ["ep25"]);
    let equippedEp = localStorage.getItem('ss_eq_ep') || 'ep25';
    let equippedBarlow = localStorage.getItem('ss_eq_barlow') || (localStorage.getItem('ss_barlow') === '1' ? 'barlow2' : 'none');
    function getBarlowFactor() {
      if (!equippedBarlow || equippedBarlow === 'none') return 1;
      const b = EYEPIECES.find(e => e.id === equippedBarlow && e.isBarlow);
      return (b && ownedOptics.includes(b.id)) ? b.factor : 1;
    }
    let uhcActive = localStorage.getItem('ss_uhc') === '1';
    let equippedFilter = localStorage.getItem('ss_eq_filter') || (uhcActive ? 'uhc' : 'none');
    function isFilterOwned(fid) {
      if (fid === 'none') return true;
      return ownedOptics.includes(fid) || ownedOptics.includes('filter_' + fid);
    }
    function getFilter() {
      const f = ASTRO_FILTERS.find(x => x.id === equippedFilter);
      return (f && isFilterOwned(f.id)) ? f : ASTRO_FILTERS[0];
    }
    uhcActive = (equippedFilter === 'uhc' || equippedFilter === 'halpha');
    let timeWarpSpeed = 1;
    let timeWarpOffsetMs = 0;
    let _lastWarpTickMs = Date.now();
    let blindSearchMode = localStorage.getItem('ss_blind_mode') === '1';
    let dewLevel = 0;
    let dewHeaterOn = localStorage.getItem('ss_dew_on') !== '0';
let eafEnabled = localStorage.getItem('ss_eaf_on') !== '0';
let gyroEnabled = false;
let planetParadeMode = false;
function getTrappistTransitState(nowMs) {
  const t = ((nowMs || Date.now()) * 0.001) % 18.0;
  // Planet b transit between 3.0s..7.0s, Planet e transit between 11.0s..14.8s
  let dip = 0, pName = '';
  if (t >= 3.0 && t <= 7.0) {
    const u = (t - 3.0) / 4.0;
    dip = 1.45 * Math.sin(u * Math.PI);
    pName = 'TRAPPIST-1b';
  } else if (t >= 11.0 && t <= 14.8) {
    const u = (t - 11.0) / 3.8;
    dip = 0.95 * Math.sin(u * Math.PI);
    pName = 'TRAPPIST-1e';
  }
  return { dipPct: dip, flux: 100.0 - dip, inTransit: dip > 0.25, planetName: pName, phaseT: t };
}
function isScopeRigPro() { return (typeof getScope === 'function') ? (getScope().tier >= 3) : true; }
function isEafActive() { return ownedOptics.includes('autofocus') && eafEnabled && isScopeRigPro(); }
function isGotoActive() { return ownedOptics.includes('goto_mount') && isScopeRigPro(); }
    let scaleCompareMode = 0; // 0: off, 1: Earth, 2: Moon
    let phdGuidingOn = localStorage.getItem('ss_phd_guide') !== '0';
    const PLANET_DIAM_KM = {
      mercury: 4879, venus: 12104, earth_l2: 12742, moon: 3474, mars: 6779,
      jupiter: 139820, saturn: 116460, uranus: 50724, neptune: 49244, pluto: 2376,
      ceres: 939, haumea: 1560, makemake: 1430, eris: 2326, sun: 1392700
    };
    const ACHIEVEMENTS = [
      { id: 'ach_first', icon: 'camera', reward: 100, title: { ru: 'Первый свет', ua: 'Перше світло', en: 'First Light' }, desc: { ru: 'Сделать первый снимок в телескоп', ua: 'Зробити перший знімок у телескоп', en: 'Capture your first telescope shot' } },
      { id: 'ach_moon', icon: 'fullmoon', reward: 120, title: { ru: 'Селенолог', ua: 'Селенолог', en: 'Lunar Explorer' }, desc: { ru: 'Снять Луну с резкостью 85%+', ua: 'Зняти Місяць із різкістю 85%+', en: 'Capture the Moon at 85%+ focus' } },
      { id: 'ach_saturn', icon: 'saturn', reward: 180, title: { ru: 'Властелин колец', ua: 'Володар кілець', en: 'Lord of the Rings' }, desc: { ru: 'Снять Сатурн на 60×+ зуме', ua: 'Зняти Сатурн на 60×+ зумі', en: 'Capture Saturn at 60x+ zoom' } },
      { id: 'ach_jupiter', icon: 'newmoon', reward: 200, title: { ru: 'Охотник за тенями', ua: 'Мисливець за тінями', en: 'Transit Hunter' }, desc: { ru: 'Снять Юпитер в высоком качестве', ua: 'Зняти Юпітер у високій якості', en: 'Capture Jupiter in sharp focus' } },
      { id: 'ach_iss', icon: 'iss', reward: 300, title: { ru: 'Поймал МКС!', ua: 'Спіймав МКС!', en: 'ISS Catcher' }, desc: { ru: 'Снять Международную космическую станцию', ua: 'Зняти Міжнародну космічну станцію', en: 'Capture the International Space Station' } },
      { id: 'ach_comet', icon: 'comet', reward: 280, title: { ru: 'Гостья из глубины', ua: 'Гостя з глибин', en: 'Comet Chaser' }, desc: { ru: 'Снять комету C/2026 A1', ua: 'Зняти комету C/2026 A1', en: 'Capture Comet C/2026 A1' } },
      { id: 'ach_eclipse', icon: 'bloodmoon', reward: 250, title: { ru: 'Затмение', ua: 'Затемнення', en: 'Eclipse Witness' }, desc: { ru: 'Снять объект во время затмения', ua: 'Зняти об’єкт під час затемнення', en: 'Capture an eclipse event' } },
      { id: 'ach_l2', icon: 'night', reward: 350, title: { ru: 'Точка Лагранжа L2', ua: 'Точка Лагранжа L2', en: 'L2 Deep Space' }, desc: { ru: 'Выйти на орбиту «Джеймс Уэбб»', ua: 'Вийти на орбіту «Джеймс Вебб»', en: 'Travel to JWST L2 Orbit' } },
      { id: 'ach_blind', icon: 'spy', reward: 300, title: { ru: 'Слепой астроном', ua: 'Сліпий астроном', en: 'Blind Navigator' }, desc: { ru: 'Распознать объект в «Слепом поиске»', ua: 'Розпізнати об’єкт у «Сліпому пошуку»', en: 'Plate-solve a target in Blind Search' } },
      { id: 'ach_timelapse', icon: 'fastfwd', reward: 150, title: { ru: 'Повелитель времени', ua: 'Володар часу', en: 'Time Lord' }, desc: { ru: 'Использовать Таймлапс неба 100×+', ua: 'Використати Таймлапс неба 100×+', en: 'Use 100x+ Sky Timelapse' } },
      { id: 'ach_filter', icon: 'palette', reward: 160, title: { ru: 'Мастер фильтров', ua: 'Майстер фільтрів', en: 'Filter Pro' }, desc: { ru: 'Сделать снимок с астрофильтром', ua: 'Зробити знімок з астрофільтром', en: 'Capture a shot using an astro filter' } },
      { id: 'ach_stack', icon: 'stack', reward: 250, title: { ru: 'Глубокий стек', ua: 'Глибокий стек', en: 'Deep Stacker' }, desc: { ru: 'Сделать стекинг кадров на ноутбуке', ua: 'Зробити стекінг кадрів на ноутбуці', en: 'Stack frames in Laptop mode' } },
      { id: 'ach_meteor', icon: 'meteor', reward: 400, title: { ru: 'Звездопад в кадре', ua: 'Зорепад у кадрі', en: 'Meteor Streak' }, desc: { ru: 'Поймать метеор на длинной выдержке Bulb', ua: 'Спіймати метеор на довгій витримці Bulb', en: 'Catch a meteor on Bulb exposure' } },
      { id: 'ach_tier5', icon: 'scope', reward: 400, title: { ru: 'Обсерватория', ua: 'Обсерваторія', en: 'Observatory Class' }, desc: { ru: 'Открыть телескоп Tier 5+', ua: 'Відкрити телескоп Tier 5+', en: 'Unlock a Tier 5+ telescope' } },
      { id: 'ach_atlas15', icon: 'crown', reward: 500, title: { ru: 'Хранитель Атласа', ua: 'Охоронець Атласу', en: 'Atlas Master' }, desc: { ru: 'Открыть 15 объектов в Атласе', ua: 'Відкрити 15 об’єктів в Атласі', en: 'Discover 15 objects in Atlas' } },
      { id: 'ach_exoplanet', icon: 'planet', reward: 450, title: { ru: 'Охотник за экзопланетами', ua: 'Мисливець за екзопланетами', en: 'Exoplanet Hunter' }, desc: { ru: 'Зафиксировать транзит экзопланеты TRAPPIST-1', ua: 'Зафіксувати транзит екзопланети TRAPPIST-1', en: 'Capture an exoplanet transit at TRAPPIST-1' } },
      { id: 'ach_aurora', icon: 'aurora', reward: 350, title: { ru: 'Ловец сияний', ua: 'Ловець сяйв', en: 'Aurora Chaser' }, desc: { ru: 'Снять полярное сияние во время бури Kp 7', ua: 'Зняти полярне сяйво під час бурі Kp 7', en: 'Capture Aurora Borealis during a Kp 7 storm' } },
      { id: 'ach_apophis', icon: 'meteor', reward: 320, title: { ru: 'Защита планеты', ua: 'Захист планети', en: 'Planetary Defense' }, desc: { ru: 'Снять астероид (99942) Апофис на сближении', ua: 'Зняти астероїд (99942) Апофіс', en: 'Capture Asteroid (99942) Apophis flyby' } },
      { id: 'ach_spectrum', icon: 'sparkle', reward: 220, title: { ru: 'Астроспектроскопист', ua: 'Астроспектроскопіст', en: 'Spectroscopist' }, desc: { ru: 'Проанализировать спектр 3 космических объектов', ua: 'Проаналізувати спектр 3 космічних об’єктів', en: 'Analyze spectra of 3 celestial objects' } }
    ];
    let unlockedAch = safeJsonParse(localStorage.getItem('ss_ach_v1'), {});
    function unlockAchievement(aid) {
      if (unlockedAch[aid]) return false;
      const a = ACHIEVEMENTS.find(x => x.id === aid);
      if (!a) return false;
      unlockedAch[aid] = Date.now();
      points += a.reward;
      saveState();
      if (typeof playChimeSound === 'function') playChimeSound();
      showToast(`[ico:${a.icon}] ${currentLang === 'en' ? 'Achievement' : 'Достижение'}: ${a.title[currentLang]} (+${a.reward} ✨)`);
      return true;
    }
    let videoCamActive = localStorage.getItem('ss_vcam') === '1';
    let showReticle = localStorage.getItem('ss_reticle') !== '0';
    let showConstellations = localStorage.getItem('ss_constellations') !== '0';
    const _bootNowDt = new Date(); let skyTimeHours = _bootNowDt.getHours() + _bootNowDt.getMinutes() / 60.0 + _bootNowDt.getSeconds() / 3600.0;
    let eqTracking = localStorage.getItem('ss_eq_track') === '1';
    let finderMode = false;
    let photoAlbum = [];
    try { photoAlbum = safeJsonParse(localStorage.getItem('ss_album_v1'), []); } catch { photoAlbum = []; }
    function savePhotoAlbum() {
      try { localStorage.setItem('ss_album_v1', JSON.stringify(photoAlbum.slice(0, 18))); }
      catch {
        photoAlbum = photoAlbum.slice(0, Math.max(4, Math.floor(photoAlbum.length / 2)));
        try { localStorage.setItem('ss_album_v1', JSON.stringify(photoAlbum)); } catch {}
      }
    }
    let weatherMode = parseInt(localStorage.getItem('ss_weather') || '0', 10) % 3;
    let activeEclipse = null; // null | 'lunar' | 'solar'
    let eclipseState = { type: null, startMs: 0, durMs: 28000, exiting: false, exitStartMs: 0, maxNotified: false };
    let visualSkyTimeHours = skyTimeHours;
    let _timeAnim = null;
    let _lastAtmoHours = -999;
    const DAILY_QUEST_POOL = [
      { id: 'q_cluster',   reward: 200, target: 1, title: { ru: 'Снять звёздное скопление (M45, NGC 869, M37, M15)', ua: 'Зняти зоряне скупчення (M45, NGC 869, M37, M15)', en: 'Capture any star cluster' } },
      { id: 'q_stack',     reward: 250, target: 1, title: { ru: 'Сделать стекинг 20 кадров на ноутбуке', ua: 'Зробити стекінг 20 кадрів на ноутбуці', en: 'Stack 20 frames in Laptop mode' } },
      { id: 'q_twilight',  reward: 220, target: 1, title: { ru: 'Сделать кадр на рассвете или закате', ua: 'Зробити кадр на світанку або заході', en: 'Capture a shot at dawn or sunset' } },
      { id: 'q_planet60',  reward: 180, target: 1, title: { ru: 'Снять любую планету с увеличением 60×+', ua: 'Зняти планету зі збільшенням 60×+', en: 'Capture any planet at 60x+ zoom' } },
      { id: 'q_timelapse', reward: 150, target: 1, title: { ru: 'Включить Таймлапс неба (100× или 1000×)', ua: 'Увімкнути Таймлапс неба (100× або 1000×)', en: 'Use Sky Timelapse at 100x or 1000x' } },
      { id: 'q_blind',     reward: 300, target: 1, title: { ru: 'Найти и распознать объект в «Слепом поиске»', ua: 'Знайти й розпізнати об’єкт у «Сліпому пошуку»', en: 'Plate-solve a target in Blind Search mode' } }
    ];
    let questDayKey = localStorage.getItem('ss_quests_day') || '';
    let questProgress = safeJsonParse(localStorage.getItem('ss_quests_v1'), {});
    if (questDayKey !== getAdDayKey()) {
      questDayKey = getAdDayKey();
      questProgress = {};
      localStorage.setItem('ss_quests_day', questDayKey);
      localStorage.setItem('ss_quests_v1', '{}');
    }
    function markQuestDone(qid) {
      if (!questProgress[qid]) questProgress[qid] = { done: false, claimed: false };
      if (!questProgress[qid].done) {
        questProgress[qid].done = true;
        saveState();
        const q = DAILY_QUEST_POOL.find(x => x.id === qid);
        if (q) showToast(currentLang === 'en' ? `🎯 Quest completed: ${q.title[currentLang]}!` : `🎯 Задание выполнено: ${q.title[currentLang]}!`);
      }
    }
    let nightVision = localStorage.getItem('ss_nightvision') === '1';
    let showAltAzGrid = localStorage.getItem('ss_altaz_grid') === '1';
    let uiTheme = localStorage.getItem('ss_ui_theme') || 'cyan';
    let favTargets = safeJsonParse(localStorage.getItem('ss_favs'), []);
    let maxMagEver = parseInt(localStorage.getItem('ss_max_mag') || '0', 10) || 0;
    let totalShotsEver = parseInt(localStorage.getItem('ss_total_shots') || '0', 10) || 0;
    let soundEnabled = localStorage.getItem('ss_sound') !== '0';
    let hapticEnabled = localStorage.getItem('ss_haptic') !== '0';
    let atlas = safeJsonParse(localStorage.getItem('ss_atlas'), {});
    let guideEnabled = localStorage.getItem('ss_guide') !== '0';
    let moonPhaseMode = localStorage.getItem('ss_phase_mode') || 'real'; // 'real' | 'manual'
    let manualMoonDay = parseFloat(localStorage.getItem('ss_phase_day') || '7.4');
    if (isNaN(manualMoonDay)) manualMoonDay = 7.4;
    let moonDistanceMode = localStorage.getItem('ss_moon_dist') || 'real'; // 'real' | 'super' | 'micro'

    const SYNODIC_MONTH = 29.53058867;
    const ANOMALISTIC_MONTH = 27.55454988;
    function getMoonPhaseData() {
      let ageDays;
      if (moonPhaseMode === 'real') {
        const refNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
        const diffDays = (Date.now() - refNewMoonMs) / 86400000;
        ageDays = ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
      } else {
        ageDays = manualMoonDay;
      }
      const angle = (ageDays / SYNODIC_MONTH) * Math.PI * 2; // 0 = New Moon, PI = Full Moon
      const illum = Math.round(((1 - Math.cos(angle)) / 2) * 100);
      let phaseName = 'Полнолуние';
      if (ageDays < 1.8 || ageDays > 27.7) phaseName = currentLang === 'en' ? 'New Moon' : currentLang === 'ua' ? 'Молодик' : 'Новолуние';
      else if (ageDays < 6.4) phaseName = currentLang === 'en' ? 'Waxing Crescent' : currentLang === 'ua' ? 'Молодий серп' : 'Растущий серп';
      else if (ageDays < 8.4) phaseName = currentLang === 'en' ? 'First Quarter' : currentLang === 'ua' ? 'Перша чверть' : 'Первая четверть';
      else if (ageDays < 13.8) phaseName = currentLang === 'en' ? 'Waxing Gibbous' : currentLang === 'ua' ? 'Прибуваючий Місяць' : 'Прибывающая Луна';
      else if (ageDays < 15.8) phaseName = currentLang === 'en' ? 'Full Moon' : currentLang === 'ua' ? 'Повня' : 'Полнолуние';
      else if (ageDays < 21.1) phaseName = currentLang === 'en' ? 'Waning Gibbous' : currentLang === 'ua' ? 'Спадаючий Місяць' : 'Убывающая Луна';
      else if (ageDays < 23.1) phaseName = currentLang === 'en' ? 'Last Quarter' : currentLang === 'ua' ? 'Остання чверть' : 'Последняя четверть';
      else phaseName = currentLang === 'en' ? 'Waning Crescent' : currentLang === 'ua' ? 'Старіючий серп' : 'Стареющий серп';
      let distKm;
      if (moonDistanceMode === 'super') {
        distKm = 356500;
      } else if (moonDistanceMode === 'micro') {
        distKm = 406700;
      } else {
        const refPerigeeMs = Date.UTC(2024, 9, 17, 0, 51, 0);
        const anomDays = (((Date.now() - refPerigeeMs) / 86400000) % ANOMALISTIC_MONTH + ANOMALISTIC_MONTH) % ANOMALISTIC_MONTH;
        const anomAngle = (anomDays / ANOMALISTIC_MONTH) * Math.PI * 2;
        distKm = Math.round(384400 - 21100 * Math.cos(anomAngle));
      }
      const scaleFactor = Math.pow(384400 / distKm, 1.35);
      let sizeTag = '';
      if (distKm <= 368000) {
        sizeTag = illum >= 92
          ? (currentLang === 'en' ? 'Supermoon' : currentLang === 'ua' ? 'Супермісяць' : 'Суперлуние')
          : (currentLang === 'en' ? 'Perigee' : currentLang === 'ua' ? 'Перигей' : 'Перигей');
      } else if (distKm >= 399000) {
        sizeTag = illum >= 92
          ? (currentLang === 'en' ? 'Micromoon' : currentLang === 'ua' ? 'Мікромісяць' : 'Микролуние')
          : (currentLang === 'en' ? 'Apogee' : currentLang === 'ua' ? 'Апогей' : 'Апогей');
      }
      return { ageDays, angle, illum, phaseName, distKm, scaleFactor, sizeTag };
    }

    const PLANET_ORBITS = {
      mercury: { a: 0.387099, e: 0.205636, i: 7.00498, om: 48.3308,  wbar: 77.4561,  M0: 174.795, L0: 252.2509, period: 87.96926 },
      venus:   { a: 0.723336, e: 0.006777, i: 3.39468, om: 76.6799,  wbar: 131.5637, M0: 50.416,  L0: 181.9798, period: 224.7008 },
      earth:   { a: 1.000003, e: 0.016711, i: 0.00005, om: 0.0,      wbar: 102.9377, M0: 357.527, L0: 100.4646, period: 365.25636 },
      mars:    { a: 1.523710, e: 0.093394, i: 1.84969, om: 49.5595,  wbar: 336.0564, M0: 19.390,  L0: 355.4466, period: 686.980 },
      jupiter: { a: 5.202887, e: 0.048386, i: 1.30439, om: 100.4739, wbar: 14.7285,  M0: 19.668,  L0: 34.3964,  period: 4332.589 },
      saturn:  { a: 9.536676, e: 0.053862, i: 2.48599, om: 113.6624, wbar: 92.5989,  M0: 317.355, L0: 49.9542,  period: 10759.22 },
      uranus:  { a: 19.18916, e: 0.047257, i: 0.77264, om: 74.0169,  wbar: 170.9543, M0: 142.284, L0: 313.2381, period: 30685.4 },
      neptune: { a: 30.06992, e: 0.008590, i: 1.77004, om: 131.7842, wbar: 44.9648,  M0: 259.915, L0: 304.8800, period: 60189.0 },
      pluto:   { a: 39.48212, e: 0.248827, i: 17.1400, om: 110.3039, wbar: 224.0689, M0: 14.860,  L0: 238.9290, period: 90560.0 }
    };

    function wrapAz(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
    const OBSERVER_LAT_DEG = 48.9;
    const OBSERVER_LON_DEG = 22.45;
    let SKY_EPOCH_MS = Date.now();
    const J2000_UTC_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
    const SIDEREAL_DEG_PER_SEC = 360.985647 / 86400.0;
    function getEffectiveNowMs() {
      const nowMs = Date.now();
      const dt = new Date(nowMs);
      const realHrs = dt.getHours() + dt.getMinutes() / 60.0 + dt.getSeconds() / 3600.0 + dt.getMilliseconds() / 3600000.0;
      const baseH = ((skyTimeHours + (nowMs - SKY_EPOCH_MS) / 3600000.0) % 24.0 + 24.0) % 24.0;
      let deltaHrs = baseH - realHrs;
      if (deltaHrs > 12) deltaHrs -= 24;
      if (deltaHrs < -12) deltaHrs += 24;
      return nowMs + deltaHrs * 3600000.0 + timeWarpOffsetMs;
    }
    function getCurrentSkyTimeHours() {
      return visualSkyTimeHours;
    }
    function stepSmoothSkyTime() {
      const now = Date.now();
      const dtMs = Math.min(100, Math.max(0, now - _lastWarpTickMs));
      _lastWarpTickMs = now;
      if (timeWarpSpeed > 1) {
        timeWarpOffsetMs += dtMs * (timeWarpSpeed - 1);
      }
      if (_timeAnim) {
        const p = Math.min(1, (now - _timeAnim.startMs) / _timeAnim.dur);
        const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        visualSkyTimeHours = ((_timeAnim.from + _timeAnim.delta * ease) % 24.0 + 24.0) % 24.0;
        if (p >= 1) {
          skyTimeHours = _timeAnim.to;
          SKY_EPOCH_MS = now;
          timeWarpOffsetMs = 0;
          visualSkyTimeHours = skyTimeHours;
          _timeAnim = null;
        }
        updateTimeUI();
      } else {
        const elapsedHrs = (now - SKY_EPOCH_MS + timeWarpOffsetMs) / 3600000.0;
        const targetH = ((skyTimeHours + elapsedHrs) % 24.0 + 24.0) % 24.0;
        let diff = targetH - visualSkyTimeHours;
        if (diff > 12) diff -= 24;
        if (diff < -12) diff += 24;
        if (timeWarpSpeed > 1) {
          visualSkyTimeHours = targetH;
          if (!window._lastWarpUiMs || now - window._lastWarpUiMs > 250) {
            window._lastWarpUiMs = now;
            if (typeof updateTimeUI === 'function') updateTimeUI();
          }
        } else if (Math.abs(diff) > 0.0005) {
          visualSkyTimeHours = ((visualSkyTimeHours + diff * 0.16) % 24.0 + 24.0) % 24.0;
        } else {
          visualSkyTimeHours = targetH;
        }
      }
    }
    function getCurrentLSTDeg() {
      const dDays = (getEffectiveNowMs() - J2000_UTC_MS) / 86400000.0;
      const gmst = 280.46061837 + 360.98564736629 * dDays;
      return ((gmst + OBSERVER_LON_DEG) % 360.0 + 360.0) % 360.0;
    }
    function getHelio3D(orb, dDays) {
      const deg = Math.PI / 180;
      const L = (orb.L0 + (360 / orb.period) * dDays) * deg;
      const wbar = (orb.wbar || 0) * deg;
      const om = (orb.om || 0) * deg;
      const inc = (orb.i || 0) * deg;
      const M = L - wbar;
      const e = orb.e || 0;
      let E = M + e * Math.sin(M);
      for (let k = 0; k < 4; k++) {
        E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      }
      const xOrb = orb.a * (Math.cos(E) - e);
      const yOrb = orb.a * Math.sqrt(1 - e * e) * Math.sin(E);
      const w = wbar - om;
      const cw = Math.cos(w), sw = Math.sin(w);
      const co = Math.cos(om), so = Math.sin(om);
      const ci = Math.cos(inc), si = Math.sin(inc);
      return {
        x: (cw * co - sw * so * ci) * xOrb + (-sw * co - cw * so * ci) * yOrb,
        y: (cw * so + sw * co * ci) * xOrb + (-sw * so + cw * co * ci) * yOrb,
        z: (sw * si) * xOrb + (cw * si) * yOrb
      };
    }
    function getRealPlanetRaDec(id, dDays) {
      const orb = PLANET_ORBITS[id];
      const earth = PLANET_ORBITS.earth;
      if (!orb || !earth) return null;
      const pe = getHelio3D(earth, dDays);
      const pp = getHelio3D(orb, dDays);
      const gx = pp.x - pe.x, gy = pp.y - pe.y, gz = pp.z - pe.z;
      const eps = 23.43928 * Math.PI / 180;
      const xEq = gx;
      const yEq = gy * Math.cos(eps) - gz * Math.sin(eps);
      const zEq = gy * Math.sin(eps) + gz * Math.cos(eps);
      return {
        ra: ((Math.atan2(yEq, xEq) * 180 / Math.PI) % 360 + 360) % 360,
        dec: Math.atan2(zEq, Math.hypot(xEq, yEq)) * 180 / Math.PI
      };
    }
    function getRealSunRaDec(dDays) {
      const pe = getHelio3D(PLANET_ORBITS.earth, dDays);
      const gx = -pe.x, gy = -pe.y, gz = -pe.z;
      const eps = 23.43928 * Math.PI / 180;
      const yEq = gy * Math.cos(eps) - gz * Math.sin(eps);
      const zEq = gy * Math.sin(eps) + gz * Math.cos(eps);
      return {
        ra: ((Math.atan2(yEq, gx) * 180 / Math.PI) % 360 + 360) % 360,
        dec: Math.atan2(zEq, Math.hypot(gx, yEq)) * 180 / Math.PI
      };
    }
    function getRealMoonRaDec(dDays) {
      const deg = Math.PI / 180;
      const Lp = (218.316 + 13.176396 * dDays) * deg;
      const Mm = (134.963 + 13.064993 * dDays) * deg;
      const F  = (93.272  + 13.229350 * dDays) * deg;
      const D  = (297.850 + 12.190749 * dDays) * deg;
      const Ms = (357.529 + 0.985600  * dDays) * deg;
      const lam = Lp + (6.289 * Math.sin(Mm) + 1.274 * Math.sin(2 * D - Mm) + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * Mm) - 0.186 * Math.sin(Ms)) * deg;
      const bet = (5.128 * Math.sin(F) + 0.280 * Math.sin(Mm + F) - 0.277 * Math.sin(F - Mm) - 0.173 * Math.sin(2 * D - F)) * deg;
      const eps = 23.43928 * deg;
      const xEq = Math.cos(bet) * Math.cos(lam);
      const yEq = Math.cos(bet) * Math.sin(lam) * Math.cos(eps) - Math.sin(bet) * Math.sin(eps);
      const zEq = Math.cos(bet) * Math.sin(lam) * Math.sin(eps) + Math.sin(bet) * Math.cos(eps);
      return {
        ra: ((Math.atan2(yEq, xEq) / deg) % 360 + 360) % 360,
        dec: Math.atan2(zEq, Math.hypot(xEq, yEq)) / deg
      };
    }
    function getSolarState(h = getCurrentSkyTimeHours()) {
      const dDays = (getEffectiveNowMs() - J2000_UTC_MS) / 86400000.0;
      const sunRD = getRealSunRaDec(dDays);
      const aa = raDecToAzAlt(sunRD.ra, sunRD.dec, getCurrentLSTDeg(), OBSERVER_LAT_DEG);
      return { az: aa.az, alt: aa.alt, hours: h };
    }
    function raDecToEqVec(raDeg, decDeg, radius = 1.0) {
      const ra = THREE.MathUtils.degToRad(raDeg);
      const dec = THREE.MathUtils.degToRad(decDeg);
      const cd = Math.cos(dec);
      return new THREE.Vector3(
        radius * cd * Math.cos(ra),
        radius * cd * Math.sin(ra),
        radius * Math.sin(dec)
      );
    }
    function azAltToRaDec(azDeg, altDeg, lstDeg = getCurrentLSTDeg(), latDeg = OBSERVER_LAT_DEG) {
      const az = THREE.MathUtils.degToRad(azDeg);
      const alt = THREE.MathUtils.degToRad(altDeg);
      const lat = THREE.MathUtils.degToRad(latDeg);
      const sinDec = Math.sin(alt) * Math.sin(lat) + Math.cos(alt) * Math.cos(lat) * Math.cos(az);
      const dec = THREE.MathUtils.radToDeg(Math.asin(Math.max(-1, Math.min(1, sinDec))));
      const cosDec = Math.cos(THREE.MathUtils.degToRad(dec));
      let H = 0;
      if (Math.abs(cosDec) > 1e-5) {
        const sinH = -Math.cos(alt) * Math.sin(az) / cosDec;
        const cosH = (Math.sin(alt) - Math.sin(lat) * sinDec) / (Math.cos(lat) * cosDec);
        H = THREE.MathUtils.radToDeg(Math.atan2(sinH, cosH));
      }
      return { ra: ((lstDeg - H) % 360 + 360) % 360, dec };
    }
        function raDecToAzAlt(raDeg, decDeg, lstDeg = getCurrentLSTDeg(), latDeg = OBSERVER_LAT_DEG) {
      const ra = THREE.MathUtils.degToRad(raDeg);
      const dec = THREE.MathUtils.degToRad(decDeg);
      const lst = THREE.MathUtils.degToRad(lstDeg);
      const lat = THREE.MathUtils.degToRad(latDeg);
      const H = lst - ra;
      const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(H);
      const alt = THREE.MathUtils.radToDeg(Math.asin(Math.max(-1, Math.min(1, sinAlt))));
      const N = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H);
      const E = -Math.cos(dec) * Math.sin(H);
      const az = THREE.MathUtils.radToDeg(Math.atan2(E, N));
      return { az: wrapAz(az), alt };
    }
    function computeEqToHorMatrices(lstDeg, latDeg) {
      const lst = THREE.MathUtils.degToRad(lstDeg);
      const lat = THREE.MathUtils.degToRad(latDeg);
      const sl = Math.sin(lst), cl = Math.cos(lst);
      const sp = Math.sin(lat), cp = Math.cos(lat);
      // Rows of eqToHor: East, Up, -North
      const m4 = new THREE.Matrix4().set(
        -sl,       cl,       0,   0,
        cp * cl,   cp * sl,  sp,  0,
        sp * cl,   sp * sl, -cp,  0,
        0,         0,        0,   1
      );
      const horToEq3 = new THREE.Matrix3().set(
        -sl, cp * cl,  sp * cl,
         cl, cp * sl,  sp * sl,
          0, sp,      -cp
      );
      return { eqToHor4: m4, horToEq3 };
    }
    function getL2EarthMoonState(nowMs) {
      const t = nowMs || window._frameNowMs || Date.now();
      const sol = getSolarState();
      const earthAz = wrapAz(sol.az + 3.4);
      const earthAlt = sol.alt + 1.9;
      const mAng = t * 0.000016;
      const eAzR = earthAz * Math.PI / 180;
      const eAltR = earthAlt * Math.PI / 180;
      const dist = 145;
      const ex = dist * Math.cos(eAltR) * Math.sin(eAzR);
      const ey = dist * Math.sin(eAltR);
      const ez = -dist * Math.cos(eAltR) * Math.cos(eAzR);
      // Tangent basis around Earth direction (right, up, forward)
      const rx = Math.cos(eAzR), ry = 0, rz = Math.sin(eAzR);
      const ux = -Math.sin(eAltR) * Math.sin(eAzR), uy = Math.cos(eAltR), uz = Math.sin(eAltR) * Math.cos(eAzR);
      const fx = Math.cos(eAltR) * Math.sin(eAzR), fy = Math.sin(eAltR), fz = -Math.cos(eAltR) * Math.cos(eAzR);
      const ox = Math.cos(mAng) * 11.5, oy = Math.sin(mAng) * 2.4, oz = Math.sin(mAng) * 4.2;
      const lx = rx * ox + ux * oy + fx * oz;
      const ly = ry * ox + uy * oy + fy * oz;
      const lz = rz * ox + uz * oy + fz * oz;
      const mx = ex + lx, my = ey + ly, mz = ez + lz;
      const mLen = Math.hypot(mx, my, mz) || 1;
      const moonAz = wrapAz(Math.atan2(mx, -mz) * 180 / Math.PI);
      const moonAlt = Math.asin(Math.max(-1, Math.min(1, my / mLen))) * 180 / Math.PI;
      return {
        mAng,
        earth: { az: earthAz, alt: earthAlt },
        moon: { az: moonAz, alt: moonAlt },
        earthVec: { x: ex, y: ey, z: ez },
        moonLocal: { x: lx, y: ly, z: lz }
      };
    }
    function getObjectCoords(obj) {
      if (obj && obj.isRareEvent) {
        const dt = (Date.now() - obj.startMs) / 1000;
        return {
          az: wrapAz(obj.az0 + dt * obj.azSpeed),
          alt: Math.max(12, Math.min(76, obj.alt0 + dt * obj.altSpeed))
        };
      }
      if (!obj) return { az: 0, alt: 30 };
      if (obj.id === 'sun') return getSolarState();
      if (obj.id === 'iss') {
        const cyc = ((window._frameNowMs || Date.now()) % 140000) / 140000;
        const az = wrapAz(-65 + cyc * 130);
        const alt = 18 + Math.sin(cyc * Math.PI) * 52;
        return { az, alt };
      }
      const dDaysNow = (getEffectiveNowMs() - J2000_UTC_MS) / 86400000.0;
      if (obj.id === 'earth_l2') {
        return getL2EarthMoonState().earth;
      }
      if (obj.id === 'moon') {
        if (typeof getLocation === 'function' && getLocation().id === 'orbit') {
          return getL2EarthMoonState().moon;
        }
        const mRD = getRealMoonRaDec(dDaysNow);
        return raDecToAzAlt(mRD.ra, mRD.dec, getCurrentLSTDeg(), OBSERVER_LAT_DEG);
      }
      if (planetParadeMode) {
        const paradePos = {
          mercury: { az: -36, alt: 17 },
          venus:   { az: -24, alt: 25 },
          mars:    { az: -8,  alt: 34 },
          jupiter: { az: 10,  alt: 43 },
          saturn:  { az: 28,  alt: 36 }
        };
        if (paradePos[obj.id]) return paradePos[obj.id];
      }
      if (PLANET_ORBITS[obj.id]) {
        const pRD = getRealPlanetRaDec(obj.id, dDaysNow);
        if (pRD) return raDecToAzAlt(pRD.ra, pRD.dec, getCurrentLSTDeg(), OBSERVER_LAT_DEG);
      }
      if (typeof obj.ra === 'number' && typeof obj.dec === 'number') {
        return raDecToAzAlt(obj.ra, obj.dec, getCurrentLSTDeg(), OBSERVER_LAT_DEG);
      }
      return { az: wrapAz(obj.az || 0), alt: obj.alt || 30 };
    }

    const PLANET_POLES = {
      mercury: { ra: 281.010, dec: 61.450 },
      venus:   { ra: 272.760, dec: 67.160 },
      mars:    { ra: 317.681, dec: 52.887 },
      jupiter: { ra: 268.057, dec: 64.495 },
      saturn:  { ra:  40.589, dec: 83.537 },
      uranus:  { ra: 257.311, dec: -15.175 },
      neptune: { ra: 299.360, dec: 42.950 },
      pluto:   { ra: 132.993, dec: -6.163 },
      moon:    { ra: 266.860, dec: 65.640 }
    };

    function getEllipticHelioPos(orb, d) {
      const M = (((orb.M0 || 0) + (360 / orb.period) * d) * Math.PI) / 180;
      const e = orb.e || 0;
      const eqC = (2 * e - 0.25 * e * e * e) * Math.sin(M) + 1.25 * e * e * Math.sin(2 * M);
      const lon = ((orb.L0 + (360 / orb.period) * d) * Math.PI) / 180 + eqC;
      const r = orb.a * (1 - e * e) / (1 + e * Math.cos(M + eqC));
      return { x: r * Math.cos(lon), y: r * Math.sin(lon) };
    }
    function getPlanetToEarthLonRad(id, dJ2000) {
      const orb = PLANET_ORBITS[id];
      const earth = PLANET_ORBITS.earth;
      if (!orb || !earth) return 0;
      const pe = getEllipticHelioPos(earth, dJ2000);
      const pp = getEllipticHelioPos(orb, dJ2000);
      return Math.atan2(pe.y - pp.y, pe.x - pp.x);
    }
    function getGalileanMoonsState(d) {
      const deg = Math.PI / 180;
      const V = (172.74 + 0.00111588 * d) * deg;
      const M = (357.529 + 0.9856003 * d) * deg;
      const N = (20.020 + 0.0830853 * d + 0.329 * Math.sin(V)) * deg;
      const J = (66.115 + 0.9025179 * d - 0.329 * Math.sin(V)) * deg;
      const A = 1.915 * Math.sin(M) + 0.020 * Math.sin(2 * M);
      const B = 5.555 * Math.sin(N) + 0.168 * Math.sin(2 * N);
      const K = (J / deg + A - B) * deg;
      const R = 1.00014 - 0.01671 * Math.cos(M) - 0.00014 * Math.cos(2 * M);
      const r = 5.20872 - 0.25208 * Math.cos(N) - 0.00611 * Math.cos(2 * N);
      const delta = Math.sqrt(r * r + R * R - 2 * r * R * Math.cos(K));
      const psi = Math.asin((R / delta) * Math.sin(K)) / deg;
      const dt = d - delta / 173.0;
      const u1 = (163.8069 + 203.4058646 * dt + psi - B) * deg;
      const u2 = (358.4140 + 101.2916335 * dt + psi - B) * deg;
      const u3 = (5.7176   + 50.2345180  * dt + psi - B) * deg;
      const u4 = (224.8092 + 21.4879800  * dt + psi - B) * deg;
      const G = (331.18 + 50.310482 * dt) * deg;
      const H = (87.45  + 21.569231 * dt) * deg;
      const r1 = 5.9057 - 0.0244 * Math.cos(2 * (u1 - u2));
      const r2 = 9.3966 - 0.0882 * Math.cos(2 * (u2 - u3));
      const r3 = 14.9883 - 0.0216 * Math.cos(G);
      const r4 = 26.3627 - 0.1939 * Math.cos(H);
      const lam = (34.35 + 0.083091 * d + 0.329 * Math.sin(V) + B) * deg;
      const Ds = 3.12 * Math.sin(lam + 0.74700091985);
      const Dx = 2.22 * Math.sin(psi * deg) * Math.cos(lam + 0.38397243544);
      const Dy = 1.30 * ((r - delta) / delta) * Math.sin(lam - 1.7540558983);
      const De = (Ds - Dx - Dy) * deg;
      return [
        { u: u1, rJ: r1, De },
        { u: u2, rJ: r2, De },
        { u: u3, rJ: r3, De },
        { u: u4, rJ: r4, De }
      ];
    }
    function getSaturnMoonsState(d) {
      const deg = Math.PI / 180;
      const pe = getEllipticHelioPos(PLANET_ORBITS.earth, d);
      const satOrb = PLANET_ORBITS.saturn;
      const Ms = (((satOrb.M0 || 0) + (360 / satOrb.period) * d) * deg);
      const es = satOrb.e || 0.0565;
      const eqCs = (2 * es - 0.25 * es * es * es) * Math.sin(Ms) + 1.25 * es * es * Math.sin(2 * Ms);
      const vs = Ms + eqCs;
      const rs = satOrb.a * (1 - es * es) / (1 + es * Math.cos(vs));
      const wbarS = (satOrb.L0 - satOrb.M0) * deg;
      const OmS = 113.665 * deg;
      const incS = 2.485 * deg;
      const uS = vs + wbarS - OmS;
      const xs = rs * (Math.cos(OmS) * Math.cos(uS) - Math.sin(OmS) * Math.sin(uS) * Math.cos(incS));
      const ys = rs * (Math.sin(OmS) * Math.cos(uS) + Math.cos(OmS) * Math.sin(uS) * Math.cos(incS));
      const zs = rs * Math.sin(uS) * Math.sin(incS);
      const gx = xs - pe.x, gy = ys - pe.y, gz = zs;
      const delta = Math.sqrt(gx * gx + gy * gy + gz * gz);
      const lamJ2000 = Math.atan2(gy, gx);
      const betJ2000 = Math.atan2(gz, Math.hypot(gx, gy));
      const T = d / 36525.0;
      const iRing = (28.075216 - 0.012998 * T) * deg;
      const omRing = (169.508470 + 1.394681 * T) * deg;
      const sinB = Math.sin(iRing) * Math.cos(betJ2000) * Math.sin(lamJ2000 - omRing) - Math.cos(iRing) * Math.sin(betJ2000);
      const B_rad = Math.asin(Math.max(-1, Math.min(1, sinB)));
      const lam0 = lamJ2000 - 0.697 * deg;
      const bet0 = betJ2000;
      const jde = 2451545.0 + d - 0.0057755183 * delta;
      const t1 = jde - 2411093.0;
      const t2 = t1 / 365.25;
      const t3 = (jde - 2433282.423) / 365.25 + 1950.0;
      const t4 = jde - 2411368.0;
      const t5 = t4 / 365.25;
      const t6 = jde - 2415020.0;
      const t7 = t6 / 36525.0;
      const t10 = jde - 2409786.0;
      const t11 = t10 / 36525.0;
      const W0 = 5.095 * deg * (t3 - 1866.39);
      const W1 = (74.4 + 32.39 * t2) * deg;
      const W2 = (134.3 + 92.62 * t2) * deg;
      const W3 = (42.0 - 0.5118 * t5) * deg;
      const W4 = (276.59 + 0.5118 * t5) * deg;
      const W5 = (267.2635 + 1222.1136 * t7) * deg;
      const W6 = (175.4762 + 1221.5515 * t7) * deg;
      const W7 = (2.4891 + 0.002435 * t7) * deg;
      const W8 = (113.35 - 0.2597 * t7) * deg;
      const s1 = Math.sin(28.0817 * deg), c1 = Math.cos(28.0817 * deg);
      const s2 = Math.sin(168.8112 * deg), c2 = Math.cos(168.8112 * deg);
      const e1 = 0.05589 - 0.000346 * t7;
      const subr = (lamP, p, e, a, Om, inc) => {
        const M = lamP - p;
        const e2 = e * e, e3 = e2 * e, e4 = e2 * e2, e5 = e3 * e2;
        const C = (2 * e - 0.25 * e3 + 0.0520833333 * e5) * Math.sin(M)
          + (1.25 * e2 - 0.458333333 * e4) * Math.sin(2 * M)
          + (1.083333333 * e3 - 0.671875 * e5) * Math.sin(3 * M)
          + 1.072917 * e4 * Math.sin(4 * M) + 1.142708 * e5 * Math.sin(5 * M);
        const r = a * (1 - e2) / (1 + e * Math.cos(M + C));
        const g = Om - 168.8112 * deg;
        const si = Math.sin(inc), ci = Math.cos(inc), sg = Math.sin(g), cg = Math.cos(g);
        const a1 = si * sg, a2 = c1 * si * cg - s1 * ci;
        const gam = Math.asin(Math.hypot(a1, a2));
        const u = Math.atan2(a1, a2);
        const h = c1 * si - s1 * ci * cg;
        const psi = Math.atan2(s1 * sg, h);
        return { lam: lamP + C + u - g - psi, r, gam, Om: 168.8112 * deg + u };
      };
      const s4 = [];
      // 0: Mimas
      {
        const L = (127.64 + 381.994497 * t1 - 43.57 * Math.sin(W0) - 0.72 * Math.sin(3 * W0) - 0.02144 * Math.sin(5 * W0)) * deg;
        const p = (106.1 + 365.549 * t2) * deg, M = L - p;
        const C = (2.18287 * Math.sin(M) + 0.025988 * Math.sin(2 * M) + 0.00043 * Math.sin(3 * M)) * deg;
        s4.push({ lam: L + C, r: 3.06879 / (1 + 0.01905 * Math.cos(M + C)), gam: 1.563 * deg, Om: (54.5 - 365.072 * t2) * deg });
      }
      // 1: Enceladus
      {
        const L = (200.317 + 262.7319002 * t1 + 0.25667 * Math.sin(W1) + 0.20883 * Math.sin(W2)) * deg;
        const p = (309.107 + 123.44121 * t2) * deg, M = L - p;
        const C = (0.55577 * Math.sin(M) + 0.00168 * Math.sin(2 * M)) * deg;
        s4.push({ lam: L + C, r: 3.94118 / (1 + 0.00485 * Math.cos(M + C)), gam: 0.0262 * deg, Om: (348 - 151.95 * t2) * deg });
      }
      // 2: Tethys
      {
        const lam = (285.306 + 190.69791226 * t1 + 2.063 * Math.sin(W0) + 0.03409 * Math.sin(3 * W0) + 0.001015 * Math.sin(5 * W0)) * deg;
        s4.push({ lam, r: 4.880998, gam: 1.0976 * deg, Om: (111.33 - 72.2441 * t2) * deg });
      }
      // 3: Dione
      {
        const L = (254.712 + 131.53493193 * t1 - 0.0215 * Math.sin(W1) - 0.01733 * Math.sin(W2)) * deg;
        const p = (174.8 + 30.82 * t2) * deg, M = L - p;
        const C = (0.24717 * Math.sin(M) + 0.00033 * Math.sin(2 * M)) * deg;
        s4.push({ lam: L + C, r: 6.24871 / (1 + 0.002157 * Math.cos(M + C)), gam: 0.0139 * deg, Om: (232 - 30.27 * t2) * deg });
      }
      // 4: Rhea
      {
        const pR = (342.7 + 10.057 * t2) * deg;
        const a1 = 0.000265 * Math.sin(pR) + 0.001 * Math.sin(W4);
        const a2 = 0.000265 * Math.cos(pR) + 0.001 * Math.cos(W4);
        const N = (345 - 10.057 * t2) * deg;
        const lamP = (359.244 + 79.6900472 * t1 + 0.086754 * Math.sin(N)) * deg;
        const inc = (28.0362 + 0.346898 * Math.cos(N) + 0.0193 * Math.cos(W3)) * deg;
        const Om = (168.8034 + 0.736936 * Math.sin(N) + 0.041 * Math.sin(W3)) * deg;
        s4.push(subr(lamP, Math.atan2(a1, a2), Math.hypot(a1, a2), 8.725924, Om, inc));
      }
      // 5: Titan
      {
        const L = (261.1582 + 22.57697855 * t4 + 0.074025 * Math.sin(W3)) * deg;
        const iP = (27.45141 + 0.295999 * Math.cos(W3)) * deg;
        const OmP = (168.66925 + 0.628808 * Math.sin(W3)) * deg;
        const siP = Math.sin(iP), ciP = Math.cos(iP);
        const sOW8 = Math.sin(OmP - W8), cOW8 = Math.cos(OmP - W8);
        const a1 = Math.sin(W7) * sOW8, a2 = Math.cos(W7) * siP - Math.sin(W7) * ciP * cOW8;
        const psi = Math.atan2(a1, a2), s = Math.hypot(a1, a2);
        let g = W4 - OmP - psi, varpi = W4;
        const s2g0 = Math.sin(205.7246 * deg), c2g0 = Math.cos(205.7246 * deg);
        for (let it = 0; it < 3; it++) {
          varpi = W4 + 0.37515 * deg * (Math.sin(2 * g) - s2g0);
          g = varpi - OmP - psi;
        }
        const eP = 0.029092 + 0.00019048 * (Math.cos(2 * g) - c2g0);
        const qq = 2 * (W5 - varpi);
        const theta = Math.atan2(siP * sOW8, Math.cos(W7) * siP * cOW8 - Math.sin(W7) * ciP) + W8;
        const sq = Math.sin(qq), cq = Math.cos(qq);
        const e = eP + 0.002778797 * eP * cq;
        const p = varpi + 0.159215 * deg * sq;
        const u = 2 * W5 - 2 * theta + psi;
        const h = 0.9375 * eP * eP * sq + 0.1875 * s * s * Math.sin(2 * (W5 - theta));
        const lamP = L - 0.254744 * deg * (e1 * Math.sin(W6) + 0.75 * e1 * e1 * Math.sin(2 * W6) + h);
        const inc = iP + 0.031843 * deg * s * Math.cos(u);
        const Om = OmP + 0.031843 * deg * s * Math.sin(u) / siP;
        s4.push(subr(lamP, p, e, 20.216193, Om, inc));
      }
      // 6: Iapetus
      {
        const L = (261.1582 + 22.57697855 * t4) * deg;
        const vpP = (91.796 + 0.562 * t7) * deg;
        const psiI = (4.367 - 0.195 * t7) * deg;
        const thetaI = (146.819 - 3.198 * t7) * deg;
        const phiI = (60.47 + 1.521 * t7) * deg;
        const PhiI = (205.055 - 2.091 * t7) * deg;
        const epI = 0.028298 + 0.001156 * t11;
        const vp0 = (352.91 + 11.71 * t11) * deg;
        const mu = (76.3852 + 4.53795125 * t10) * deg;
        const ipI = (18.4602 - 0.9518 * t11 - 0.072 * t11 * t11 + 0.0054 * t11 * t11 * t11) * deg;
        const OmpI = (143.198 - 3.919 * t11 + 0.116 * t11 * t11 + 0.008 * t11 * t11 * t11) * deg;
        const l = mu - vp0, g = vp0 - OmpI - psiI, g1 = vp0 - OmpI - phiI;
        const ls = W5 - vpP, gs = vpP - thetaI, lT = L - W4, gT = W4 - PhiI;
        const u1 = 2 * (l + g - ls - gs), u2 = l + g1 - lT - gT, u3 = l + 2 * (g - ls - gs), u4 = lT + gT - g1, u5 = 2 * (ls + gs);
        const aI = 58.935028 + 0.004638 * Math.cos(u1) + 0.058222 * Math.cos(u2);
        const eI = epI - 0.0014097 * Math.cos(g1 - gT) + 0.0003733 * Math.cos(u5 - 2 * g) + 0.000118 * Math.cos(u3) + 0.0002408 * Math.cos(l) + 0.0002849 * Math.cos(l + u2) + 0.000619 * Math.cos(u4);
        const wI = (0.08077 * Math.sin(g1 - gT) + 0.02139 * Math.sin(u5 - 2 * g) - 0.00676 * Math.sin(u3) + 0.0138 * Math.sin(l) + 0.01632 * Math.sin(l + u2) + 0.03547 * Math.sin(u4)) * deg;
        const pI = vp0 + wI / epI;
        const lamPI = mu - (0.04299 * Math.sin(u2) + 0.00789 * Math.sin(u1) + 0.06312 * Math.sin(ls) + 0.00295 * Math.sin(2 * ls) + 0.02231 * Math.sin(u5) - 0.0065 * Math.sin(u5 + psiI)) * deg;
        const incI = ipI + (0.04204 * Math.cos(u5 + psiI) + 0.00235 * Math.cos(l + g1 + lT + gT + phiI) + 0.0036 * Math.cos(u2 + phiI)) * deg;
        const wpI = (0.04204 * Math.sin(u5 + psiI) + 0.00235 * Math.sin(l + g1 + lT + gT + phiI) + 0.00358 * Math.sin(u2 + phiI)) * deg;
        const OmI = OmpI + wpI / Math.sin(ipI);
        s4.push(subr(lamPI, pI, eI, aI, OmI, incI));
      }
      const sL0 = Math.sin(lam0), cL0 = Math.cos(lam0), sB0 = Math.sin(bet0), cB0 = Math.cos(bet0);
      const rotToSky = (X, Y, Z) => {
        let a = X, b = c1 * Y - s1 * Z, c = s1 * Y + c1 * Z;
        const a2 = c2 * a - s2 * b, b2 = s2 * a + c2 * b;
        const A = a2 * sL0 - b2 * cL0, b3 = a2 * cL0 + b2 * sL0;
        return [A, b3 * cB0 + c * sB0, c * cB0 - b3 * sB0];
      };
      const [A0, , C0] = rotToSky(0, 0, 1);
      const D = Math.atan2(A0, C0);
      const sD = Math.sin(D), cD = Math.cos(D);
      const moons = s4.map(m => {
        const u = m.lam - m.Om, w = m.Om - 168.8112 * deg;
        const su = Math.sin(u), cu = Math.cos(u), sw = Math.sin(w), cw = Math.cos(w), sg = Math.sin(m.gam), cg = Math.cos(m.gam);
        const X = m.r * (cu * cw - su * cg * sw), Y = m.r * (su * cw * cg + cu * sw), Z = m.r * su * sg;
        const [A, B, C] = rotToSky(X, Y, Z);
        return { X: A * cD - C * sD, Y: A * sD + C * cD, Z: B };
      });
      return { B_rad, moons };
    }

    function getRealPlanetPhaseData(id) {
      if (id === 'moon') return getMoonPhaseData();
      const orb = PLANET_ORBITS[id];
      const earth = PLANET_ORBITS.earth;
      if (!orb) return null;
      const dJ2000 = (Date.now() - Date.UTC(2000, 0, 1, 12, 0, 0)) / 86400000;
      const lonE = ((earth.L0 + (360 / earth.period) * dJ2000) * Math.PI) / 180;
      const lonP = ((orb.L0 + (360 / orb.period) * dJ2000) * Math.PI) / 180;
      const xe = earth.a * Math.cos(lonE), ye = earth.a * Math.sin(lonE);
      const xp = orb.a * Math.cos(lonP), yp = orb.a * Math.sin(lonP);
      // Vector Planet -> Sun (-xp, -yp) and Planet -> Earth (xe-xp, ye-yp)
      const sx = -xp, sy = -yp;
      const ex = xe - xp, ey = ye - yp;
      const sLen = Math.hypot(sx, sy), eLen = Math.hypot(ex, ey);
      const dot = (sx * ex + sy * ey) / (sLen * eLen);
      const cross = (sx * ey - sy * ex) / (sLen * eLen);
      const phaseAngleFromEarth = Math.atan2(cross, dot); // 0 = Full (Sun behind Earth), PI = New (Sun behind planet)
      const illum = Math.round(((1 + Math.max(-1, Math.min(1, dot))) / 2) * 100);
      // Convert to light angle convention: 0 = behind target, PI = from Earth
      const lightAngle = Math.PI - phaseAngleFromEarth;
      return { angle: lightAngle, illum };
    }

    function detectLang() {
      const saved = localStorage.getItem('ss_lang');
      if (saved === 'ru' || saved === 'ua' || saved === 'en') return saved;
      const tgL = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.language_code) || '';
      const navL = navigator.language || (navigator.languages && navigator.languages[0]) || '';
      const c = (tgL || navL).toLowerCase();
      if (c.startsWith('uk')) return 'ua';
      if (c.startsWith('ru') || c.startsWith('be') || c.startsWith('kk')) return 'ru';
      if (c) return 'en';
      try {
        const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').toLowerCase();
        if (tz.includes('kiev') || tz.includes('kyiv')) return 'ua';
        if (tz.includes('moscow') || tz.includes('minsk')) return 'ru';
      } catch(e) {}
      return 'en';
    }
    let currentLang = detectLang();

    function saveState() {
      localStorage.setItem('ss_points', String(Math.floor(points)));
      localStorage.setItem('ss_scopes', JSON.stringify(ownedScopes));
      localStorage.setItem('ss_tripods', JSON.stringify(ownedTripods));
      localStorage.setItem('ss_eq_tripod', equippedTripod);
      localStorage.setItem('ss_locs', JSON.stringify(ownedLocations));
      localStorage.setItem('ss_eq_loc', equippedLocation);
      localStorage.setItem('ss_eq_scope', equippedScope);
      localStorage.setItem('ss_optics', JSON.stringify(ownedOptics));
      localStorage.setItem('ss_eq_ep', equippedEp);
      localStorage.setItem('ss_eq_barlow', equippedBarlow);
      localStorage.setItem('ss_barlow', getBarlowFactor() > 1 ? '1' : '0');
      uhcActive = (equippedFilter === 'uhc' || equippedFilter === 'halpha');
      localStorage.setItem('ss_eq_filter', equippedFilter);
      localStorage.setItem('ss_blind_mode', blindSearchMode ? '1' : '0');
      localStorage.setItem('ss_dew_on', dewHeaterOn ? '1' : '0');
        localStorage.setItem('ss_eaf_on', eafEnabled ? '1' : '0');
      localStorage.setItem('ss_phd_guide', phdGuidingOn ? '1' : '0');
      localStorage.setItem('ss_ach_v1', JSON.stringify(unlockedAch));
      localStorage.setItem('ss_quests_day', questDayKey);
      localStorage.setItem('ss_uhc', uhcActive ? '1' : '0');
      localStorage.setItem('ss_vcam', videoCamActive ? '1' : '0');
      localStorage.setItem('ss_reticle', showReticle ? '1' : '0');
      localStorage.setItem('ss_constellations', showConstellations ? '1' : '0');
      localStorage.setItem('ss_time_hours', skyTimeHours.toFixed(4));
      localStorage.setItem('ss_eq_track', eqTracking ? '1' : '0');
      localStorage.setItem('ss_weather', String(weatherMode));
      localStorage.setItem('ss_quests_v1', JSON.stringify(questProgress));
      localStorage.setItem('ss_nightvision', nightVision ? '1' : '0');
      localStorage.setItem('ss_altaz_grid', showAltAzGrid ? '1' : '0');
      localStorage.setItem('ss_ui_theme', uiTheme);
      localStorage.setItem('ss_favs', JSON.stringify(favTargets));
      localStorage.setItem('ss_max_mag', String(maxMagEver));
      localStorage.setItem('ss_total_shots', String(totalShotsEver));
      localStorage.setItem('ss_sound', soundEnabled ? '1' : '0');
      localStorage.setItem('ss_haptic', hapticEnabled ? '1' : '0');
      localStorage.setItem('ss_atlas', JSON.stringify(atlas));
      localStorage.setItem('ss_guide', guideEnabled ? '1' : '0');
      localStorage.setItem('ss_lang', currentLang);
      if (typeof window._scheduleCloudSave === 'function' && !window._suppressCloudSave) window._scheduleCloudSave();
    }

    function showToast(msg, dur = 2200) {
      const el = document.getElementById('toast');
      el.innerHTML = formatAsIcons(escHtml(msg), 15);
      el.classList.add('show');
      clearTimeout(window._tt);
      window._tt = setTimeout(() => el.classList.remove('show'), dur);
    }


    function getScope() {
      const sc = TELESCOPES.find(s => s.id === equippedScope);
      if (sc && (!sc.adminOnly || isOwnerAdmin())) return sc;
      return TELESCOPES[0];
    }
    function getMinScopeFov() {
      return getScope().adminOnly ? 0.00012 : 0.0055;
    }
    function getTripod() { return TRIPODS.find(t => t.id === equippedTripod) || TRIPODS[0]; }
    function getMaxTripodTier() { return ownedTripods.reduce((mx, tid) => Math.max(mx, (TRIPODS.find(t => t.id === tid) || {}).tier || 1), 1); }
    function clampScopeAlt(altDeg) {
      const tr = getTripod();
      if (tr.full360) return ((altDeg % 360) + 360) % 360;
      return Math.max(tr.minAlt, Math.min(tr.maxAlt, altDeg));
    }
    function getEp() {
      const ep = EYEPIECES.find(e => e.id === equippedEp);
      if (ep && (!ep.adminOnly || isOwnerAdmin())) return ep;
      return EYEPIECES.find(e => e.id === 'ep25') || EYEPIECES[0];
    }

    function getMaxUsefulMag(sc = getScope(), locId = equippedLocation) {
      if (sc.adminOnly) return 1000000;
      const baseMult = sc.tier <= 1 ? 1.5 : sc.tier === 2 ? 1.8 : 2.0;
      const locMult = locId === 'orbit' ? 1.35 : (locId === 'arctic' || locId === 'atacama') ? 1.22 : locId === 'mountain' ? 1.15 : locId === 'meadow' ? 1.08 : 1.0;
      return Math.round(sc.aperture * baseMult * locMult);
    }
    function getMagnification() {
      const sc = getScope();
      const ep = getEp();
      return Math.round((sc.focal / ep.focal) * getBarlowFactor());
    }

    let analyzedSpectra = safeJsonParse(localStorage.getItem('ss_spectra_v1'), {});
    let atlasFilterCat = 'all';
    let atlasSearchQuery = '';
    function getObjectSpectrum(obj) {
      if (!obj) return null;
      const id = obj.id;
      if (obj.isNebula || id === 'aurora') {
        return {
          chem: { ru: 'H II (656 нм), [O III] (501 нм), N II', ua: 'H II (656 нм), [O III] (501 нм), N II', en: 'H II (656nm), [O III] (501nm), N II' },
          lines: [
            { nm: 486, type: 'em', lbl: 'Hβ' },
            { nm: 501, type: 'em', lbl: 'OIII' },
            { nm: 558, type: 'em', lbl: id === 'aurora' ? 'OI' : 'HeI' },
            { nm: 656, type: 'em', lbl: 'Hα' }
          ]
        };
      }
      if (obj.isGalaxy) {
        return {
          chem: { ru: 'Звёздный континуум + Ca II, Hα, Na D', ua: 'Зоряний континуум + Ca II, Hα, Na D', en: 'Stellar continuum + Ca II, Hα, Na D' },
          lines: [
            { nm: 430, type: 'abs', lbl: 'G' },
            { nm: 517, type: 'abs', lbl: 'Mg' },
            { nm: 589, type: 'abs', lbl: 'NaD' },
            { nm: 656, type: 'em', lbl: 'Hα' }
          ]
        };
      }
      if (obj.isBlackHole) {
        return {
          chem: { ru: 'Релятивистский Fe Kα + синхротрон', ua: 'Релятивістський Fe Kα + синхротрон', en: 'Relativistic Fe Kα + synchrotron' },
          lines: [
            { nm: 440, type: 'em', lbl: 'Sync' },
            { nm: 530, type: 'em', lbl: 'HeII' },
            { nm: 640, type: 'em', lbl: 'Fe' }
          ]
        };
      }
      if (id === 'jupiter' || id === 'saturn' || id === 'uranus' || id === 'neptune') {
        return {
          chem: { ru: 'H₂, He, CH₄ (метан), NH₃', ua: 'H₂, He, CH₄ (метан), NH₃', en: 'H₂, He, CH₄ (methane), NH₃' },
          lines: [
            { nm: 486, type: 'abs', lbl: 'Hβ' },
            { nm: 543, type: 'abs', lbl: 'CH₄' },
            { nm: 619, type: 'abs', lbl: 'CH₄' },
            { nm: 645, type: 'abs', lbl: 'NH₃' }
          ]
        };
      }
      if (id === 'pluto' || id === 'eris' || id === 'makemake') {
        return {
          chem: { ru: 'Лёд N₂, CH₄, CO (толины)', ua: 'Лід N₂, CH₄, CO (толіни)', en: 'N₂, CH₄, CO ice (tholins)' },
          lines: [
            { nm: 543, type: 'abs', lbl: 'CH₄' },
            { nm: 619, type: 'abs', lbl: 'CH₄' },
            { nm: 668, type: 'abs', lbl: 'N₂' }
          ]
        };
      }
      if (id === 'trappist1') {
        return {
          chem: { ru: 'M8V TiO-полосы + H₂O атмосферы', ua: 'M8V TiO-смуги + H₂O атмосфери', en: 'M8V TiO bands + H₂O transit' },
          lines: [
            { nm: 589, type: 'abs', lbl: 'Na' },
            { nm: 620, type: 'abs', lbl: 'TiO' },
            { nm: 656, type: 'em', lbl: 'Hα' },
            { nm: 688, type: 'abs', lbl: 'H₂O' }
          ]
        };
      }
      if (obj.isStarTarget || id === 'sun' || id === 'supernova') {
        return {
          chem: { ru: 'H (73%), He (25%), линии Ca/Fe/Na', ua: 'H (73%), He (25%), лінії Ca/Fe/Na', en: 'H (73%), He (25%), Ca/Fe/Na' },
          lines: [
            { nm: 434, type: 'abs', lbl: 'Hγ' },
            { nm: 486, type: 'abs', lbl: 'Hβ' },
            { nm: 589, type: 'abs', lbl: 'NaD' },
            { nm: 656, type: 'abs', lbl: 'Hα' }
          ]
        };
      }
      return {
        chem: { ru: 'Силикаты SiO₂, Fe, Mg, реголит', ua: 'Силікати SiO₂, Fe, Mg, реголіт', en: 'Silicates SiO₂, Fe, Mg, regolith' },
        lines: [
          { nm: 460, type: 'abs', lbl: 'Fe' },
          { nm: 525, type: 'abs', lbl: 'Mg' },
          { nm: 610, type: 'abs', lbl: 'SiO₂' }
        ]
      };
    }

    // ================= THREE.JS 3D SKY ENGINE =================
