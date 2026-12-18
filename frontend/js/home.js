/**
 * MOVIE MAGIC - Customer Homepage Controller
 * Handles Hero Carousel, Live Search with Suggestions, Genre & Language Filters,
 * Movie Sections, Watchlist/Favourites, Recently Viewed, Theatres Directory,
 * Movie Details Modal, Dedicated Trailer Modal, Customer Auth + Forgot Password,
 * and Profile / Booking History / Ticket Download / Cancellation.
 */

(function () {
  const NOTIFY_STORAGE_KEY = 'movieMagic_upcomingReminders';
  const WATCHLIST_STORAGE_KEY = 'movieMagic_watchlist';
  const RECENT_STORAGE_KEY = 'movieMagic_recentlyViewed';
  const LOCAL_BOOKINGS_KEY = 'movieMagic_localBookings';

  const store = window.MovieMagicMovieStore;
  const apiClient = window.MovieMagicApiClient;
  const ui = window.MovieMagicUI;

  let movies = store ? store.getMovies() : (window.MOVIE_MAGIC_DEMO_MOVIES || []);
  let featuredMovies = movies.filter((m) => m.isFeatured);
  let liveTheatresByCity = null;
  let backendOnline = false;

  let activeHeroIndex = 0;
  let heroTimer = null;
  let selectedGenre = 'All';
  let selectedLanguage = 'All';
  let searchQuery = '';

  // DOM References
  const heroTitleEl = document.getElementById('heroTitle');
  const heroRatingEl = document.getElementById('heroRating');
  const heroMetaEl = document.getElementById('heroMeta');
  const heroDescEl = document.getElementById('heroDesc');
  const heroPosterEl = document.getElementById('heroPoster');
  const heroFormatEl = document.getElementById('heroFormat');
  const heroDotsEl = document.getElementById('heroDots');
  const heroPrevBtn = document.getElementById('heroPrevBtn');
  const heroNextBtn = document.getElementById('heroNextBtn');
  const heroBookBtn = document.getElementById('heroBookBtn');
  const heroTrailerBtn = document.getElementById('heroTrailerBtn');

  const searchInputEl = document.getElementById('movieSearchInput');
  const searchSuggestionsEl = document.getElementById('searchSuggestions');
  const languageSelectEl = document.getElementById('languageFilter');
  const genreChipsEl = document.getElementById('genreChips');
  const clearFiltersBtn = document.getElementById('clearFiltersBtn');
  const resultsCountEl = document.getElementById('filterResultsCount');

  const nowShowingGrid = document.getElementById('nowShowingGrid');
  const popularGrid = document.getElementById('popularGrid');
  const recentlyReleasedGrid = document.getElementById('recentlyReleasedGrid');
  const upcomingGrid = document.getElementById('upcomingGrid');
  const recentlyViewedSection = document.getElementById('recently-viewed');
  const recentlyViewedGrid = document.getElementById('recentlyViewedGrid');
  const clearRecentlyViewedBtn = document.getElementById('clearRecentlyViewedBtn');

  const theatresCityHeadingEl = document.getElementById('theatresCityHeading');
  const theatresGridEl = document.getElementById('theatresGrid');
  const footerBackendDot = document.getElementById('footerBackendDot');
  const footerBackendText = document.getElementById('footerBackendText');

  // Movie Modal Elements
  const modalBackdrop = document.getElementById('movieModalBackdrop');
  const modalPosterImg = document.getElementById('modalPosterImg');
  const modalTitle = document.getElementById('modalMovieTitle');
  const modalMeta = document.getElementById('modalMovieMeta');
  const modalDesc = document.getElementById('modalMovieDesc');
  const modalCast = document.getElementById('modalMovieCast');
  const modalBookingPanel = document.getElementById('modalBookingPanel');
  const modalCityBadge = document.getElementById('modalCityBadge');
  const modalTheatreSelect = document.getElementById('modalTheatreSelect');
  const modalDateSelect = document.getElementById('modalDateSelect');
  const modalShowtimePills = document.getElementById('modalShowtimePills');
  const modalFooterNote = document.getElementById('modalFooterNote');
  const modalCloseBtn = document.getElementById('modalCloseBtn');
  const modalOpenTrailerBtn = document.getElementById('modalOpenTrailerBtn');
  const modalBookBtn = document.getElementById('modalBookBtn');

  // Trailer Modal Elements
  const trailerModalBackdrop = document.getElementById('trailerModalBackdrop');
  const trailerModalTitle = document.getElementById('trailerModalTitle');
  const trailerModalCloseBtn = document.getElementById('trailerModalCloseBtn');
  const trailerEmbedContainer = document.getElementById('trailerEmbedContainer');
  const trailerModalMeta = document.getElementById('trailerModalMeta');
  const trailerExternalLink = document.getElementById('trailerExternalLink');
  const trailerBookNowBtn = document.getElementById('trailerBookNowBtn');

  // Auth Modal Elements
  const desktopAuthBtn = document.getElementById('desktopAuthBtn');
  const mobileAuthBtn = document.getElementById('mobileAuthBtn');
  const watchlistNavBtn = document.getElementById('watchlistNavBtn');
  const watchlistCountPill = document.getElementById('watchlistCountPill');
  const navMyBookingsLink = document.getElementById('navMyBookingsLink');
  const mobileMyBookingsLink = document.getElementById('mobileMyBookingsLink');
  const footerLoginLink = document.getElementById('footerLoginLink');
  const footerBookingsLink = document.getElementById('footerBookingsLink');

  const authModalBackdrop = document.getElementById('authModalBackdrop');
  const authModalTitle = document.getElementById('authModalTitle');
  const authModalCloseBtn = document.getElementById('authModalCloseBtn');
  const authForm = document.getElementById('authForm');
  const authTabLoginBtn = document.getElementById('authTabLoginBtn');
  const authTabRegisterBtn = document.getElementById('authTabRegisterBtn');
  const authTabForgotBtn = document.getElementById('authTabForgotBtn');
  const authFullNameGroup = document.getElementById('authFullNameGroup');
  const authFullNameInput = document.getElementById('authFullNameInput');
  const authEmailInput = document.getElementById('authEmailInput');
  const authResetTokenGroup = document.getElementById('authResetTokenGroup');
  const authResetTokenInput = document.getElementById('authResetTokenInput');
  const authPasswordGroup = document.getElementById('authPasswordGroup');
  const authPasswordLabel = document.getElementById('authPasswordLabel');
  const authPasswordInput = document.getElementById('authPasswordInput');
  const authInfoMsg = document.getElementById('authInfoMsg');
  const authErrorMsg = document.getElementById('authErrorMsg');
  const authSubmitBtn = document.getElementById('authSubmitBtn');

  // Profile & Bookings Modal Elements
  const profileModalBackdrop = document.getElementById('profileModalBackdrop');
  const profileModalCloseBtn = document.getElementById('profileModalCloseBtn');
  const profileTabBookings = document.getElementById('profileTabBookings');
  const profileTabWatchlist = document.getElementById('profileTabWatchlist');
  const profileTabSettings = document.getElementById('profileTabSettings');
  const profilePaneBookings = document.getElementById('profilePaneBookings');
  const profilePaneWatchlist = document.getElementById('profilePaneWatchlist');
  const profilePaneSettings = document.getElementById('profilePaneSettings');
  const profileUpdateForm = document.getElementById('profileUpdateForm');
  const profileNameInput = document.getElementById('profileNameInput');
  const profileEmailInput = document.getElementById('profileEmailInput');
  const profilePasswordForm = document.getElementById('profilePasswordForm');
  const profileCurrentPwd = document.getElementById('profileCurrentPwd');
  const profileNewPwd = document.getElementById('profileNewPwd');
  const profileSignOutBtn = document.getElementById('profileSignOutBtn');

  let authMode = 'login'; // 'login' | 'register' | 'forgot' | 'reset'
  let activeModalMovie = null;
  let activeTrailerMovie = null;
  let activeModalBooking = {
    movie: null,
    city: 'Hyderabad',
    theatre: null,
    date: '',
    showtime: ''
  };

  function notify(msg) {
    if (ui && typeof ui.showToast === 'function') ui.showToast(msg);
  }

  function escapeHtml(val) {
    return ui ? ui.escapeHtml(val) : String(val || '');
  }

  function readJsonArray(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeJsonArray(key, arr) {
    try {
      localStorage.setItem(key, JSON.stringify(arr));
    } catch {
      // Ignore quota errors
    }
  }

  function getSavedReminders() {
    return readJsonArray(NOTIFY_STORAGE_KEY);
  }

  function toggleReminder(movieId, movieTitle) {
    const list = getSavedReminders();
    const index = list.indexOf(movieId);
    if (index === -1) {
      list.push(movieId);
      notify(`Reminder saved for "${movieTitle}".`);
    } else {
      list.splice(index, 1);
      notify(`Reminder removed for "${movieTitle}".`);
    }
    writeJsonArray(NOTIFY_STORAGE_KEY, list);
    renderUpcomingMovies();
  }

  function getWatchlist() {
    return readJsonArray(WATCHLIST_STORAGE_KEY);
  }

  function updateWatchlistBadge() {
    if (watchlistCountPill) {
      watchlistCountPill.textContent = String(getWatchlist().length);
    }
  }

  async function toggleWatchlist(movie) {
    const list = getWatchlist();
    const idx = list.indexOf(movie.id);
    if (idx === -1) {
      list.unshift(movie.id);
      notify(`Added "${movie.title}" to your Watchlist.`);
    } else {
      list.splice(idx, 1);
      notify(`Removed "${movie.title}" from your Watchlist.`);
    }
    writeJsonArray(WATCHLIST_STORAGE_KEY, list);
    updateWatchlistBadge();
    renderFilteredSections();
    renderPopularMovies();
    renderRecentlyViewed();

    if (backendOnline && apiClient && apiClient.getToken()) {
      try {
        await apiClient.toggleWatchlist(movie.id);
      } catch {
        // Local watchlist still updated cleanly
      }
    }
  }

  function recordRecentlyViewed(movieId) {
    const current = readJsonArray(RECENT_STORAGE_KEY).filter((id) => id !== movieId);
    current.unshift(movieId);
    writeJsonArray(RECENT_STORAGE_KEY, current.slice(0, 8));
    renderRecentlyViewed();
  }

  function formatDate(isoDate) {
    const parsed = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return parsed.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  function isNumericRating(rating) {
    if (rating === null || rating === undefined) return false;
    const raw = String(rating).trim();
    if (!raw || Number.isNaN(Number(raw))) return false;
    const num = Number(raw);
    return num >= 0 && num <= 10;
  }

  function applyPosterWithFallback(imgEl, posterSrc, fallbackSrc) {
    if (!imgEl) return;
    const safeFallback = fallbackSrc || 'images/posters/crimson-horizon.svg';
    const targetSrc = posterSrc || safeFallback;
    imgEl.onerror = () => {
      if (imgEl.dataset.fallbackApplied === 'true') return;
      imgEl.dataset.fallbackApplied = 'true';
      imgEl.src = safeFallback;
    };
    imgEl.dataset.fallbackApplied = 'false';
    if (imgEl.getAttribute('src') !== targetSrc) {
      imgEl.src = targetSrc;
    }
  }

  function renderHero(index) {
    if (!featuredMovies.length) return;
    activeHeroIndex = (index + featuredMovies.length) % featuredMovies.length;
    const movie = featuredMovies[activeHeroIndex];

    heroTitleEl.textContent = movie.title;
    heroRatingEl.textContent = isNumericRating(movie.rating)
      ? `${movie.rating}/10`
      : movie.bookingTrend || 'In Cinemas';
    heroMetaEl.innerHTML = `
      <span>${escapeHtml(movie.genres.join(' / '))}</span>
      <span class="hero-meta-dot"></span>
      <span>${escapeHtml(movie.language)}</span>
      <span class="hero-meta-dot"></span>
      <span>${escapeHtml(movie.duration)}</span>
      <span class="hero-meta-dot"></span>
      <span>${escapeHtml(formatDate(movie.releaseDate))}</span>
    `;
    heroDescEl.textContent = movie.description;
    applyPosterWithFallback(heroPosterEl, movie.poster, movie.fallbackPoster);
    heroPosterEl.alt = `${movie.title} poster`;
    heroFormatEl.textContent = movie.format;

    heroBookBtn.onclick = () => openMovieModal(movie, true);
    heroTrailerBtn.onclick = () => openTrailerModal(movie);

    renderHeroDots();
  }

  function renderHeroDots() {
    heroDotsEl.innerHTML = '';
    featuredMovies.forEach((movie, idx) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = `hero-dot ${idx === activeHeroIndex ? 'active' : ''}`;
      dot.setAttribute('aria-label', `Show featured movie ${idx + 1}: ${movie.title}`);
      dot.addEventListener('click', () => {
        renderHero(idx);
        restartHeroTimer();
      });
      heroDotsEl.appendChild(dot);
    });
  }

  function restartHeroTimer() {
    if (heroTimer) clearInterval(heroTimer);
    heroTimer = setInterval(() => {
      renderHero(activeHeroIndex + 1);
    }, 6500);
  }

  function buildGenreChips() {
    const genreSet = new Set(['All']);
    movies.forEach((m) => m.genres.forEach((g) => genreSet.add(g)));

    genreChipsEl.innerHTML = '';
    genreSet.forEach((genre) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `genre-chip ${genre === selectedGenre ? 'active' : ''}`;
      btn.textContent = genre;
      btn.addEventListener('click', () => {
        selectedGenre = genre;
        buildGenreChips();
        renderFilteredSections();
      });
      genreChipsEl.appendChild(btn);
    });
  }

  function buildLanguageFilter() {
    const langSet = new Set(['All']);
    movies.forEach((m) => langSet.add(m.language));

    languageSelectEl.innerHTML = '';
    langSet.forEach((lang) => {
      const opt = document.createElement('option');
      opt.value = lang;
      opt.textContent = lang === 'All' ? 'All Languages' : lang;
      languageSelectEl.appendChild(opt);
    });
  }

  function matchesFilters(movie) {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      movie.title.toLowerCase().includes(q) ||
      movie.language.toLowerCase().includes(q) ||
      (movie.director && movie.director.toLowerCase().includes(q)) ||
      movie.genres.some((g) => g.toLowerCase().includes(q)) ||
      movie.cast.some((c) => c.toLowerCase().includes(q));

    const matchesGenre =
      selectedGenre === 'All' || movie.genres.includes(selectedGenre);

    const matchesLanguage =
      selectedLanguage === 'All' || movie.language === selectedLanguage;

    return matchesSearch && matchesGenre && matchesLanguage;
  }

  function renderSearchSuggestions(query) {
    if (!searchSuggestionsEl) return;
    const q = query.trim().toLowerCase();
    if (!q || q.length < 1) {
      searchSuggestionsEl.hidden = true;
      searchSuggestionsEl.innerHTML = '';
      return;
    }

    const matches = movies
      .filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.language.toLowerCase().includes(q) ||
          (m.director && m.director.toLowerCase().includes(q)) ||
          m.cast.some((c) => c.toLowerCase().includes(q))
      )
      .slice(0, 6);

    if (!matches.length) {
      searchSuggestionsEl.hidden = true;
      searchSuggestionsEl.innerHTML = '';
      return;
    }

    searchSuggestionsEl.innerHTML = '';
    matches.forEach((movie) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'search-suggestion-item';
      item.innerHTML = `
        <div>
          <div class="suggestion-title">${escapeHtml(movie.title)}</div>
          <div class="suggestion-meta">${escapeHtml(movie.language)} &bull; ${escapeHtml(movie.genres.join(', '))} &bull; ${escapeHtml(movie.duration)}</div>
        </div>
        <span class="suggestion-badge">${movie.status === 'upcoming' ? 'Upcoming' : 'Book'}</span>
      `;
      item.addEventListener('click', () => {
        searchSuggestionsEl.hidden = true;
        openMovieModal(movie, movie.status !== 'upcoming');
      });
      searchSuggestionsEl.appendChild(item);
    });
    searchSuggestionsEl.hidden = false;
  }

  function createMovieCard(movie, options = {}) {
    const { showRank = false, isUpcoming = false } = options;
    const savedReminders = getSavedReminders();
    const isReminded = savedReminders.includes(movie.id);
    const inWatchlist = getWatchlist().includes(movie.id);

    const card = document.createElement('article');
    card.className = 'movie-card';

    const ratingBadge = isUpcoming
      ? `<span class="poster-badge-top-right">${escapeHtml(formatDate(movie.releaseDate))}</span>`
      : isNumericRating(movie.rating)
      ? `<span class="poster-badge-top-right">&#9733; ${escapeHtml(movie.rating)}</span>`
      : `<span class="poster-badge-top-right">${escapeHtml(formatDate(movie.releaseDate))}</span>`;

    const rankMarkup =
      showRank && movie.popularityRank
        ? `<span class="rank-badge">#${movie.popularityRank} Trending</span>`
        : '';

    const trendMarkup =
      showRank && movie.bookingTrend
        ? `<span class="trending-pill">${escapeHtml(movie.bookingTrend)}</span>`
        : '';

    const primaryActionText = isUpcoming
      ? isReminded
        ? 'Reminder Set'
        : 'Notify Me'
      : 'Book Now';

    const primaryActionClass = isUpcoming && isReminded ? 'btn btn-outline btn-sm' : 'btn btn-primary btn-sm';

    card.innerHTML = `
      <div class="movie-poster-wrap">
        <img class="movie-poster" src="${escapeHtml(movie.poster || movie.fallbackPoster || 'images/posters/crimson-horizon.svg')}" alt="${escapeHtml(movie.title)} poster" loading="lazy" />
        <span class="poster-badge-top-left">${escapeHtml(movie.format)}</span>
        ${ratingBadge}
        ${rankMarkup}
        <button type="button" class="watchlist-heart-btn ${inWatchlist ? 'active' : ''}" data-action="watchlist" aria-label="${inWatchlist ? 'Remove from watchlist' : 'Save to watchlist'}" title="${inWatchlist ? 'Saved in Watchlist' : 'Add to Watchlist'}">
          &#9829;
        </button>
      </div>
      <div class="movie-card-body">
        ${trendMarkup}
        <h3 class="movie-card-title">${escapeHtml(movie.title)}</h3>
        <div class="movie-card-meta">
          <span>${escapeHtml(movie.language)}</span>
          <span>&bull;</span>
          <span>${escapeHtml(movie.duration)}</span>
          <span>&bull;</span>
          <span>${escapeHtml(formatDate(movie.releaseDate))}</span>
        </div>
        <div class="movie-tags">
          ${movie.genres.map((g) => `<span class="movie-tag">${escapeHtml(g)}</span>`).join('')}
        </div>
        <div class="movie-card-actions">
          <button type="button" class="${primaryActionClass}" data-action="primary">
            ${primaryActionText}
          </button>
          <button type="button" class="btn btn-outline btn-sm" data-action="preview" aria-label="View details and trailer for ${escapeHtml(movie.title)}">
            Details
          </button>
        </div>
      </div>
    `;

    const posterImg = card.querySelector('.movie-poster');
    applyPosterWithFallback(posterImg, movie.poster, movie.fallbackPoster);

    card.querySelector('[data-action="watchlist"]').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleWatchlist(movie);
    });

    card.querySelector('[data-action="primary"]').addEventListener('click', () => {
      if (isUpcoming) {
        toggleReminder(movie.id, movie.title);
      } else {
        openMovieModal(movie, true);
      }
    });

    card.querySelector('[data-action="preview"]').addEventListener('click', () => {
      openMovieModal(movie, false);
    });

    return card;
  }

  function renderNowShowing() {
    const running = movies.filter((m) => m.status === 'now_showing' && matchesFilters(m));
    nowShowingGrid.innerHTML = '';

    if (!running.length) {
      nowShowingGrid.innerHTML = `
        <div class="empty-state">
          <h3>No matching movies currently showing</h3>
          <p>Try clearing your search keyword or switching genre/language filters.</p>
          <button type="button" class="btn btn-primary btn-sm" id="resetEmptyFiltersBtn">Reset Filters</button>
        </div>
      `;
      const resetBtn = document.getElementById('resetEmptyFiltersBtn');
      if (resetBtn) resetBtn.addEventListener('click', resetFilters);
      return running.length;
    }

    running.forEach((movie) => nowShowingGrid.appendChild(createMovieCard(movie)));
    return running.length;
  }

  function renderPopularMovies() {
    const popular = movies
      .filter((m) => m.isPopular)
      .sort((a, b) => (a.popularityRank || 99) - (b.popularityRank || 99));

    popularGrid.innerHTML = '';
    popular.forEach((movie) => popularGrid.appendChild(createMovieCard(movie, { showRank: true })));
  }

  function renderRecentlyReleasedMovies() {
    if (!recentlyReleasedGrid) return;
    const recent = movies
      .filter((m) => m.status === 'now_showing' && m.isRecentlyReleased && matchesFilters(m))
      .sort((a, b) => String(b.releaseDate || '').localeCompare(String(a.releaseDate || '')));

    recentlyReleasedGrid.innerHTML = '';
    if (!recent.length) {
      recentlyReleasedGrid.innerHTML = `
        <div class="empty-state">
          <h3>No recently released movies match these filters</h3>
          <p>Reset filters to view all recent theatrical releases.</p>
        </div>
      `;
      return;
    }

    recent.forEach((movie) => recentlyReleasedGrid.appendChild(createMovieCard(movie)));
  }

  function renderUpcomingMovies() {
    const upcoming = movies.filter((m) => m.status === 'upcoming' && matchesFilters(m));
    upcomingGrid.innerHTML = '';

    if (!upcoming.length) {
      upcomingGrid.innerHTML = `
        <div class="empty-state">
          <h3>No upcoming movies match these filters</h3>
          <p>Reset filters to see all upcoming releases.</p>
        </div>
      `;
      return upcoming.length;
    }

    upcoming.forEach((movie) => upcomingGrid.appendChild(createMovieCard(movie, { isUpcoming: true })));
    return upcoming.length;
  }

  function renderRecentlyViewed() {
    if (!recentlyViewedSection || !recentlyViewedGrid) return;
    const ids = readJsonArray(RECENT_STORAGE_KEY);
    const matched = ids.map((id) => movies.find((m) => m.id === id)).filter(Boolean).slice(0, 4);

    if (!matched.length) {
      recentlyViewedSection.hidden = true;
      return;
    }
    recentlyViewedSection.hidden = false;
    recentlyViewedGrid.innerHTML = '';
    matched.forEach((m) =>
      recentlyViewedGrid.appendChild(createMovieCard(m, { isUpcoming: m.status === 'upcoming' }))
    );
  }

  function renderFilteredSections() {
    const nowCount = renderNowShowing();
    renderRecentlyReleasedMovies();
    const upCount = renderUpcomingMovies();
    const total = nowCount + upCount;
    resultsCountEl.textContent = `Showing ${total} ${total === 1 ? 'movie' : 'movies'} (${nowCount} running, ${upCount} upcoming)`;
  }

  function resetFilters() {
    searchQuery = '';
    selectedGenre = 'All';
    selectedLanguage = 'All';
    searchInputEl.value = '';
    languageSelectEl.value = 'All';
    if (searchSuggestionsEl) searchSuggestionsEl.hidden = true;
    buildGenreChips();
    renderFilteredSections();
  }

  function buildUpcomingDates(count = 4) {
    const dates = [];
    const now = new Date();
    for (let i = 0; i < count; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = i === 0
        ? `Today (${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})`
        : i === 1
        ? `Tomorrow (${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})`
        : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
      dates.push({ iso, label });
    }
    return dates;
  }

  function getTheatresForCity(city) {
    if (liveTheatresByCity && liveTheatresByCity[city] && liveTheatresByCity[city].length) {
      return liveTheatresByCity[city];
    }
    const theatresMap = window.MOVIE_MAGIC_DEMO_THEATRES || {};
    return theatresMap[city] || [];
  }

  function renderTheatresDirectory() {
    if (!theatresGridEl) return;
    const city = ui ? ui.getSelectedCity() : 'Hyderabad';
    if (theatresCityHeadingEl) theatresCityHeadingEl.textContent = city;

    const list = getTheatresForCity(city);
    theatresGridEl.innerHTML = '';

    if (!list.length) {
      theatresGridEl.innerHTML = `
        <div class="empty-state">
          <h3>No theatres listed for ${escapeHtml(city)}</h3>
          <p>Switch your city in the top navigation bar to explore cinemas.</p>
        </div>
      `;
      return;
    }

    const defaultMovie = movies.find((m) => m.status === 'now_showing') || movies[0];
    const todayIso = buildUpcomingDates(1)[0].iso;

    list.forEach((theatre) => {
      const card = document.createElement('article');
      card.className = 'theatre-card';
      const slots = Array.isArray(theatre.showtimes) ? theatre.showtimes : [];
      card.innerHTML = `
        <div class="theatre-card-head">
          <div>
            <h3 class="theatre-name">${escapeHtml(theatre.name)}</h3>
            <p class="theatre-sub">${escapeHtml(theatre.area)} &bull; ${escapeHtml(theatre.screenName)}</p>
          </div>
          <span class="theatre-city-pill">${escapeHtml(city)}</span>
        </div>
        <div class="theatre-slots">
          ${slots.map((slot) => `<button type="button" class="theatre-slot-chip" data-slot="${escapeHtml(slot)}">${escapeHtml(slot)}</button>`).join('')}
        </div>
      `;

      card.querySelectorAll('.theatre-slot-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!defaultMovie) return;
          openMovieModal(defaultMovie, true, {
            theatreId: theatre.id,
            date: todayIso,
            showtime: btn.getAttribute('data-slot')
          });
        });
      });

      theatresGridEl.appendChild(card);
    });
  }

  function renderModalShowtimePills(showtimes) {
    if (!modalShowtimePills) return;
    modalShowtimePills.innerHTML = '';
    const list = showtimes && showtimes.length ? showtimes : ['10:30 AM', '01:45 PM', '05:15 PM', '08:45 PM'];
    if (!list.includes(activeModalBooking.showtime)) {
      activeModalBooking.showtime = list[0];
    }

    list.forEach((slot) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `modal-showtime-pill ${slot === activeModalBooking.showtime ? 'active' : ''}`;
      btn.textContent = slot;
      btn.setAttribute('aria-pressed', String(slot === activeModalBooking.showtime));
      btn.addEventListener('click', () => {
        activeModalBooking.showtime = slot;
        renderModalShowtimePills(list);
      });
      modalShowtimePills.appendChild(btn);
    });
  }

  function setupModalBookingSelector(movie, prefill = {}) {
    const selectedCity = ui ? ui.getSelectedCity() : 'Hyderabad';
    const cityTheatres = getTheatresForCity(selectedCity).length
      ? getTheatresForCity(selectedCity)
      : [
          {
            id: 'tht-hyd-01',
            name: 'Movie Magic Multiplex',
            area: selectedCity,
            screenName: 'Audi 01',
            showtimes: ['10:30 AM', '01:45 PM', '05:15 PM', '08:45 PM']
          }
        ];

    const dates = buildUpcomingDates(4);
    const chosenTheatre =
      cityTheatres.find((t) => t.id === prefill.theatreId) || cityTheatres[0];

    activeModalBooking = {
      movie,
      city: selectedCity,
      theatre: chosenTheatre,
      date: prefill.date || dates[0].iso,
      showtime:
        prefill.showtime ||
        (chosenTheatre.showtimes && chosenTheatre.showtimes[0]) ||
        '10:30 AM'
    };

    if (modalCityBadge) modalCityBadge.textContent = selectedCity;

    if (modalTheatreSelect) {
      modalTheatreSelect.innerHTML = '';
      cityTheatres.forEach((t) => {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = `${t.name} (${t.screenName})`;
        modalTheatreSelect.appendChild(opt);
      });
      modalTheatreSelect.value = activeModalBooking.theatre.id;
      modalTheatreSelect.onchange = (e) => {
        const next = cityTheatres.find((t) => t.id === e.target.value);
        if (!next) return;
        activeModalBooking.theatre = next;
        renderModalShowtimePills(next.showtimes);
      };
    }

    if (modalDateSelect) {
      modalDateSelect.innerHTML = '';
      dates.forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d.iso;
        opt.textContent = d.label;
        modalDateSelect.appendChild(opt);
      });
      modalDateSelect.value = activeModalBooking.date;
      modalDateSelect.onchange = (e) => {
        activeModalBooking.date = e.target.value;
      };
    }

    renderModalShowtimePills(activeModalBooking.theatre.showtimes);
  }

  function navigateToSeatSelection() {
    const { movie, city, theatre, date, showtime } = activeModalBooking;
    if (!movie || !theatre) return;

    try {
      sessionStorage.setItem(
        'movieMagic_bookingContext',
        JSON.stringify({
          movieId: movie.id,
          city,
          theatreId: theatre.id,
          date,
          showtime
        })
      );
    } catch {
      // Ignore storage failures
    }

    const params = new URLSearchParams({
      movieId: movie.id,
      city,
      theatreId: theatre.id,
      date,
      showtime
    });

    closeMovieModal();
    window.location.href = `seats.html?${params.toString()}`;
  }

  function extractYouTubeVideoId(url) {
    if (!url) return null;
    const match = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/.exec(url);
    return match ? match[1] : null;
  }

  function openTrailerModal(movie) {
    if (!trailerModalBackdrop || !movie) return;
    activeTrailerMovie = movie;
    trailerModalTitle.textContent = `${movie.title} — Official Trailer`;
    trailerModalMeta.textContent = `${movie.language} • ${movie.duration} • ${movie.format}`;

    const ytId = extractYouTubeVideoId(movie.trailerUrl);
    if (ytId) {
      trailerEmbedContainer.innerHTML = `
        <iframe class="trailer-embed-frame" src="https://www.youtube.com/embed/${ytId}?autoplay=0&rel=0" title="${escapeHtml(movie.title)} trailer" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
      `;
    } else {
      trailerEmbedContainer.innerHTML = `
        <div class="trailer-stage">
          <div class="trailer-play-badge" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="8 5 19 12 8 19 8 5" />
            </svg>
          </div>
          <h3 style="margin-bottom:8px;">${escapeHtml(movie.title)} (${escapeHtml(movie.format)})</h3>
          <p class="trailer-stage-label">${escapeHtml(movie.description)}</p>
          <p style="margin-top:12px;font-size:0.82rem;color:var(--color-primary);">
            ${movie.trailerUrl ? 'Official YouTube trailer link ready below.' : 'Trailer URL not yet linked by admin.'}
          </p>
        </div>
      `;
    }

    if (movie.trailerUrl) {
      trailerExternalLink.href = movie.trailerUrl;
      trailerExternalLink.hidden = false;
    } else {
      trailerExternalLink.hidden = true;
    }

    trailerBookNowBtn.hidden = movie.status === 'upcoming';
    trailerBookNowBtn.onclick = () => {
      closeTrailerModal();
      openMovieModal(movie, true);
    };

    trailerModalBackdrop.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeTrailerModal() {
    if (!trailerModalBackdrop) return;
    trailerModalBackdrop.classList.remove('open');
    trailerEmbedContainer.innerHTML = '';
    document.body.style.overflow = '';
  }

  function openMovieModal(movie, fromBookAction, prefill = {}) {
    activeModalMovie = movie;
    recordRecentlyViewed(movie.id);

    modalTitle.textContent = movie.title;
    applyPosterWithFallback(modalPosterImg, movie.poster, movie.fallbackPoster);
    modalPosterImg.alt = `${movie.title} poster`;

    const ratingStr = isNumericRating(movie.rating) ? `★ ${movie.rating}/10` : movie.rating || 'Not Rated';
    modalMeta.innerHTML = `
      <span>${escapeHtml(movie.genres.join(', '))}</span>
      <span>&bull;</span>
      <span>${escapeHtml(movie.language)}</span>
      <span>&bull;</span>
      <span>${escapeHtml(movie.duration)}</span>
      <span>&bull;</span>
      <span>${escapeHtml(ratingStr)}</span>
      <span>&bull;</span>
      <span>Release: ${escapeHtml(formatDate(movie.releaseDate))}</span>
    `;
    modalDesc.textContent = movie.description;
    const directorPart = movie.director ? `Directed by: ${movie.director} | ` : '';
    modalCast.textContent = `${directorPart}Starring: ${movie.cast.join(', ')}`;

    const isBookable = movie.status !== 'upcoming';
    if (modalBookingPanel) {
      modalBookingPanel.hidden = !isBookable;
    }

    if (modalFooterNote) {
      modalFooterNote.textContent = isBookable
        ? 'Select a theatre, date & showtime to pick seats'
        : 'Upcoming Release — Set a reminder on the card to get notified';
    }

    if (modalOpenTrailerBtn) {
      modalOpenTrailerBtn.onclick = () => {
        closeMovieModal();
        openTrailerModal(movie);
      };
    }

    modalBookBtn.style.display = isBookable ? 'inline-flex' : 'none';
    if (isBookable) {
      setupModalBookingSelector(movie, prefill);
      modalBookBtn.onclick = navigateToSeatSelection;
    }

    modalBackdrop.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeMovieModal() {
    modalBackdrop.classList.remove('open');
    document.body.style.overflow = '';
  }

  /* ========================================================================
     Customer Auth, Forgot Password & Profile / Bookings
     ======================================================================== */
  function updateAuthButtons() {
    const user = apiClient ? apiClient.getCurrentUser() : null;
    const isSignedIn = Boolean(user && apiClient.getToken());
    if (desktopAuthBtn) {
      desktopAuthBtn.textContent = isSignedIn ? `${(user.fullName || 'Account').split(' ')[0]} • Profile` : 'Login';
    }
    if (mobileAuthBtn) {
      mobileAuthBtn.textContent = isSignedIn ? `${user.fullName || 'My Account'} (Profile)` : 'Login / Register';
    }
  }

  function setAuthMode(mode) {
    authMode = mode;
    const isRegister = mode === 'register';
    const isForgot = mode === 'forgot';
    const isReset = mode === 'reset';

    if (authModalTitle) {
      authModalTitle.textContent = isRegister
        ? 'Create MOVIE MAGIC Account'
        : isForgot || isReset
        ? 'Reset Your Password'
        : 'Sign In to MOVIE MAGIC';
    }
    if (authFullNameGroup) authFullNameGroup.hidden = !isRegister;
    if (authFullNameInput) authFullNameInput.required = isRegister;
    if (authResetTokenGroup) authResetTokenGroup.hidden = !isReset;
    if (authResetTokenInput) authResetTokenInput.required = isReset;
    if (authPasswordGroup) authPasswordGroup.hidden = isForgot;
    if (authPasswordInput) authPasswordInput.required = !isForgot;
    if (authPasswordLabel) authPasswordLabel.textContent = isReset ? 'New Password' : 'Password';

    if (authSubmitBtn) {
      authSubmitBtn.textContent = isRegister
        ? 'Create Account'
        : isForgot
        ? 'Send Reset Code'
        : isReset
        ? 'Confirm New Password'
        : 'Sign In';
    }

    if (authTabLoginBtn) authTabLoginBtn.classList.toggle('active', mode === 'login');
    if (authTabRegisterBtn) authTabRegisterBtn.classList.toggle('active', mode === 'register');
    if (authTabForgotBtn) authTabForgotBtn.classList.toggle('active', isForgot || isReset);

    if (authErrorMsg) {
      authErrorMsg.hidden = true;
      authErrorMsg.textContent = '';
    }
    if (authInfoMsg) {
      authInfoMsg.hidden = true;
      authInfoMsg.textContent = '';
    }
  }

  function openAuthModal(initialMode = 'login') {
    if (!authModalBackdrop) return;
    if (apiClient && apiClient.getToken() && apiClient.getCurrentUser()) {
      openProfileModal('bookings');
      return;
    }
    setAuthMode(initialMode);
    authForm.reset();
    authModalBackdrop.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeAuthModal() {
    if (!authModalBackdrop) return;
    authModalBackdrop.classList.remove('open');
    document.body.style.overflow = '';
  }

  function buildDownloadableTicketHtml(booking) {
    const seats = Array.isArray(booking.seatIds) ? booking.seatIds.join(', ') : '—';
    const snacks = Array.isArray(booking.snackItems) && booking.snackItems.length
      ? booking.snackItems.map((i) => `${i.snackName || i.name} x${i.quantity}`).join(', ')
      : 'None';
    return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>MOVIE MAGIC Ticket - ${escapeHtml(booking.bookingDraftId)}</title>
<style>body{font-family:system-ui,sans-serif;background:#080808;color:#fff;padding:32px;}
.card{max-width:560px;margin:0 auto;background:#141414;border:2px solid #FFD600;border-radius:16px;padding:28px;}
.brand{color:#FFD600;font-weight:800;font-size:22px;letter-spacing:1px;margin-bottom:16px;}
.row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #333;}
.lbl{color:#BDBDBD;font-size:13px;} .val{font-weight:700;}
</style></head><body>
<div class="card">
<div class="brand">MOVIE MAGIC • OFFICIAL E-TICKET</div>
<div class="row"><span class="lbl">Booking Ref</span><span class="val">${escapeHtml(booking.bookingDraftId)}</span></div>
<div class="row"><span class="lbl">Status</span><span class="val">${escapeHtml(booking.status)}</span></div>
<div class="row"><span class="lbl">Movie</span><span class="val">${escapeHtml(booking.movieTitle || booking.movieId)}</span></div>
<div class="row"><span class="lbl">Theatre</span><span class="val">${escapeHtml(booking.theatreName || booking.theatreId)}</span></div>
<div class="row"><span class="lbl">Date & Time</span><span class="val">${escapeHtml(booking.date)} • ${escapeHtml(booking.showtime)}</span></div>
<div class="row"><span class="lbl">Seats</span><span class="val">${escapeHtml(seats)}</span></div>
<div class="row"><span class="lbl">Snacks</span><span class="val">${escapeHtml(snacks)}</span></div>
<div class="row"><span class="lbl">Total Paid</span><span class="val">₹${Number(booking.totalAmount || 0).toLocaleString('en-IN')}</span></div>
<p style="margin-top:18px;color:#BDBDBD;font-size:12px;">Present this booking reference at the theatre entry gate.</p>
</div></body></html>`;
  }

  function downloadBookingTicket(booking) {
    const html = buildDownloadableTicketHtml(booking);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MovieMagic-Ticket-${booking.bookingDraftId}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify(`Downloaded ticket ${booking.bookingDraftId}.`);
  }

  async function renderProfileBookings() {
    if (!profilePaneBookings) return;
    profilePaneBookings.innerHTML = '<div class="skeleton-box" style="height:86px;"></div>';

    let bookings = [];
    if (backendOnline && apiClient && apiClient.getToken()) {
      try {
        bookings = await apiClient.fetchMyBookings();
      } catch {
        bookings = readJsonArray(LOCAL_BOOKINGS_KEY);
      }
    } else {
      bookings = readJsonArray(LOCAL_BOOKINGS_KEY);
    }

    if (!bookings.length) {
      profilePaneBookings.innerHTML = `
        <div class="empty-state">
          <h3>No bookings found yet</h3>
          <p>Confirmed tickets and active reservations appear here automatically.</p>
        </div>
      `;
      return;
    }

    profilePaneBookings.innerHTML = '';
    bookings.forEach((b) => {
      const movieObj = movies.find((m) => m.id === b.movieId);
      const movieTitle = b.movieTitle || (movieObj ? movieObj.title : b.movieId);
      const enriched = { ...b, movieTitle };
      const card = document.createElement('div');
      card.className = 'booking-history-card';
      const seatsText = Array.isArray(b.seatIds) ? b.seatIds.join(', ') : '';
      const canCancel = b.status === 'CONFIRMED' || b.status === 'PENDING';

      card.innerHTML = `
        <div class="booking-history-head">
          <div>
            <strong>${escapeHtml(movieTitle)}</strong>
            <div style="font-size:0.8rem;color:var(--color-text-muted);">
              Ref: ${escapeHtml(b.bookingDraftId)} &bull; ${escapeHtml(b.date)} ${escapeHtml(b.showtime)}
            </div>
          </div>
          <span class="booking-status-badge ${escapeHtml(b.status)}">${escapeHtml(b.status)}</span>
        </div>
        <div style="font-size:0.84rem;color:var(--color-text-muted);">
          Seats: <strong style="color:#fff;">${escapeHtml(seatsText)}</strong> &bull;
          Total: <strong style="color:var(--color-primary);">₹${Number(b.totalAmount || 0).toLocaleString('en-IN')}</strong>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
          ${b.status === 'CONFIRMED' ? '<button type="button" class="btn btn-primary btn-sm" data-act="download">Download Ticket</button>' : ''}
          ${canCancel ? '<button type="button" class="btn btn-danger-outline btn-sm" data-act="cancel">Cancel Booking</button>' : ''}
        </div>
      `;

      const dlBtn = card.querySelector('[data-act="download"]');
      if (dlBtn) dlBtn.addEventListener('click', () => downloadBookingTicket(enriched));

      const cancelBtn = card.querySelector('[data-act="cancel"]');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', async () => {
          if (!window.confirm(`Cancel booking ${b.bookingDraftId}? Seats will be released.`)) return;
          try {
            await apiClient.cancelBooking(b.bookingDraftId, 'Customer requested cancellation');
            notify(`Booking ${b.bookingDraftId} cancelled.`);
            renderProfileBookings();
          } catch (err) {
            notify(err.message || 'Could not cancel booking.');
          }
        });
      }

      profilePaneBookings.appendChild(card);
    });
  }

  function renderProfileWatchlist() {
    if (!profilePaneWatchlist) return;
    const ids = getWatchlist();
    const saved = ids.map((id) => movies.find((m) => m.id === id)).filter(Boolean);
    profilePaneWatchlist.innerHTML = '';
    if (!saved.length) {
      profilePaneWatchlist.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h3>Your watchlist is empty</h3>
          <p>Tap the heart icon on any movie card to save it here.</p>
        </div>
      `;
      return;
    }
    saved.forEach((m) =>
      profilePaneWatchlist.appendChild(createMovieCard(m, { isUpcoming: m.status === 'upcoming' }))
    );
  }

  function switchProfileTab(tab) {
    profileTabBookings.classList.toggle('active', tab === 'bookings');
    profileTabWatchlist.classList.toggle('active', tab === 'watchlist');
    profileTabSettings.classList.toggle('active', tab === 'settings');
    profilePaneBookings.hidden = tab !== 'bookings';
    profilePaneWatchlist.hidden = tab !== 'watchlist';
    profilePaneSettings.hidden = tab !== 'settings';

    if (tab === 'bookings') renderProfileBookings();
    if (tab === 'watchlist') renderProfileWatchlist();
    if (tab === 'settings') {
      const user = apiClient ? apiClient.getCurrentUser() : null;
      if (profileNameInput) profileNameInput.value = (user && user.fullName) || '';
      if (profileEmailInput) profileEmailInput.value = (user && user.email) || '';
    }
  }

  function openProfileModal(initialTab = 'bookings') {
    if (!profileModalBackdrop) return;
    switchProfileTab(initialTab);
    profileModalBackdrop.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeProfileModal() {
    if (!profileModalBackdrop) return;
    profileModalBackdrop.classList.remove('open');
    document.body.style.overflow = '';
  }

  function bindAuthEvents() {
    updateAuthButtons();
    updateWatchlistBadge();

    if (desktopAuthBtn) desktopAuthBtn.addEventListener('click', () => openAuthModal('login'));
    if (mobileAuthBtn) mobileAuthBtn.addEventListener('click', () => openAuthModal('login'));
    if (footerLoginLink) {
      footerLoginLink.addEventListener('click', (e) => {
        e.preventDefault();
        openAuthModal('login');
      });
    }

    const openBookingsHandler = (e) => {
      e.preventDefault();
      if (apiClient && apiClient.getToken() && apiClient.getCurrentUser()) {
        openProfileModal('bookings');
      } else {
        openAuthModal('login');
        notify('Please sign in to view your bookings and profile.');
      }
    };
    if (navMyBookingsLink) navMyBookingsLink.addEventListener('click', openBookingsHandler);
    if (mobileMyBookingsLink) mobileMyBookingsLink.addEventListener('click', openBookingsHandler);
    if (footerBookingsLink) footerBookingsLink.addEventListener('click', openBookingsHandler);

    if (watchlistNavBtn) {
      watchlistNavBtn.addEventListener('click', () => openProfileModal('watchlist'));
    }

    if (authModalCloseBtn) authModalCloseBtn.addEventListener('click', closeAuthModal);
    if (authTabLoginBtn) authTabLoginBtn.addEventListener('click', () => setAuthMode('login'));
    if (authTabRegisterBtn) authTabRegisterBtn.addEventListener('click', () => setAuthMode('register'));
    if (authTabForgotBtn) authTabForgotBtn.addEventListener('click', () => setAuthMode('forgot'));

    if (authModalBackdrop) {
      authModalBackdrop.addEventListener('click', (e) => {
        if (e.target === authModalBackdrop) closeAuthModal();
      });
    }

    if (authForm && apiClient) {
      authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (authErrorMsg) authErrorMsg.hidden = true;
        if (authInfoMsg) authInfoMsg.hidden = true;

        const email = authEmailInput.value.trim();
        const password = authPasswordInput.value;
        const fullName = authFullNameInput ? authFullNameInput.value.trim() : '';
        const resetToken = authResetTokenInput ? authResetTokenInput.value.trim() : '';

        authSubmitBtn.disabled = true;
        try {
          if (authMode === 'forgot') {
            const res = await apiClient.forgotPassword(email);
            setAuthMode('reset');
            authEmailInput.value = email;
            if (authInfoMsg) {
              authInfoMsg.textContent = res.resetTokenPreview
                ? `Reset code generated (local dev): ${res.resetTokenPreview}`
                : res.message || 'Check your email/notification for the reset code.';
              authInfoMsg.hidden = false;
            }
          } else if (authMode === 'reset') {
            await apiClient.resetPassword(email, resetToken, password);
            notify('Password updated! You can now sign in.');
            setAuthMode('login');
            authEmailInput.value = email;
          } else {
            const res =
              authMode === 'register'
                ? await apiClient.register(fullName, email, password)
                : await apiClient.login(email, password);
            updateAuthButtons();
            closeAuthModal();
            notify(`Welcome to MOVIE MAGIC, ${res.user.fullName}!`);
          }
        } catch (err) {
          if (authErrorMsg) {
            authErrorMsg.textContent = err.message || 'Authentication failed. Ensure Python Flask backend is running.';
            authErrorMsg.hidden = false;
          }
        } finally {
          authSubmitBtn.disabled = false;
        }
      });
    }

    if (profileModalCloseBtn) profileModalCloseBtn.addEventListener('click', closeProfileModal);
    if (profileModalBackdrop) {
      profileModalBackdrop.addEventListener('click', (e) => {
        if (e.target === profileModalBackdrop) closeProfileModal();
      });
    }
    if (profileTabBookings) profileTabBookings.addEventListener('click', () => switchProfileTab('bookings'));
    if (profileTabWatchlist) profileTabWatchlist.addEventListener('click', () => switchProfileTab('watchlist'));
    if (profileTabSettings) profileTabSettings.addEventListener('click', () => switchProfileTab('settings'));

    if (profileUpdateForm && apiClient) {
      profileUpdateForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await apiClient.updateMe({ fullName: profileNameInput.value.trim() });
          updateAuthButtons();
          notify('Profile updated.');
        } catch (err) {
          notify(err.message || 'Could not update profile.');
        }
      });
    }

    if (profilePasswordForm && apiClient) {
      profilePasswordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await apiClient.changePassword(profileCurrentPwd.value, profileNewPwd.value);
          profilePasswordForm.reset();
          notify('Password changed successfully.');
        } catch (err) {
          notify(err.message || 'Could not change password.');
        }
      });
    }

    if (profileSignOutBtn && apiClient) {
      profileSignOutBtn.addEventListener('click', () => {
        apiClient.logout();
        updateAuthButtons();
        closeProfileModal();
        notify('Signed out of MOVIE MAGIC.');
      });
    }
  }

  function bindEvents() {
    if (heroPrevBtn) {
      heroPrevBtn.addEventListener('click', () => {
        renderHero(activeHeroIndex - 1);
        restartHeroTimer();
      });
    }
    if (heroNextBtn) {
      heroNextBtn.addEventListener('click', () => {
        renderHero(activeHeroIndex + 1);
        restartHeroTimer();
      });
    }

    searchInputEl.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderSearchSuggestions(searchQuery);
      renderFilteredSections();
    });

    document.addEventListener('click', (e) => {
      if (searchSuggestionsEl && !searchSuggestionsEl.contains(e.target) && e.target !== searchInputEl) {
        searchSuggestionsEl.hidden = true;
      }
    });

    languageSelectEl.addEventListener('change', (e) => {
      selectedLanguage = e.target.value;
      renderFilteredSections();
    });

    clearFiltersBtn.addEventListener('click', resetFilters);
    if (clearRecentlyViewedBtn) {
      clearRecentlyViewedBtn.addEventListener('click', () => {
        writeJsonArray(RECENT_STORAGE_KEY, []);
        renderRecentlyViewed();
      });
    }

    modalCloseBtn.addEventListener('click', closeMovieModal);
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeMovieModal();
    });

    if (trailerModalCloseBtn) trailerModalCloseBtn.addEventListener('click', closeTrailerModal);
    if (trailerModalBackdrop) {
      trailerModalBackdrop.addEventListener('click', (e) => {
        if (e.target === trailerModalBackdrop) closeTrailerModal();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (modalBackdrop.classList.contains('open')) closeMovieModal();
        if (trailerModalBackdrop && trailerModalBackdrop.classList.contains('open')) closeTrailerModal();
        if (authModalBackdrop && authModalBackdrop.classList.contains('open')) closeAuthModal();
        if (profileModalBackdrop && profileModalBackdrop.classList.contains('open')) closeProfileModal();
      }
    });

    window.addEventListener('moviemagic:citychange', () => {
      renderTheatresDirectory();
    });

    window.addEventListener('storage', (e) => {
      if (store && e.key === store.STORAGE_KEY) {
        refreshMoviesFromStore();
      }
    });

    bindAuthEvents();
  }

  async function syncFromFlaskBackend() {
    if (!apiClient) return;
    const health = await apiClient.checkHealth();
    backendOnline = Boolean(health && health.status === 'UP');

    if (footerBackendDot) footerBackendDot.classList.toggle('is-online', backendOnline);
    if (footerBackendText) {
      footerBackendText.textContent = backendOnline
        ? `Flask + DynamoDB API Online • ${health.databaseMode || 'local'} • ${health.movieCount || 26} Movies`
        : 'Offline Local Catalog Preview (Start Flask Backend for Live Booking)';
    }

    if (!backendOnline) return;

    try {
      const [remoteMovies, remoteTheatres] = await Promise.all([
        apiClient.fetchMovies(),
        apiClient.fetchTheatres()
      ]);

      if (Array.isArray(remoteMovies) && remoteMovies.length > 0 && store) {
        store.saveMovies(remoteMovies);
        refreshMoviesFromStore();
      }

      if (Array.isArray(remoteTheatres) && remoteTheatres.length > 0) {
        const grouped = {};
        remoteTheatres.forEach((t) => {
          if (!t || !t.city) return;
          if (!grouped[t.city]) grouped[t.city] = [];
          grouped[t.city].push(t);
        });
        liveTheatresByCity = grouped;
        renderTheatresDirectory();
      }
    } catch {
      // Keep local fallback smoothly
    }
  }

  function refreshMoviesFromStore() {
    if (!store) return;
    movies = store.getMovies();
    featuredMovies = movies.filter((m) => m.isFeatured);
    if (!featuredMovies.length && movies.length) {
      featuredMovies = [movies[0]];
    }
    renderHero(0);
    buildGenreChips();
    buildLanguageFilter();
    renderPopularMovies();
    renderFilteredSections();
    renderRecentlyViewed();
    renderTheatresDirectory();
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!featuredMovies.length && movies.length) {
      featuredMovies = [movies[0]];
    }
    renderHero(0);
    restartHeroTimer();
    buildGenreChips();
    buildLanguageFilter();
    renderPopularMovies();
    renderFilteredSections();
    renderRecentlyViewed();
    renderTheatresDirectory();
    bindEvents();
    syncFromFlaskBackend();
  });
})();
