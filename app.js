/* ═══════════════════════════════════════════════════
   EstacionKusMedios Digital — Radio PWA App
   Vanilla JS — Icecast + AzuraCast compatible
   Creado por EstacionKusMedios — estacionkusmedios.org
   ═══════════════════════════════════════════════════ */

(function () {
  'use strict';

  // ─── Station Config ───
  const STATIONS = [
    {
      id: 'radioaventura',
      name: 'RadioAventuraMX',
      genre: 'Variado',
      streamUrl: 'http://radios.blumhost.es:8218/stream',
      metadataType: 'icecast',
      metadataUrl: 'http://radios.blumhost.es:8218/status-json.xsl',
      mountpoint: '/stream',
      color: '#f5c34d',
      emoji: '🎸'
    },
    {
      id: 'runaradio',
      name: 'RunaRadio Irapuato',
      genre: 'Comunitaria',
      streamUrl: 'https://streaming.hostiec.com/listen/runa_radio/stream',
      metadataType: 'azuracast',
      metadataUrl: 'https://streaming.hostiec.com/api/nowplaying/runa_radio',
      color: '#1db954',
      emoji: '📻'
    },
    {
      id: 'estacionkus',
      name: 'EstacionKusFM',
      genre: 'Música y Entretenimiento',
      streamUrl: 'https://streaming.hostiec.com/listen/estacionkusfm/stream',
      metadataType: 'azuracast',
      metadataUrl: 'https://streaming.hostiec.com/api/nowplaying/estacionkusfm',
      color: '#ff6bcb',
      emoji: '🎧'
    }
  ];

  // ─── State ───
  let currentStation = null;
  let currentIndex = -1;
  let isPlaying = false;
  let audio = null;
  let metadataInterval = null;
  let songHistory = [];
  let themeMode = 'dark';
  let deferredInstallPrompt = null;

  // ─── DOM Refs ───
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const stationGrid = $('#station-grid');
  const playerBar = $('#player-bar');
  const btnPlay = $('#btn-play');
  const btnPrev = $('#btn-prev');
  const btnNext = $('#btn-next');
  const playerSong = $('#player-song');
  const playerStationName = $('#player-station-name');
  const playerArt = $('#player-art');
  const volumeSlider = $('#volume-slider');
  const visualizer = $('#visualizer');
  const metaSongTitle = $('#meta-song-title');
  const metaArtist = $('#meta-artist');
  const metaAlbumArt = $('#meta-album-art');
  const metaListeners = $('#meta-listeners');
  const historyList = $('#history-list');
  const liveBadge = $('#live-badge');
  const themeToggle = $('#theme-toggle');
  const installBtn = $('#install-btn');

  // ─── Init ───
  function init() {
    buildStationGrid();
    setupControls();
    setupTheme();
    setupPWA();
  }

  // ─── Build Station Cards ───
  function buildStationGrid() {
    stationGrid.innerHTML = '';
    STATIONS.forEach((st, idx) => {
      const card = document.createElement('div');
      card.className = 'station-card';
      card.dataset.index = idx;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', 'Reproducir ' + st.name);
      card.innerHTML = `
        <div class="station-thumb" style="background: linear-gradient(135deg, ${st.color}22, ${st.color}08)">
          <span>${st.emoji}</span>
        </div>
        <div class="station-info">
          <div class="station-name">${st.name}</div>
          <div class="station-genre">${st.genre}</div>
          <div class="station-listeners">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <span class="listener-text" data-station="${st.id}">—</span>
          </div>
        </div>
      `;
      card.addEventListener('click', () => loadStation(idx));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          loadStation(idx);
        }
      });
      stationGrid.appendChild(card);
    });
  }

  // ─── Load Station ───
  function loadStation(index) {
    if (index < 0 || index >= STATIONS.length) return;

    currentIndex = index;
    currentStation = STATIONS[index];

    // Update active card
    $$('.station-card').forEach((c, i) => {
      c.classList.toggle('active', i === index);
    });

    // Reset audio
    if (audio) {
      audio.pause();
      audio.src = '';
      audio.load();
    }

    audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'none';
    audio.volume = volumeSlider ? volumeSlider.value / 100 : 0.8;

    // Icecast streams use http — audio element handles this natively
    audio.src = currentStation.streamUrl;

    audio.addEventListener('playing', onAudioPlaying);
    audio.addEventListener('pause', onAudioPaused);
    audio.addEventListener('error', onAudioError);
    audio.addEventListener('waiting', onAudioBuffering);

    // Show player bar
    playerBar.classList.add('visible');
    playerStationName.textContent = currentStation.name;
    playerSong.textContent = 'Conectando...';
    metaSongTitle.textContent = 'Conectando...';
    metaArtist.textContent = currentStation.name;
    resetAlbumArt();

    // Update live badge
    liveBadge.className = 'live-badge live-badge--on';
    liveBadge.innerHTML = '<span class="live-dot"></span> En Vivo';

    // Play
    playAudio();

    // Start metadata fetching
    startMetadata();
  }

  function playAudio() {
    if (!audio) return;
    audio.play().then(() => {
      isPlaying = true;
      updatePlayButton();
    }).catch((err) => {
      console.warn('Playback error:', err);
      playerSong.textContent = 'Error al reproducir';
      metaSongTitle.textContent = 'Error al reproducir';
    });
  }

  function togglePlay() {
    if (!audio || !currentStation) return;
    if (isPlaying) {
      audio.pause();
    } else {
      // Reload stream on resume for live radio
      audio.src = currentStation.streamUrl;
      audio.load();
      playAudio();
    }
  }

  function prevStation() {
    if (currentIndex <= 0) {
      loadStation(STATIONS.length - 1);
    } else {
      loadStation(currentIndex - 1);
    }
  }

  function nextStation() {
    if (currentIndex >= STATIONS.length - 1) {
      loadStation(0);
    } else {
      loadStation(currentIndex + 1);
    }
  }

  // ─── Audio Events ───
  function onAudioPlaying() {
    isPlaying = true;
    updatePlayButton();
    playerArt.classList.add('spinning');
    visualizer.classList.remove('paused');
  }

  function onAudioPaused() {
    isPlaying = false;
    updatePlayButton();
    playerArt.classList.remove('spinning');
    visualizer.classList.add('paused');
  }

  function onAudioError(e) {
    console.error('Audio error:', e);
    playerSong.textContent = 'Error de conexión';
    metaSongTitle.textContent = 'Sin conexión';
    liveBadge.className = 'live-badge live-badge--off';
    liveBadge.innerHTML = '<span class="live-dot"></span> Offline';
  }

  function onAudioBuffering() {
    playerSong.textContent = 'Cargando...';
  }

  function updatePlayButton() {
    if (isPlaying) {
      btnPlay.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`;
      btnPlay.setAttribute('aria-label', 'Pausar');
    } else {
      btnPlay.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14z"/></svg>`;
      btnPlay.setAttribute('aria-label', 'Reproducir');
    }
  }

  // ─── Metadata Fetching ───
  function startMetadata() {
    if (metadataInterval) clearInterval(metadataInterval);
    fetchMetadata();
    metadataInterval = setInterval(fetchMetadata, 10000);
  }

  async function fetchMetadata() {
    if (!currentStation) return;

    try {
      if (currentStation.metadataType === 'azuracast') {
        await fetchAzuraCastMeta();
      } else if (currentStation.metadataType === 'icecast') {
        await fetchIcecastMeta();
      }
    } catch (err) {
      console.warn('Metadata fetch error:', err);
    }
  }

  async function fetchAzuraCastMeta() {
    const res = await fetch(currentStation.metadataUrl, {
      cache: 'no-store'
    });
    if (!res.ok) return;
    const data = await res.json();

    const np = data.now_playing;
    const song = np && np.song ? np.song : null;

    if (song) {
      const title = song.title || 'Desconocido';
      const artist = song.artist || currentStation.name;
      const albumArt = song.art || null;

      updateNowPlaying(title, artist, albumArt);
    }

    // Listeners
    const listeners = data.listeners ? data.listeners.current : 0;
    updateListeners(listeners);

    // Station-level listener count on grid
    const listenerEl = document.querySelector(`[data-station="${currentStation.id}"]`);
    if (listenerEl) listenerEl.textContent = listeners + ' oyentes';
  }

  async function fetchIcecastMeta() {
    try {
      const res = await fetch(currentStation.metadataUrl, {
        cache: 'no-store'
      });
      if (!res.ok) return;
      const data = await res.json();

      const sources = data.icestats && data.icestats.source;
      let source = null;

      if (Array.isArray(sources)) {
        source = sources.find(s =>
          s.listenurl && s.listenurl.includes(currentStation.mountpoint)
        ) || sources[0];
      } else if (sources) {
        source = sources;
      }

      if (source) {
        const titleFull = source.title || source.yp_currently_playing || '';
        let title = titleFull;
        let artist = currentStation.name;

        if (titleFull.includes(' - ')) {
          const parts = titleFull.split(' - ');
          artist = parts[0].trim();
          title = parts.slice(1).join(' - ').trim();
        }

        updateNowPlaying(title || 'En Vivo', artist);

        const listeners = source.listeners || 0;
        updateListeners(listeners);

        const listenerEl = document.querySelector(`[data-station="${currentStation.id}"]`);
        if (listenerEl) listenerEl.textContent = listeners + ' oyentes';
      }
    } catch (e) {
      // Icecast CORS might block — show generic
      updateNowPlaying('En Vivo', currentStation.name);
    }
  }

  function updateNowPlaying(title, artist, artUrl) {
    const prev = playerSong.textContent;

    playerSong.textContent = title;
    metaSongTitle.textContent = title;
    playerStationName.textContent = artist;
    metaArtist.textContent = artist;

    if (artUrl) {
      metaAlbumArt.innerHTML = `<img src="${artUrl}" alt="Album art" loading="lazy">`;
    } else {
      resetAlbumArt();
    }

    // Add to history if changed
    if (title && title !== 'Conectando...' && title !== 'Cargando...' && title !== prev) {
      addToHistory(title, artist);
    }

    // MediaSession API
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title,
        artist: artist,
        album: currentStation ? currentStation.name : 'EstacionKusMedios',
        artwork: artUrl ? [{ src: artUrl, sizes: '512x512', type: 'image/jpeg' }] : []
      });
    }
  }

  function resetAlbumArt() {
    metaAlbumArt.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/><path d="M12 2a10 10 0 0 1 0 20"/></svg>`;
  }

  function updateListeners(count) {
    metaListeners.textContent = count + ' oyentes en vivo';
  }

  function addToHistory(title, artist) {
    const now = new Date();
    const time = now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

    songHistory.unshift({ title, artist, time });
    if (songHistory.length > 15) songHistory.pop();

    renderHistory();
  }

  function renderHistory() {
    historyList.innerHTML = '';
    if (songHistory.length === 0) {
      historyList.innerHTML = '<li class="history-item" style="justify-content:center;color:var(--text-faint);font-size:var(--text-sm)">Sin historial aún</li>';
      return;
    }
    songHistory.forEach((item, i) => {
      const li = document.createElement('li');
      li.className = 'history-item';
      li.innerHTML = `
        <span class="history-num">${i + 1}</span>
        <div class="history-info">
          <div class="history-song">${item.title}</div>
          <div class="history-artist">${item.artist}</div>
        </div>
        <span class="history-time">${item.time}</span>
      `;
      historyList.appendChild(li);
    });
  }

  // ─── Controls Setup ───
  function setupControls() {
    btnPlay.addEventListener('click', togglePlay);
    btnPrev.addEventListener('click', prevStation);
    btnNext.addEventListener('click', nextStation);

    if (volumeSlider) {
      volumeSlider.addEventListener('input', () => {
        if (audio) audio.volume = volumeSlider.value / 100;
      });
    }

    // MediaSession
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => { if (!isPlaying) togglePlay(); });
      navigator.mediaSession.setActionHandler('pause', () => { if (isPlaying) togglePlay(); });
      navigator.mediaSession.setActionHandler('previoustrack', prevStation);
      navigator.mediaSession.setActionHandler('nexttrack', nextStation);
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      switch(e.key) {
        case ' ':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
          prevStation();
          break;
        case 'ArrowRight':
          nextStation();
          break;
        case 'ArrowUp':
          e.preventDefault();
          if (volumeSlider) {
            volumeSlider.value = Math.min(100, parseInt(volumeSlider.value) + 5);
            volumeSlider.dispatchEvent(new Event('input'));
          }
          break;
        case 'ArrowDown':
          e.preventDefault();
          if (volumeSlider) {
            volumeSlider.value = Math.max(0, parseInt(volumeSlider.value) - 5);
            volumeSlider.dispatchEvent(new Event('input'));
          }
          break;
      }
    });

    // Init history
    renderHistory();
  }

  // ─── Theme ───
  function setupTheme() {
    // Default dark for radio
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    themeMode = prefersDark ? 'dark' : 'dark'; // default dark regardless
    document.documentElement.setAttribute('data-theme', themeMode);
    updateThemeIcon();

    themeToggle.addEventListener('click', () => {
      themeMode = themeMode === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', themeMode);
      updateThemeIcon();
    });
  }

  function updateThemeIcon() {
    if (themeMode === 'dark') {
      themeToggle.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`;
      themeToggle.setAttribute('aria-label', 'Cambiar a modo claro');
    } else {
      themeToggle.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
      themeToggle.setAttribute('aria-label', 'Cambiar a modo oscuro');
    }
  }

  // ─── PWA Install ───
  function setupPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').then(reg => {
        console.log('SW registered:', reg.scope);
      }).catch(err => {
        console.warn('SW registration failed:', err);
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      installBtn.classList.add('show');
    });

    installBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const result = await deferredInstallPrompt.userChoice;
      console.log('Install result:', result.outcome);
      deferredInstallPrompt = null;
      installBtn.classList.remove('show');
    });

    window.addEventListener('appinstalled', () => {
      installBtn.classList.remove('show');
      deferredInstallPrompt = null;
    });
  }

  // ─── Start ───
  document.addEventListener('DOMContentLoaded', init);
})();
