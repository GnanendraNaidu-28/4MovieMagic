/**
 * MOVIE MAGIC - Admin Console Controller (All 14 Modules)
 * ---------------------------------------------------------------------------
 * Strictly enforces ROLE_ADMIN JWT authentication, mandatory first-login
 * password change, real backend analytics, movie/theatre/showtime/snack CRUD,
 * seat hold management, SNS notifications, and downloadable CSV/JSON reports.
 */
(function () {
  const apiClient = window.MovieMagicApiClient;
  const store = window.MovieMagicMovieStore;
  const ui = window.MovieMagicUI;

  let backendOnline = false;
  let activeModule = 'overview';
  let editingMovieId = null;
  let pendingDeleteAction = null;

  let cachedMovies = store ? store.getMovies() : [];
  let cachedTheatres = [];
  let cachedShowtimes = [];
  let cachedBookings = [];
  let cachedCustomers = [];
  let cachedSnacks = [];
  let cachedAnalytics = null;
  let cachedNotifications = [];
  let cachedAuditLogs = [];
  let cachedSettings = {};

  const MODULE_META = {
    overview: ['Dashboard Overview', 'Real-time MOVIE MAGIC operations, KPIs, and audit stream'],
    movies: ['Movie Management', 'Add, edit, upload posters, update trailers & sync catalog'],
    theatres: ['Theatre Management', 'Manage multiplexes across 5 supported cities'],
    showtimes: ['Showtime Management', 'Schedule showtimes and seat tier pricing'],
    bookings: ['Booking Management', 'Inspect bookings, seats, snacks, and manage statuses'],
    customers: ['Customer Management', 'Registered customer accounts and booking spend'],
    seats: ['Seat Management', 'Live seat availability inspection and hold release'],
    snacks: ['Snacks Management', 'Manage 23+ cinema food & beverage items'],
    analytics: ['Revenue Analytics', 'Backend-computed movie, theatre, and monthly trends'],
    reports: ['Operational Reports', 'Export CSV & JSON reports from live backend data'],
    notifications: ['Notifications', 'Amazon SNS topic delivery log and admin alerts'],
    profile: ['Admin Profile', 'Administrator identity and BCrypt password update'],
    settings: ['Platform Settings', 'Convenience fees, hold TTL, cancellation policy, and AWS status']
  };

  // DOM Elements
  const sidebar = document.getElementById('adminSidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const adminMenuToggle = document.getElementById('adminMenuToggle');
  const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
  const navModuleBtns = document.querySelectorAll('[data-module]');
  const topbarModuleTitle = document.getElementById('topbarModuleTitle');
  const topbarModuleSubtitle = document.getElementById('topbarModuleSubtitle');
  const adminBackendBadge = document.getElementById('adminBackendBadge');
  const adminBackendBadgeText = document.getElementById('adminBackendBadgeText');
  const adminIdentityPill = document.getElementById('adminIdentityPill');
  const adminIdentityText = document.getElementById('adminIdentityText');
  const topbarRefreshBtn = document.getElementById('topbarRefreshBtn');
  const adminLogoutBtn = document.getElementById('adminLogoutBtn');

  const adminAuthGate = document.getElementById('adminAuthGate');
  const adminWorkspace = document.getElementById('adminWorkspace');
  const adminLoginForm = document.getElementById('adminLoginForm');
  const adminLoginUsername = document.getElementById('adminLoginUsername');
  const adminLoginPassword = document.getElementById('adminLoginPassword');
  const adminLoginError = document.getElementById('adminLoginError');
  const adminLoginSubmitBtn = document.getElementById('adminLoginSubmitBtn');

  const forcePasswordModal = document.getElementById('forcePasswordModal');
  const forcePasswordForm = document.getElementById('forcePasswordForm');
  const forceCurrentPwd = document.getElementById('forceCurrentPwd');
  const forceNewPwd = document.getElementById('forceNewPwd');
  const forceConfirmPwd = document.getElementById('forceConfirmPwd');
  const forcePwdError = document.getElementById('forcePwdError');
  const forcePwdSubmitBtn = document.getElementById('forcePwdSubmitBtn');

  const deleteModalBackdrop = document.getElementById('deleteModalBackdrop');
  const deleteModalMessage = document.getElementById('deleteModalMessage');
  const deleteModalCloseBtn = document.getElementById('deleteModalCloseBtn');
  const deleteCancelBtn = document.getElementById('deleteCancelBtn');
  const deleteConfirmBtn = document.getElementById('deleteConfirmBtn');

  const logoutModalBackdrop = document.getElementById('logoutModalBackdrop');
  const logoutModalCloseBtn = document.getElementById('logoutModalCloseBtn');
  const logoutStayBtn = document.getElementById('logoutStayBtn');
  const logoutConfirmBtn = document.getElementById('logoutConfirmBtn');

  function notify(msg) {
    if (ui && typeof ui.showToast === 'function') ui.showToast(msg);
  }

  function esc(val) {
    return ui ? ui.escapeHtml(val) : String(val ?? '');
  }

  function fmtInr(val) {
    return `₹${Number(val || 0).toLocaleString('en-IN')}`;
  }

  function openSidebar() {
    sidebar.classList.add('open');
    sidebarOverlay.classList.add('open');
    adminMenuToggle.setAttribute('aria-expanded', 'true');
  }

  function closeSidebar() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('open');
    adminMenuToggle.setAttribute('aria-expanded', 'false');
  }

  function switchModule(modName) {
    activeModule = modName;
    navModuleBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-module') === modName);
    });
    document.querySelectorAll('.admin-module').forEach((sec) => {
      sec.hidden = sec.id !== `module-${modName}`;
    });
    const meta = MODULE_META[modName] || ['Admin Console', ''];
    topbarModuleTitle.textContent = meta[0];
    topbarModuleSubtitle.textContent = meta[1];
    closeSidebar();

    if (modName === 'analytics') renderAnalyticsModule();
    if (modName === 'profile') renderProfileModule();
    if (modName === 'settings') renderSettingsModule();
  }

  async function checkBackendHealth() {
    if (!apiClient) return false;
    const h = await apiClient.checkHealth();
    backendOnline = Boolean(h && h.status === 'UP');
    adminBackendBadge.classList.toggle('is-online', backendOnline);
    adminBackendBadgeText.textContent = backendOnline
      ? `API Online • ${h.databaseMode || 'local'}`
      : 'Backend Offline';
    return backendOnline;
  }

  function updateAuthVisibility() {
    const user = apiClient ? apiClient.getCurrentUser() : null;
    const authedAdmin = Boolean(apiClient && apiClient.isAdmin());
    adminAuthGate.hidden = authedAdmin;
    adminWorkspace.hidden = !authedAdmin;

    if (authedAdmin && user) {
      adminIdentityPill.hidden = false;
      adminIdentityText.textContent = `${user.username || user.email} (${user.role})`;
      if (user.mustChangePassword) {
        forcePasswordModal.classList.add('open');
      } else {
        forcePasswordModal.classList.remove('open');
        loadAllAdminData();
      }
    } else {
      adminIdentityPill.hidden = true;
    }
  }

  async function loadAllAdminData() {
    await checkBackendHealth();
    if (!backendOnline || !apiClient || !apiClient.isAdmin()) return;

    try {
      const [
        dash,
        moviesList,
        theatresList,
        showtimesList,
        bookingsList,
        customersList,
        snacksList,
        analyticsData,
        notifList,
        auditList,
        settingsData
      ] = await Promise.all([
        apiClient.fetchAdminDashboard(),
        apiClient.fetchMovies(),
        apiClient.fetchTheatres(),
        apiClient.fetchShowtimes(),
        apiClient.fetchAdminBookings(),
        apiClient.fetchAdminCustomers(),
        apiClient.fetchSnacks(),
        apiClient.fetchAdminAnalytics(),
        apiClient.fetchAdminNotifications(),
        apiClient.fetchAdminAuditLogs(),
        apiClient.fetchAdminSettings()
      ]);

      cachedMovies = moviesList || [];
      if (store && cachedMovies.length) store.saveMovies(cachedMovies);
      cachedTheatres = theatresList || [];
      cachedShowtimes = showtimesList || [];
      cachedBookings = bookingsList || [];
      cachedCustomers = customersList || [];
      cachedSnacks = snacksList || [];
      cachedAnalytics = analyticsData || {};
      cachedNotifications = notifList || [];
      cachedAuditLogs = auditList || [];
      cachedSettings = settingsData || {};

      renderOverviewModule(dash);
      renderMoviesModule();
      renderTheatresModule();
      renderShowtimesModule();
      renderBookingsModule();
      renderCustomersModule();
      populateSeatMgmtSelects();
      renderSnacksModule();
      renderAnalyticsModule();
      renderNotificationsModule();
      renderProfileModule();
      renderSettingsModule();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        if (err.code === 'PASSWORD_CHANGE_REQUIRED') {
          forcePasswordModal.classList.add('open');
        } else {
          apiClient.logout();
          updateAuthVisibility();
          notify(err.message || 'Admin authentication expired. Please sign in again.');
        }
      } else {
        notify(err.message || 'Failed to load admin dashboard data.');
      }
    }
  }

  /* ========================================================================
     1. Dashboard Overview
     ======================================================================== */
  function renderOverviewModule(dash = {}) {
    document.getElementById('kpiTotalMovies').textContent = String(dash.totalMovies ?? cachedMovies.length);
    document.getElementById('kpiMoviesBreakdown').textContent = `${dash.nowShowingMovies ?? 0} showing • ${dash.upcomingMovies ?? 0} upcoming`;
    document.getElementById('kpiTotalCustomers').textContent = String(dash.totalCustomers ?? cachedCustomers.length);
    document.getElementById('kpiTotalBookings').textContent = String(dash.totalBookings ?? cachedBookings.length);
    document.getElementById('kpiTodayBookings').textContent = `Today: ${dash.todaysBookings ?? 0} (${dash.confirmedBookings ?? 0} confirmed)`;
    document.getElementById('kpiTotalRevenue').textContent = fmtInr(dash.totalRevenue ?? 0);
    document.getElementById('kpiActiveHolds').textContent = `Active holds: ${dash.activeHolds ?? 0}`;

    const recentBody = document.getElementById('overviewRecentBookingsBody');
    recentBody.innerHTML = '';
    const recent = cachedBookings.slice(0, 6);
    if (!recent.length) {
      recentBody.innerHTML = '<tr><td colspan="5" style="color:var(--color-text-muted);">No bookings recorded yet.</td></tr>';
    } else {
      recent.forEach((b) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><code>${esc(b.bookingDraftId)}</code></td>
          <td>${esc(b.movieTitle || b.movieId)}</td>
          <td>${esc((b.seatIds || []).join(', '))}</td>
          <td><strong>${fmtInr(b.totalAmount)}</strong></td>
          <td><span class="status-pill ${esc(b.status)}">${esc(b.status)}</span></td>
        `;
        recentBody.appendChild(tr);
      });
    }

    const auditBody = document.getElementById('overviewAuditBody');
    auditBody.innerHTML = '';
    const logs = cachedAuditLogs.slice(0, 6);
    if (!logs.length) {
      auditBody.innerHTML = '<tr><td colspan="4" style="color:var(--color-text-muted);">No audit events yet.</td></tr>';
    } else {
      logs.forEach((l) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><strong>${esc(l.action)}</strong></td>
          <td>${esc(l.targetId || '—')}</td>
          <td>${esc(l.actor)}</td>
          <td style="font-size:0.78rem;color:var(--color-text-muted);">${esc(String(l.createdAt || '').slice(0, 19).replace('T', ' '))}</td>
        `;
        auditBody.appendChild(tr);
      });
    }
  }

  /* ========================================================================
     2. Movie Management
     ======================================================================== */
  const movieFormPanel = document.getElementById('movieFormPanel');
  const movieForm = document.getElementById('movieForm');
  const movieFormTitle = document.getElementById('movieFormTitle');
  const movieIdInput = document.getElementById('movieIdInput');
  const movieTitleInput = document.getElementById('movieTitleInput');
  const movieLanguageInput = document.getElementById('movieLanguageInput');
  const movieDurationInput = document.getElementById('movieDurationInput');
  const movieReleaseDateInput = document.getElementById('movieReleaseDateInput');
  const movieStatusInput = document.getElementById('movieStatusInput');
  const movieDirectorInput = document.getElementById('movieDirectorInput');
  const movieRatingInput = document.getElementById('movieRatingInput');
  const movieFormatInput = document.getElementById('movieFormatInput');
  const movieGenreInput = document.getElementById('movieGenreInput');
  const movieCastInput = document.getElementById('movieCastInput');
  const movieTrailerUrlInput = document.getElementById('movieTrailerUrlInput');
  const moviePosterUrlInput = document.getElementById('moviePosterUrlInput');
  const moviePosterFileInput = document.getElementById('moviePosterFileInput');
  const posterPreviewImg = document.getElementById('posterPreviewImg');
  const movieDescriptionInput = document.getElementById('movieDescriptionInput');
  const movieFeaturedInput = document.getElementById('movieFeaturedInput');
  const moviePopularInput = document.getElementById('moviePopularInput');
  const movieRecentInput = document.getElementById('movieRecentInput');

  function openMovieForm(movie = null) {
    editingMovieId = movie ? movie.id : null;
    movieFormTitle.textContent = movie ? `Edit Movie: ${movie.title}` : 'Add New Movie';
    movieIdInput.value = movie ? movie.id : '';
    movieIdInput.disabled = Boolean(movie);
    movieTitleInput.value = movie ? movie.title : '';
    movieLanguageInput.value = movie ? movie.language : 'Hindi';
    movieDurationInput.value = movie ? movie.duration : '2h 30m';
    movieReleaseDateInput.value = movie ? movie.releaseDate : new Date().toISOString().slice(0, 10);
    movieStatusInput.value = movie ? movie.status : 'now_showing';
    movieDirectorInput.value = movie ? movie.director || '' : '';
    movieRatingInput.value = movie ? movie.rating || 'Not Rated' : 'Not Rated';
    movieFormatInput.value = movie ? movie.format || '2D' : '2D';
    movieGenreInput.value = movie ? (movie.genres || []).join(', ') : 'Action, Drama';
    movieCastInput.value = movie ? (movie.cast || []).join(', ') : '';
    movieTrailerUrlInput.value = movie ? movie.trailerUrl || '' : '';
    moviePosterUrlInput.value = movie ? movie.poster || 'images/posters/crimson-horizon.svg' : 'images/posters/crimson-horizon.svg';
    posterPreviewImg.src = moviePosterUrlInput.value;
    movieDescriptionInput.value = movie ? movie.description || '' : '';
    movieFeaturedInput.checked = Boolean(movie && movie.isFeatured);
    moviePopularInput.checked = Boolean(movie && movie.isPopular);
    movieRecentInput.checked = Boolean(movie && movie.isRecentlyReleased);
    movieFormPanel.hidden = false;
    movieFormPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderMoviesModule() {
    const q = (document.getElementById('adminMovieSearch').value || '').trim().toLowerCase();
    const stFilter = document.getElementById('adminMovieStatusFilter').value;
    const langSel = document.getElementById('adminMovieLangFilter');
    const genreSel = document.getElementById('adminMovieGenreFilter');

    const prevLang = langSel.value;
    const prevGenre = genreSel.value;
    const langs = Array.from(new Set(cachedMovies.map((m) => m.language).filter(Boolean))).sort();
    const genres = Array.from(new Set(cachedMovies.flatMap((m) => m.genres || []))).sort();
    langSel.innerHTML = '<option value="all">All Languages</option>' + langs.map((l) => `<option value="${esc(l)}">${esc(l)}</option>`).join('');
    genreSel.innerHTML = '<option value="all">All Genres</option>' + genres.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
    if (langs.includes(prevLang)) langSel.value = prevLang;
    if (genres.includes(prevGenre)) genreSel.value = prevGenre;

    const filtered = cachedMovies.filter((m) => {
      if (stFilter !== 'all' && m.status !== stFilter) return false;
      if (langSel.value !== 'all' && m.language !== langSel.value) return false;
      if (genreSel.value !== 'all' && !(m.genres || []).includes(genreSel.value)) return false;
      if (q) {
        const hay = `${m.id} ${m.title} ${m.language} ${m.director || ''} ${(m.cast || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    document.getElementById('moviesTableCount').textContent = String(filtered.length);
    const tbody = document.getElementById('moviesTableBody');
    tbody.innerHTML = '';

    filtered.forEach((m) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><img class="table-poster-thumb" src="${esc(m.poster || m.fallbackPoster || 'images/posters/crimson-horizon.svg')}" alt="${esc(m.title)}" onerror="this.src='images/posters/crimson-horizon.svg'"></td>
        <td><strong>${esc(m.title)}</strong><div style="font-size:0.76rem;color:var(--color-text-light);">${esc(m.id)} &bull; ${esc(m.duration)}</div></td>
        <td>${esc(m.language)}</td>
        <td>${esc((m.genres || []).join(', '))}</td>
        <td>${esc(m.releaseDate)}</td>
        <td><span class="status-pill ${esc(m.status)}">${m.status === 'upcoming' ? 'Upcoming' : 'Now Showing'}</span></td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" data-act="edit">Edit</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="toggle">${m.status === 'upcoming' ? 'Set Showing' : 'Set Upcoming'}</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-act="del">Delete</button>
          </div>
        </td>
      `;
      tr.querySelector('[data-act="edit"]').addEventListener('click', () => openMovieForm(m));
      tr.querySelector('[data-act="toggle"]').addEventListener('click', async () => {
        const nextStatus = m.status === 'upcoming' ? 'now_showing' : 'upcoming';
        await apiClient.updateMovieStatus(m.id, nextStatus);
        notify(`Updated "${m.title}" to ${nextStatus}.`);
        await loadAllAdminData();
      });
      tr.querySelector('[data-act="del"]').addEventListener('click', () => {
        confirmDelete(`Delete movie "${m.title}" (${m.id})?`, async () => {
          await apiClient.deleteMovie(m.id);
          notify(`Deleted "${m.title}".`);
          await loadAllAdminData();
        });
      });
      tbody.appendChild(tr);
    });
  }

  /* ========================================================================
     3. Theatre Management
     ======================================================================== */
  function renderTheatresModule() {
    document.getElementById('theatresCount').textContent = String(cachedTheatres.length);
    const tbody = document.getElementById('theatresTableBody');
    tbody.innerHTML = '';
    cachedTheatres.forEach((t) => {
      const tr = document.createElement('tr');
      const slots = Array.isArray(t.showtimes) ? t.showtimes.join(', ') : '';
      tr.innerHTML = `
        <td><code>${esc(t.id)}</code></td>
        <td><strong>${esc(t.name)}</strong></td>
        <td>${esc(t.city)}</td>
        <td>${esc(t.area)}</td>
        <td>${esc(t.screenName)}</td>
        <td style="font-size:0.78rem;">${esc(slots)}</td>
        <td>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-outline btn-sm" data-act="edit">Edit</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-act="del">Delete</button>
          </div>
        </td>
      `;
      tr.querySelector('[data-act="edit"]').addEventListener('click', () => {
        document.getElementById('theatreIdInput').value = t.id;
        document.getElementById('theatreNameInput').value = t.name;
        document.getElementById('theatreCityInput').value = t.city;
        document.getElementById('theatreAreaInput').value = t.area;
        document.getElementById('theatreScreenInput').value = t.screenName;
        document.getElementById('theatreShowtimesInput').value = slots;
      });
      tr.querySelector('[data-act="del"]').addEventListener('click', () => {
        confirmDelete(`Delete theatre "${t.name}"?`, async () => {
          await apiClient.deleteAdminTheatre(t.id);
          notify('Theatre deleted.');
          await loadAllAdminData();
        });
      });
      tbody.appendChild(tr);
    });
  }

  /* ========================================================================
     4. Showtime Management
     ======================================================================== */
  function renderShowtimesModule() {
    const stMovieSel = document.getElementById('stMovieSelect');
    const stTheatreSel = document.getElementById('stTheatreSelect');
    const stDateInput = document.getElementById('stDateInput');
    if (!stDateInput.value) stDateInput.value = new Date().toISOString().slice(0, 10);

    stMovieSel.innerHTML = cachedMovies.map((m) => `<option value="${esc(m.id)}">${esc(m.title)} (${esc(m.id)})</option>`).join('');
    stTheatreSel.innerHTML = cachedTheatres.map((t) => `<option value="${esc(t.id)}">${esc(t.name)} — ${esc(t.city)}</option>`).join('');

    document.getElementById('showtimesCount').textContent = String(cachedShowtimes.length);
    const tbody = document.getElementById('showtimesTableBody');
    tbody.innerHTML = '';
    cachedShowtimes.slice(0, 120).forEach((s) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-size:0.75rem;"><code>${esc(s.showtimeKey)}</code></td>
        <td>${esc(s.movieId)}</td>
        <td>${esc(s.theatreId)}</td>
        <td>${esc(s.showDate)}</td>
        <td><strong>${esc(s.showTime)}</strong></td>
        <td>₹${s.regularPrice} / ₹${s.premiumPrice} / ₹${s.reclinerPrice}</td>
        <td><button type="button" class="btn btn-danger-outline btn-sm" data-act="del">Remove</button></td>
      `;
      tr.querySelector('[data-act="del"]').addEventListener('click', () => {
        confirmDelete(`Remove showtime ${s.showtimeKey}?`, async () => {
          await apiClient.deleteAdminShowtime(s.id);
          notify('Showtime removed.');
          await loadAllAdminData();
        });
      });
      tbody.appendChild(tr);
    });
  }

  /* ========================================================================
     5. Booking Management
     ======================================================================== */
  function renderBookingsModule() {
    const filter = document.getElementById('adminBookingStatusFilter').value;
    const rows = filter === 'all' ? cachedBookings : cachedBookings.filter((b) => b.status === filter);
    const tbody = document.getElementById('bookingsTableBody');
    tbody.innerHTML = '';

    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="10" style="color:var(--color-text-muted);">No matching bookings found.</td></tr>';
      return;
    }

    rows.forEach((b) => {
      const tr = document.createElement('tr');
      const snacksStr = (b.snackItems || []).map((i) => `${i.snackName} x${i.quantity}`).join(', ') || 'None';
      tr.innerHTML = `
        <td><code>${esc(b.bookingDraftId)}</code></td>
        <td>${esc(b.customerName || 'Guest')}<div style="font-size:0.75rem;color:var(--color-text-light);">${esc(b.customerEmail || '—')}</div></td>
        <td><strong>${esc(b.movieTitle || b.movieId)}</strong><div style="font-size:0.75rem;color:var(--color-text-light);">${esc(b.theatreName || b.theatreId)}</div></td>
        <td>${esc(b.date)}<div style="font-size:0.75rem;">${esc(b.showtime)}</div></td>
        <td>${esc((b.seatIds || []).join(', '))}</td>
        <td style="font-size:0.78rem;">${esc(snacksStr)}</td>
        <td><strong>${fmtInr(b.totalAmount)}</strong></td>
        <td><span class="status-pill ${esc(b.status)}">${esc(b.status)}</span></td>
        <td style="font-size:0.76rem;">${esc(String(b.createdAt || '').slice(0, 10))}</td>
        <td>
          ${b.status !== 'CANCELLED' ? '<button type="button" class="btn btn-danger-outline btn-sm" data-act="cancel">Cancel</button>' : '—'}
        </td>
      `;
      const cancelBtn = tr.querySelector('[data-act="cancel"]');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
          confirmDelete(`Cancel booking ${b.bookingDraftId} and release its seats?`, async () => {
            await apiClient.updateAdminBookingStatus(b.bookingDraftId, 'CANCELLED', 'Cancelled by administrator');
            notify(`Booking ${b.bookingDraftId} cancelled.`);
            await loadAllAdminData();
          });
        });
      }
      tbody.appendChild(tr);
    });
  }

  /* ========================================================================
     6. Customer Management
     ======================================================================== */
  function renderCustomersModule() {
    const q = (document.getElementById('adminCustomerSearch').value || '').trim().toLowerCase();
    const rows = cachedCustomers.filter(
      (c) => !q || `${c.fullName} ${c.email} ${c.username || ''}`.toLowerCase().includes(q)
    );
    document.getElementById('customersCount').textContent = String(rows.length);
    const tbody = document.getElementById('customersTableBody');
    tbody.innerHTML = '';
    rows.forEach((c) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${esc(c.id)}</td>
        <td><strong>${esc(c.fullName)}</strong></td>
        <td>${esc(c.email)}</td>
        <td><span class="status-pill ACTIVE">${esc(c.role)}</span></td>
        <td>${c.bookingCount ?? 0}</td>
        <td><strong>${fmtInr(c.totalSpend ?? 0)}</strong></td>
        <td style="font-size:0.78rem;">${esc(String(c.createdAt || '').slice(0, 10))}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  /* ========================================================================
     7. Seat Management
     ======================================================================== */
  function populateSeatMgmtSelects() {
    const movSel = document.getElementById('seatMgmtMovie');
    const thtSel = document.getElementById('seatMgmtTheatre');
    const dtInput = document.getElementById('seatMgmtDate');
    if (!dtInput.value) dtInput.value = new Date().toISOString().slice(0, 10);
    movSel.innerHTML = cachedMovies.map((m) => `<option value="${esc(m.id)}">${esc(m.title)}</option>`).join('');
    thtSel.innerHTML = cachedTheatres.map((t) => `<option value="${esc(t.id)}">${esc(t.name)} (${esc(t.city)})</option>`).join('');
  }

  async function loadSeatMgmtMap() {
    const movieId = document.getElementById('seatMgmtMovie').value;
    const theatreId = document.getElementById('seatMgmtTheatre').value;
    const date = document.getElementById('seatMgmtDate').value;
    const time = (document.getElementById('seatMgmtTime').value || '10:30 AM').trim();
    const showtimeKey = `${movieId}__${theatreId}__${date}__${time.replace(/\s+/g, '')}`;

    const data = await apiClient.getShowSeats(showtimeKey);
    const booked = new Set(data.bookedSeatIds || []);
    const held = new Set(data.lockedSeatIds || []);

    document.getElementById('seatMgmtSummary').textContent =
      `ShowtimeKey: ${showtimeKey} | Booked: ${booked.size} | Held: ${held.size}`;

    const grid = document.getElementById('adminSeatGrid');
    grid.innerHTML = '';
    const rows = [
      ...['A', 'B', 'C', 'D'].map((r) => [r, 12]),
      ...['E', 'F', 'G', 'H'].map((r) => [r, 14]),
      ...['I', 'J'].map((r) => [r, 10])
    ];
    rows.forEach(([row, count]) => {
      for (let i = 1; i <= count; i += 1) {
        const id = `${row}${i}`;
        const state = booked.has(id) ? 'BOOKED' : held.has(id) ? 'HELD' : 'AVAILABLE';
        const span = document.createElement('span');
        span.className = `admin-seat-chip ${state}`;
        span.textContent = `${id}${state !== 'AVAILABLE' ? ` (${state[0]})` : ''}`;
        grid.appendChild(span);
      }
    });
    return showtimeKey;
  }

  /* ========================================================================
     8. Snacks Management
     ======================================================================== */
  function renderSnacksModule() {
    document.getElementById('snacksAdminCount').textContent = String(cachedSnacks.length);
    const tbody = document.getElementById('snacksTableBody');
    tbody.innerHTML = '';
    cachedSnacks.forEach((s) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><code>${esc(s.id)}</code></td>
        <td><strong>${esc(s.name)}</strong><div style="font-size:0.76rem;color:var(--color-text-light);">${esc(s.servingInfo || '')}</div></td>
        <td>${esc(s.categoryId)}</td>
        <td><strong>${fmtInr(s.price)}</strong></td>
        <td>${s.veg ? 'Veg' : 'Non-Veg'}</td>
        <td><span class="status-pill ${s.available ? 'ACTIVE' : 'INACTIVE'}">${s.available ? 'Available' : 'Disabled'}</span></td>
        <td>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-outline btn-sm" data-act="edit">Edit</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-act="del">Delete</button>
          </div>
        </td>
      `;
      tr.querySelector('[data-act="edit"]').addEventListener('click', () => {
        document.getElementById('snackIdInput').value = s.id;
        document.getElementById('snackNameInput').value = s.name;
        document.getElementById('snackCategoryInput').value = s.categoryId;
        document.getElementById('snackPriceInput').value = s.price;
        document.getElementById('snackServingInput').value = s.servingInfo || '';
        document.getElementById('snackImageInput').value = s.imageUrl || '';
        document.getElementById('snackDescInput').value = s.description || '';
        document.getElementById('snackVegInput').checked = Boolean(s.veg);
        document.getElementById('snackAvailInput').checked = Boolean(s.available);
      });
      tr.querySelector('[data-act="del"]').addEventListener('click', () => {
        confirmDelete(`Delete snack "${s.name}"?`, async () => {
          await apiClient.deleteAdminSnack(s.id);
          notify(`Deleted snack "${s.name}".`);
          await loadAllAdminData();
        });
      });
      tbody.appendChild(tr);
    });
  }

  /* ========================================================================
     9. Revenue Analytics
     ======================================================================== */
  function renderBarList(containerId, items, valueFormatter) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!items || !items.length) {
      el.innerHTML = '<p style="color:var(--color-text-muted);font-size:0.85rem;">No backend transaction data yet. Create bookings to populate charts.</p>';
      return;
    }
    const maxVal = Math.max(...items.map((i) => Number(i.value || 0)), 1);
    el.innerHTML = items
      .map((i) => {
        const pct = Math.max(4, Math.round((Number(i.value || 0) / maxVal) * 100));
        return `
          <div class="chart-bar-row">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(i.label)}">${esc(i.label)}</span>
            <div class="chart-bar-track"><div class="chart-bar-fill" style="width:${pct}%"></div></div>
            <strong style="text-align:right;color:var(--color-primary);">${esc(valueFormatter(i.value))}</strong>
          </div>
        `;
      })
      .join('');
  }

  function renderAnalyticsModule() {
    const a = cachedAnalytics || {};
    renderBarList('analyticsMoviesChart', a.popularMovies || [], fmtInr);
    renderBarList('analyticsTheatresChart', a.theatrePerformance || [], fmtInr);
    renderBarList('analyticsMonthlyChart', a.monthlyRevenue || [], fmtInr);
    renderBarList('analyticsTrendsChart', a.bookingTrends || [], (v) => `${v} bookings`);
  }

  /* ========================================================================
     12. Notifications
     ======================================================================== */
  function renderNotificationsModule() {
    const tbody = document.getElementById('notificationsTableBody');
    tbody.innerHTML = '';
    if (!cachedNotifications.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="color:var(--color-text-muted);">No SNS notifications recorded yet.</td></tr>';
      return;
    }
    cachedNotifications.forEach((n) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><code>${esc(n.id)}</code></td>
        <td>${esc(n.topic)}</td>
        <td>${esc(n.eventType)}</td>
        <td>${esc(n.subject)}</td>
        <td><span class="status-pill ${esc(n.deliveryStatus)}">${esc(n.deliveryStatus)}</span></td>
        <td style="font-size:0.76rem;">${esc(String(n.createdAt || '').slice(0, 19).replace('T', ' '))}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  /* ========================================================================
     13. Admin Profile & 14. Settings
     ======================================================================== */
  function renderProfileModule() {
    const user = apiClient ? apiClient.getCurrentUser() : null;
    const el = document.getElementById('adminProfileDetails');
    if (!el || !user) return;
    el.innerHTML = `
      <div><span style="color:var(--color-text-muted);">Username:</span> <strong>${esc(user.username || 'admin')}</strong></div>
      <div><span style="color:var(--color-text-muted);">Email:</span> <strong>${esc(user.email)}</strong></div>
      <div><span style="color:var(--color-text-muted);">Full Name:</span> <strong>${esc(user.fullName)}</strong></div>
      <div><span style="color:var(--color-text-muted);">Role:</span> <span class="status-pill ACTIVE">${esc(user.role)}</span></div>
    `;
  }

  function renderSettingsModule() {
    const s = cachedSettings || {};
    document.getElementById('setConvFee').value = s.convenienceFeePerTicket ?? 0;
    document.getElementById('setTaxPct').value = s.taxPercent ?? 0;
    document.getElementById('setHoldTtl').value = s.holdTtlSeconds ?? 300;
    document.getElementById('setCancelHours').value = s.cancellationCutoffHours ?? 2;

    const awsEl = document.getElementById('awsStatusSummary');
    awsEl.innerHTML = `
      <div>Database Mode: <strong style="color:#fff;">${esc(s.databaseMode || 'local')}</strong></div>
      <div>Amazon DynamoDB SDK: <strong style="color:var(--color-primary);">${s.dynamoDbEnabled ? 'ENABLED' : 'LOCAL ADAPTER'}</strong></div>
      <div>Amazon SNS Notifications: <strong style="color:var(--color-primary);">${s.snsEnabled ? 'ENABLED' : 'LOCAL LOGGED'}</strong></div>
      <div>Amazon CloudWatch Metrics: <strong style="color:var(--color-primary);">${s.cloudWatchEnabled ? 'ENABLED' : 'LOCAL TELEMETRY'}</strong></div>
      <div>Amazon S3 Media Storage: <strong style="color:var(--color-primary);">${s.s3Enabled ? 'ENABLED' : 'LOCAL UPLOADS'}</strong></div>
    `;
  }

  /* ========================================================================
     Helpers: Downloads & Modals
     ======================================================================== */
  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function toCsv(headers, rows) {
    const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    return [headers.map(escCsv).join(','), ...rows.map((r) => r.map(escCsv).join(','))].join('\n');
  }

  function confirmDelete(msg, actionFn) {
    pendingDeleteAction = actionFn;
    deleteModalMessage.textContent = msg;
    deleteModalBackdrop.classList.add('open');
  }

  function bindAllEvents() {
    adminMenuToggle.addEventListener('click', openSidebar);
    sidebarCloseBtn.addEventListener('click', closeSidebar);
    sidebarOverlay.addEventListener('click', closeSidebar);

    navModuleBtns.forEach((btn) => {
      btn.addEventListener('click', () => switchModule(btn.getAttribute('data-module')));
    });
    document.querySelectorAll('[data-jump-module]').forEach((btn) => {
      btn.addEventListener('click', () => switchModule(btn.getAttribute('data-jump-module')));
    });

    topbarRefreshBtn.addEventListener('click', loadAllAdminData);

    // Admin Login
    adminLoginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      adminLoginError.hidden = true;
      adminLoginSubmitBtn.disabled = true;
      try {
        const res = await apiClient.login(adminLoginUsername.value.trim(), adminLoginPassword.value);
        if (!res.user || res.user.role !== 'ROLE_ADMIN') {
          apiClient.logout();
          throw new Error('This account does not have ROLE_ADMIN privileges.');
        }
        adminLoginForm.reset();
        notify(`Welcome to MOVIE MAGIC Admin Console, ${res.user.fullName}`);
        updateAuthVisibility();
      } catch (err) {
        adminLoginError.textContent = err.message || 'Authentication failed.';
        adminLoginError.hidden = false;
      } finally {
        adminLoginSubmitBtn.disabled = false;
      }
    });

    // Mandatory First-Login Password Change
    forcePasswordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      forcePwdError.hidden = true;
      if (forceNewPwd.value !== forceConfirmPwd.value) {
        forcePwdError.textContent = 'New password and confirmation do not match.';
        forcePwdError.hidden = false;
        return;
      }
      forcePwdSubmitBtn.disabled = true;
      try {
        await apiClient.changePassword(forceCurrentPwd.value, forceNewPwd.value);
        forcePasswordForm.reset();
        forcePasswordModal.classList.remove('open');
        notify('Initial admin password updated successfully.');
        await loadAllAdminData();
      } catch (err) {
        forcePwdError.textContent = err.message || 'Failed to update password.';
        forcePwdError.hidden = false;
      } finally {
        forcePwdSubmitBtn.disabled = false;
      }
    });

    // Movie CRUD & Poster Upload
    document.getElementById('openAddMovieBtn').addEventListener('click', () => openMovieForm(null));
    document.getElementById('closeMovieFormBtn').addEventListener('click', () => { movieFormPanel.hidden = true; });
    document.getElementById('cancelMovieFormBtn').addEventListener('click', () => { movieFormPanel.hidden = true; });
    document.getElementById('adminMovieSearch').addEventListener('input', renderMoviesModule);
    document.getElementById('adminMovieStatusFilter').addEventListener('change', renderMoviesModule);
    document.getElementById('adminMovieLangFilter').addEventListener('change', renderMoviesModule);
    document.getElementById('adminMovieGenreFilter').addEventListener('change', renderMoviesModule);

    document.querySelectorAll('[data-genre-pick]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const g = chip.getAttribute('data-genre-pick');
        const current = movieGenreInput.value.split(',').map((s) => s.trim()).filter(Boolean);
        if (!current.includes(g)) current.push(g);
        movieGenreInput.value = current.join(', ');
      });
    });

    moviePosterUrlInput.addEventListener('input', () => {
      posterPreviewImg.src = moviePosterUrlInput.value || 'images/posters/crimson-horizon.svg';
    });

    moviePosterFileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const res = await apiClient.uploadMedia(file, 'posters');
        moviePosterUrlInput.value = res.url;
        posterPreviewImg.src = res.url;
        notify(`Poster uploaded (${res.storage || 'media'}).`);
      } catch (err) {
        notify(err.message || 'Poster upload failed.');
      }
    });

    movieForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        id: editingMovieId ? editingMovieId : movieIdInput.value.trim() || null,
        title: movieTitleInput.value.trim(),
        language: movieLanguageInput.value.trim(),
        duration: movieDurationInput.value.trim(),
        releaseDate: movieReleaseDateInput.value.trim(),
        status: movieStatusInput.value,
        director: movieDirectorInput.value.trim(),
        rating: movieRatingInput.value.trim() || 'Not Rated',
        format: movieFormatInput.value.trim() || '2D',
        genres: movieGenreInput.value.split(',').map((s) => s.trim()).filter(Boolean),
        cast: movieCastInput.value.split(',').map((s) => s.trim()).filter(Boolean),
        trailerUrl: movieTrailerUrlInput.value.trim(),
        poster: moviePosterUrlInput.value.trim(),
        description: movieDescriptionInput.value.trim(),
        isFeatured: movieFeaturedInput.checked,
        isPopular: moviePopularInput.checked,
        isRecentlyReleased: movieRecentInput.checked
      };

      try {
        if (editingMovieId) {
          await apiClient.updateMovie(editingMovieId, payload);
          notify(`Updated "${payload.title}".`);
        } else {
          await apiClient.createMovie(payload);
          notify(`Added "${payload.title}".`);
        }
        movieFormPanel.hidden = true;
        await loadAllAdminData();
      } catch (err) {
        notify(err.message || 'Failed to save movie.');
      }
    });

    document.getElementById('exportMoviesBtn').addEventListener('click', () => {
      downloadBlob('moviemagic-movies-export.json', JSON.stringify(cachedMovies, null, 2), 'application/json');
    });

    document.getElementById('importMoviesInput').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const list = Array.isArray(parsed) ? parsed : parsed.movies;
        const res = await apiClient.importMergeMovies(list);
        notify(`Imported movies: +${res.addedCount} added (Total: ${res.totalCount}).`);
        await loadAllAdminData();
      } catch (err) {
        notify(err.message || 'Failed to import JSON.');
      } finally {
        e.target.value = '';
      }
    });

    // Theatres
    document.getElementById('theatreForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('theatreIdInput').value.trim();
      const payload = {
        id: id || null,
        name: document.getElementById('theatreNameInput').value.trim(),
        city: document.getElementById('theatreCityInput').value,
        area: document.getElementById('theatreAreaInput').value.trim(),
        screenName: document.getElementById('theatreScreenInput').value.trim(),
        showtimesCsv: document.getElementById('theatreShowtimesInput').value.trim()
      };
      try {
        if (id && cachedTheatres.some((t) => t.id === id)) {
          await apiClient.updateAdminTheatre(id, payload);
          notify('Theatre updated.');
        } else {
          await apiClient.createAdminTheatre(payload);
          notify('Theatre created.');
        }
        e.target.reset();
        await loadAllAdminData();
      } catch (err) {
        notify(err.message || 'Could not save theatre.');
      }
    });

    // Showtimes
    document.getElementById('showtimeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiClient.createAdminShowtime({
          movieId: document.getElementById('stMovieSelect').value,
          theatreId: document.getElementById('stTheatreSelect').value,
          showDate: document.getElementById('stDateInput').value,
          showTime: document.getElementById('stTimeInput').value.trim(),
          regularPrice: Number(document.getElementById('stRegPrice').value),
          premiumPrice: Number(document.getElementById('stPremPrice').value),
          reclinerPrice: Number(document.getElementById('stRecPrice').value)
        });
        notify('Showtime scheduled.');
        await loadAllAdminData();
      } catch (err) {
        notify(err.message || 'Could not schedule showtime.');
      }
    });

    // Bookings & Customers
    document.getElementById('adminBookingStatusFilter').addEventListener('change', renderBookingsModule);
    document.getElementById('adminCustomerSearch').addEventListener('input', renderCustomersModule);

    // Seat Management
    document.getElementById('loadSeatMapBtn').addEventListener('click', loadSeatMgmtMap);
    document.getElementById('releaseHeldSeatsBtn').addEventListener('click', async () => {
      const movieId = document.getElementById('seatMgmtMovie').value;
      const theatreId = document.getElementById('seatMgmtTheatre').value;
      const date = document.getElementById('seatMgmtDate').value;
      const time = (document.getElementById('seatMgmtTime').value || '10:30 AM').trim();
      const showtimeKey = `${movieId}__${theatreId}__${date}__${time.replace(/\s+/g, '')}`;
      const res = await apiClient.releaseAdminSeats(showtimeKey, []);
      notify(`Released ${res.releasedCount ?? 0} held seat(s).`);
      await loadSeatMgmtMap();
    });

    // Snacks
    document.getElementById('snackForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('snackIdInput').value.trim();
      const payload = {
        id: id || null,
        name: document.getElementById('snackNameInput').value.trim(),
        categoryId: document.getElementById('snackCategoryInput').value,
        price: Number(document.getElementById('snackPriceInput').value),
        servingInfo: document.getElementById('snackServingInput').value.trim(),
        imageUrl: document.getElementById('snackImageInput').value.trim(),
        description: document.getElementById('snackDescInput').value.trim(),
        veg: document.getElementById('snackVegInput').checked,
        available: document.getElementById('snackAvailInput').checked
      };
      try {
        if (id && cachedSnacks.some((s) => s.id === id)) {
          await apiClient.updateAdminSnack(id, payload);
          notify('Snack updated.');
        } else {
          await apiClient.createAdminSnack(payload);
          notify('Snack added.');
        }
        e.target.reset();
        await loadAllAdminData();
      } catch (err) {
        notify(err.message || 'Could not save snack.');
      }
    });

    // Reports
    document.getElementById('exportBookingsCsvBtn').addEventListener('click', () => {
      const csv = toCsv(
        ['BookingId', 'Customer', 'Movie', 'Theatre', 'Date', 'Showtime', 'Seats', 'TotalAmount', 'Status'],
        cachedBookings.map((b) => [
          b.bookingDraftId, b.customerEmail || 'Guest', b.movieTitle || b.movieId,
          b.theatreName || b.theatreId, b.date, b.showtime, (b.seatIds || []).join(' '), b.totalAmount, b.status
        ])
      );
      downloadBlob('moviemagic-bookings-report.csv', csv, 'text/csv;charset=utf-8');
    });
    document.getElementById('exportCatalogReportBtn').addEventListener('click', () => {
      downloadBlob('moviemagic-movies-report.json', JSON.stringify(cachedMovies, null, 2), 'application/json');
    });
    document.getElementById('exportCustomersCsvBtn').addEventListener('click', () => {
      const csv = toCsv(
        ['CustomerId', 'FullName', 'Email', 'Role', 'Bookings', 'TotalSpendINR', 'JoinedAt'],
        cachedCustomers.map((c) => [
          c.id, c.fullName, c.email, c.role, c.bookingCount ?? 0, c.totalSpend ?? 0, c.createdAt || ''
        ])
      );
      downloadBlob('moviemagic-customers-report.csv', csv, 'text/csv;charset=utf-8');
    });
    document.getElementById('exportAnalyticsJsonBtn').addEventListener('click', () => {
      downloadBlob('moviemagic-analytics-report.json', JSON.stringify(cachedAnalytics || {}, null, 2), 'application/json');
    });

    // Notifications
    document.getElementById('testNotificationForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiClient.sendTestNotification(
          document.getElementById('notifSubjectInput').value.trim(),
          document.getElementById('notifMessageInput').value.trim(),
          document.getElementById('notifTopicSelect').value
        );
        e.target.reset();
        notify('Notification dispatched.');
        await loadAllAdminData();
      } catch (err) {
        notify(err.message || 'Notification publish failed.');
      }
    });

    // Admin Profile Password Change
    document.getElementById('adminProfilePwdForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiClient.changePassword(
          document.getElementById('adminCurPwd').value,
          document.getElementById('adminNewPwd').value
        );
        e.target.reset();
        notify('Admin password updated.');
      } catch (err) {
        notify(err.message || 'Password change failed.');
      }
    });

    // Platform Settings
    document.getElementById('adminSettingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiClient.saveAdminSettings({
          convenienceFeePerTicket: Number(document.getElementById('setConvFee').value),
          taxPercent: Number(document.getElementById('setTaxPct').value),
          holdTtlSeconds: Number(document.getElementById('setHoldTtl').value),
          cancellationCutoffHours: Number(document.getElementById('setCancelHours').value)
        });
        notify('Platform settings saved.');
        await loadAllAdminData();
      } catch (err) {
        notify(err.message || 'Could not save settings.');
      }
    });

    // Delete Modal
    deleteModalCloseBtn.addEventListener('click', () => { deleteModalBackdrop.classList.remove('open'); });
    deleteCancelBtn.addEventListener('click', () => { deleteModalBackdrop.classList.remove('open'); });
    deleteConfirmBtn.addEventListener('click', async () => {
      if (!pendingDeleteAction) return;
      try {
        await pendingDeleteAction();
      } catch (err) {
        notify(err.message || 'Operation failed.');
      } finally {
        deleteModalBackdrop.classList.remove('open');
        pendingDeleteAction = null;
      }
    });

    // Logout Modal
    adminLogoutBtn.addEventListener('click', () => logoutModalBackdrop.classList.add('open'));
    logoutModalCloseBtn.addEventListener('click', () => logoutModalBackdrop.classList.remove('open'));
    logoutStayBtn.addEventListener('click', () => logoutModalBackdrop.classList.remove('open'));
    logoutConfirmBtn.addEventListener('click', () => {
      apiClient.logout();
      logoutModalBackdrop.classList.remove('open');
      updateAuthVisibility();
      notify('Signed out of Admin Console.');
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    bindAllEvents();
    await checkBackendHealth();
    updateAuthVisibility();
  });
})();
