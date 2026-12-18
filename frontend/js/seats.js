/**
 * MOVIE MAGIC - Interactive Cinema Seat Selection Controller (Phase 6)
 * ---------------------------------------------------------------------------
 * Handles:
 * - Resolving movie, city, theatre, date & showtime from URL / sessionStorage
 * - Rendering cinema rows (A-J) across Regular, Premium & Recliner tiers
 * - Seat select/deselect, booked-seat protection, max-limit guard & clear action
 * - Live price calculation & sticky booking summary updates
 * - Clean Python Flask + Boto3 + DynamoDB backend integration adapter (MovieMagicBookingAPI)
 *   with strict separation between temporary demo preview and real backend locks
 */

(function () {
  const BOOKING_CONTEXT_KEY = 'movieMagic_bookingContext';
  const PENDING_BOOKING_KEY = 'movieMagic_pendingBooking';
  const CITY_STORAGE_KEY = 'movieMagic_selectedCity';

  const movieStore = window.MovieMagicMovieStore;
  const apiClient = window.MovieMagicApiClient;
  const ui = window.MovieMagicUI;
  const apiConfig = window.MOVIE_MAGIC_API_CONFIG || {
    mode: 'AUTO',
    apiBaseUrl: 'http://localhost:8080/api/v1',
    snacksPageUrl: 'snacks.html',
    paymentPageUrl: 'payment.html',
    maxSeatsPerBooking: 8,
    currencySymbol: '₹',
    holdDurationSeconds: 300
  };
  const theatresByCity = window.MOVIE_MAGIC_DEMO_THEATRES || {};
  const seatLayout = window.MOVIE_MAGIC_SEAT_LAYOUT || { categories: [], demoSampleUnavailableBySlot: {} };

  // State
  let currentContext = null;
  let seatCatalog = []; // Flat list of seat objects for active show
  let selectedSeats = new Map(); // Map<seatId, seatObject>
  let alertTimer = null;
  let resolvedApiMode = apiConfig.mode === 'FLASK_API' ? 'FLASK_API' : 'DEMO_PREVIEW';
  let activeDraftId = null;

  // DOM References
  const moviePosterEl = document.getElementById('seatMoviePoster');
  const movieFormatEl = document.getElementById('seatMovieFormat');
  const movieRatingEl = document.getElementById('seatMovieRating');
  const dataModeBadgeEl = document.getElementById('seatDataModeBadge');
  const movieTitleEl = document.getElementById('seatMovieTitle');
  const movieMetaEl = document.getElementById('seatMovieMeta');

  const theatreSelectEl = document.getElementById('theatreSelect');
  const screenLabelEl = document.getElementById('seatScreenLabel');
  const dateDisplayEl = document.getElementById('seatDateDisplay');
  const cityDisplayEl = document.getElementById('seatCityDisplay');
  const showtimePillsEl = document.getElementById('showtimePills');

  const dataModeNoticeEl = document.getElementById('dataModeNotice');
  const dataModeNoticeTextEl = document.getElementById('dataModeNoticeText');

  const seatMapContainerEl = document.getElementById('seatMapContainer');
  const seatLimitBadgeEl = document.getElementById('seatLimitBadge');
  const refreshSeatsBtn = document.getElementById('refreshSeatsBtn');
  const toolbarClearBtn = document.getElementById('toolbarClearBtn');
  const seatAlertBannerEl = document.getElementById('seatAlertBanner');

  // Booking Summary DOM
  const summaryTicketBadgeEl = document.getElementById('summaryTicketBadge');
  const summaryMovieNameEl = document.getElementById('summaryMovieName');
  const summaryTheatreNameEl = document.getElementById('summaryTheatreName');
  const summaryShowtimeEl = document.getElementById('summaryShowtime');
  const summaryClearBtn = document.getElementById('summaryClearBtn');
  const noSeatsMessageEl = document.getElementById('noSeatsMessage');
  const selectedSeatsListEl = document.getElementById('selectedSeatsList');
  const summaryQuantityEl = document.getElementById('summaryQuantity');
  const categoryBreakdownEl = document.getElementById('categoryPriceBreakdown');
  const summaryTotalAmountEl = document.getElementById('summaryTotalAmount');
  const continuePaymentBtn = document.getElementById('continuePaymentBtn');

  // Handoff Modal DOM
  const handoffModalEl = document.getElementById('paymentHandoffModal');
  const handoffCloseBtn = document.getElementById('handoffCloseBtn');
  const handoffModifyBtn = document.getElementById('handoffModifyBtn');
  const handoffReleaseBtn = document.getElementById('handoffReleaseBtn');
  const handoffSummaryBoxEl = document.getElementById('handoffSummaryBox');
  const handoffPayloadPreviewEl = document.getElementById('handoffPayloadPreview');

  function formatCurrency(amount) {
    return `${apiConfig.currencySymbol}${Number(amount || 0).toLocaleString('en-IN')}`;
  }

  function formatDateDisplay(isoDate) {
    if (!isoDate) return 'Today';
    const parsed = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return parsed.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  function getTodayIsoDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function generateUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `ss-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  }

  function notify(message) {
    if (ui && typeof ui.showToast === 'function') {
      ui.showToast(message);
    }
  }

  function showInlineAlert(message) {
    if (!seatAlertBannerEl) return;
    seatAlertBannerEl.textContent = message;
    seatAlertBannerEl.hidden = false;
    if (alertTimer) window.clearTimeout(alertTimer);
    alertTimer = window.setTimeout(() => {
      seatAlertBannerEl.hidden = true;
    }, 4200);
  }

  function clearInlineAlert() {
    if (!seatAlertBannerEl) return;
    seatAlertBannerEl.hidden = true;
    seatAlertBannerEl.textContent = '';
  }

  /* ========================================================================
     Clean Python Flask + DynamoDB Backend Integration Adapter
     ======================================================================== */
  const BookingAPI = {
    getMode() {
      return resolvedApiMode;
    },

    async detectBackendMode() {
      if (apiConfig.mode === 'DEMO_PREVIEW') {
        resolvedApiMode = 'DEMO_PREVIEW';
        return resolvedApiMode;
      }
      if (apiConfig.mode === 'FLASK_API') {
        resolvedApiMode = 'FLASK_API';
        return resolvedApiMode;
      }
      if (apiClient) {
        const health = await apiClient.checkHealth();
        resolvedApiMode = health && health.status === 'UP' ? 'FLASK_API' : 'DEMO_PREVIEW';
      } else {
        resolvedApiMode = 'DEMO_PREVIEW';
      }
      return resolvedApiMode;
    },

    async releasePendingHold(draftId) {
      if (!draftId || this.getMode() !== 'FLASK_API') return null;
      const apiBase = apiClient ? apiClient.getBaseUrl() : apiConfig.apiBaseUrl;
      const response = await fetch(
        `${apiBase}/bookings/${encodeURIComponent(draftId)}`,
        { method: 'DELETE' }
      );
      if (!response.ok) {
        throw new Error(`Unable to release hold (HTTP ${response.status}).`);
      }
      return response.json();
    },

    buildShowtimeKey(ctx) {
      const normalizedTime = String(ctx.showtime || '').replace(/\s+/g, '');
      return `${ctx.movie.id}__${ctx.theatre.id}__${ctx.date}__${normalizedTime}`;
    },

    /**
     * Fetches seat layout & availability.
     * - FLASK_API mode: GET {apiBaseUrl}/shows/{showtimeKey}/seats
     * - DEMO_PREVIEW mode: uses local layout template + temporary sample
     *   unavailable seats (never stored as real bookings).
     */
    async fetchSeatAvailability(ctx) {
      const showtimeKey = this.buildShowtimeKey(ctx);

      if (this.getMode() === 'FLASK_API') {
        const apiBase = apiClient ? apiClient.getBaseUrl() : apiConfig.apiBaseUrl;
        const endpoint = `${apiBase}/shows/${encodeURIComponent(showtimeKey)}/seats`;
        const response = await fetch(endpoint, {
          method: 'GET',
          headers: { Accept: 'application/json' }
        });
        if (!response.ok) {
          throw new Error(`Backend seat lookup failed (HTTP ${response.status}).`);
        }
        const payload = await response.json();
        const unavailableSet = new Set([
          ...(payload.bookedSeatIds || []),
          ...(payload.lockedSeatIds || [])
        ]);
        return {
          source: 'FLASK_API',
          showtimeKey,
          version: payload.version ?? null,
          unavailableSet
        };
      }

      // DEMO_PREVIEW mode: deterministic sample unavailable seats per showtime index
      const slotMap = seatLayout.demoSampleUnavailableBySlot || {};
      const slotKeys = Object.keys(slotMap);
      const slotIndex = ctx.showtimeIndex >= 0 && slotKeys.length
        ? ctx.showtimeIndex % slotKeys.length
        : 0;
      const sampleSeats = slotMap[slotIndex] || [];

      return {
        source: 'DEMO_PREVIEW',
        showtimeKey,
        version: null,
        unavailableSet: new Set(sampleSeats)
      };
    },

    /**
     * Validates selected seats against latest availability & stages a temporary
     * PENDING hold/draft. Prevents duplicate seat bookings on real backend
     * using idempotencyKey + showtimeKey + seatIds.
     */
    async createPendingHold(ctx, seatsArray, pricingSummary) {
      const showtimeKey = this.buildShowtimeKey(ctx);
      const seatIds = seatsArray.map((s) => s.id);
      const idempotencyKey = generateUuid();

      // Re-validate availability right before checkout to catch stale selections
      const latestAvailability = await this.fetchSeatAvailability(ctx);
      const conflicted = seatIds.filter((id) => latestAvailability.unavailableSet.has(id));
      if (conflicted.length > 0) {
        const err = new Error(
          `Seat(s) ${conflicted.join(', ')} are no longer available. Please choose different seats.`
        );
        err.code = 'SEAT_CONFLICT';
        err.conflictedSeats = conflicted;
        throw err;
      }

      const draftPayload = {
        bookingDraftId: `DRAFT-${Date.now().toString(36).toUpperCase()}`,
        idempotencyKey,
        status: 'PENDING',
        dataSource: this.getMode(),
        showtimeKey,
        createdAt: new Date().toISOString(),
        holdExpiresAt: new Date(Date.now() + (apiConfig.holdDurationSeconds || 300) * 1000).toISOString(),
        movie: {
          id: ctx.movie.id,
          title: ctx.movie.title,
          format: ctx.movie.format,
          language: ctx.movie.language,
          duration: ctx.movie.duration
        },
        theatre: {
          id: ctx.theatre.id,
          name: ctx.theatre.name,
          area: ctx.theatre.area,
          screenName: ctx.theatre.screenName,
          city: ctx.city
        },
        date: ctx.date,
        showtime: ctx.showtime,
        seats: seatsArray.map((s) => ({
          seatId: s.id,
          row: s.row,
          number: s.number,
          category: s.categoryLabel,
          categoryId: s.categoryId,
          price: s.price
        })),
        pricing: pricingSummary
      };

      if (this.getMode() === 'FLASK_API') {
        const headers = {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey
        };
        const token = apiClient ? apiClient.getToken() : '';
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const apiBase = apiClient ? apiClient.getBaseUrl() : apiConfig.apiBaseUrl;
        const response = await fetch(`${apiBase}/bookings/holds`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            showtimeKey,
            movieId: ctx.movie.id,
            theatreId: ctx.theatre.id,
            date: ctx.date,
            showtime: ctx.showtime,
            seatIds,
            expectedTotalAmount: pricingSummary.totalAmount,
            idempotencyKey
          })
        });

        if (response.status === 409) {
          const conflictBody = await response.json().catch(() => ({}));
          const err = new Error(
            conflictBody.message || 'One or more selected seats were just booked by another user.'
          );
          err.code = 'SEAT_CONFLICT';
          err.conflictedSeats = conflictBody.conflictedSeats || [];
          throw err;
        }

        if (!response.ok) {
          const errBody = await response.json().catch(() => ({}));
          throw new Error(errBody.message || `Unable to hold seats (HTTP ${response.status}).`);
        }

        const serverHold = await response.json();
        draftPayload.bookingDraftId =
          serverHold.bookingDraftId || serverHold.bookingId || serverHold.holdId || draftPayload.bookingDraftId;
        draftPayload.holdExpiresAt =
          serverHold.holdExpiresAt || serverHold.expiresAt || draftPayload.holdExpiresAt;
        draftPayload.status = serverHold.status || draftPayload.status;
        draftPayload.paymentMode = serverHold.paymentMode || 'TEST_UNCONFIGURED';
        draftPayload.ticketAmount = serverHold.ticketAmount ?? pricingSummary.totalAmount;
        draftPayload.snacksAmount = serverHold.snacksAmount ?? 0;
        draftPayload.convenienceFee = serverHold.convenienceFee ?? 0;
        draftPayload.taxAmount = serverHold.taxAmount ?? 0;
        draftPayload.totalAmount = serverHold.totalAmount ?? pricingSummary.totalAmount;
        draftPayload.snacks = serverHold.snackItems || [];
      }

      sessionStorage.setItem(PENDING_BOOKING_KEY, JSON.stringify(draftPayload));
      return draftPayload;
    }
  };

  window.MovieMagicBookingAPI = BookingAPI;

  /* ========================================================================
     Context Resolution (URL Query Params -> sessionStorage -> Demo Fallback)
     ======================================================================== */
  function readSavedBookingContext() {
    try {
      const raw = sessionStorage.getItem(BOOKING_CONTEXT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveBookingContext(ctx) {
    try {
      sessionStorage.setItem(
        BOOKING_CONTEXT_KEY,
        JSON.stringify({
          movieId: ctx.movie.id,
          city: ctx.city,
          theatreId: ctx.theatre.id,
          date: ctx.date,
          showtime: ctx.showtime
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  function syncUrlWithContext(ctx) {
    if (!window.history || typeof window.history.replaceState !== 'function') return;
    const params = new URLSearchParams();
    params.set('movieId', ctx.movie.id);
    params.set('city', ctx.city);
    params.set('theatreId', ctx.theatre.id);
    params.set('date', ctx.date);
    params.set('showtime', ctx.showtime);
    window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
  }

  function resolveInitialContext() {
    const params = new URLSearchParams(window.location.search);
    const saved = readSavedBookingContext();

    const allMovies = movieStore ? movieStore.getMovies() : (window.MOVIE_MAGIC_DEMO_MOVIES || []);
    const nowShowing = allMovies.filter((m) => m.status === 'now_showing');
    const fallbackMovie = nowShowing[0] || allMovies[0] || {
      id: 'mov-001',
      title: 'Crimson Horizon',
      genres: ['Action', 'Sci-Fi'],
      language: 'English',
      duration: '2h 28m',
      rating: '9.2',
      format: 'IMAX 2D',
      poster: 'images/posters/crimson-horizon.svg'
    };

    const requestedMovieId = params.get('movieId') || (saved && saved.movieId);
    const movie = allMovies.find((m) => m.id === requestedMovieId) || fallbackMovie;

    const requestedCity =
      params.get('city') ||
      (saved && saved.city) ||
      localStorage.getItem(CITY_STORAGE_KEY) ||
      'Hyderabad';
    const city = theatresByCity[requestedCity] ? requestedCity : 'Hyderabad';
    const cityTheatres = theatresByCity[city] || [];

    const requestedTheatreId = params.get('theatreId') || (saved && saved.theatreId);
    const theatre = cityTheatres.find((t) => t.id === requestedTheatreId) || cityTheatres[0] || {
      id: 'tht-default',
      name: 'MOVIE MAGIC Multiplex',
      area: city,
      screenName: 'Audi 01',
      showtimes: ['10:30 AM', '01:45 PM', '05:15 PM', '08:45 PM']
    };

    const date = params.get('date') || (saved && saved.date) || getTodayIsoDate();

    const requestedShowtime = params.get('showtime') || (saved && saved.showtime);
    const showtimes = theatre.showtimes && theatre.showtimes.length
      ? theatre.showtimes
      : ['10:30 AM', '01:45 PM', '05:15 PM', '08:45 PM'];
    const showtime = showtimes.includes(requestedShowtime) ? requestedShowtime : showtimes[0];
    const showtimeIndex = showtimes.indexOf(showtime);

    return {
      movie,
      city,
      cityTheatres,
      theatre,
      date,
      showtime,
      showtimeIndex
    };
  }

  /* ========================================================================
     Render Header Context & Venue Switchers
     ======================================================================== */
  function renderContextHeader() {
    const { movie, city, cityTheatres, theatre, date, showtime } = currentContext;

    document.title = `${movie.title} — Select Seats | MOVIE MAGIC`;
    moviePosterEl.src = movie.poster || 'images/posters/crimson-horizon.svg';
    moviePosterEl.alt = `${movie.title} poster`;
    movieFormatEl.textContent = movie.format || '2D';
    const isNumeric = movie.rating && !Number.isNaN(Number(movie.rating));
    movieRatingEl.innerHTML = isNumeric
      ? `&#9733; ${movie.rating}`
      : movie.status === 'upcoming'
      ? 'Upcoming'
      : 'In Cinemas';

    moviePosterEl.onerror = () => {
      if (moviePosterEl.dataset.fallbackApplied === 'true') return;
      moviePosterEl.dataset.fallbackApplied = 'true';
      moviePosterEl.src = movie.fallbackPoster || 'images/posters/crimson-horizon.svg';
    };
    moviePosterEl.dataset.fallbackApplied = 'false';

    movieTitleEl.textContent = movie.title;
    movieMetaEl.textContent = `${movie.language} • ${movie.duration} • ${(movie.genres || []).join(' / ')}`;

    const isLive = BookingAPI.getMode() === 'FLASK_API';
    dataModeBadgeEl.textContent = isLive ? 'Live Backend' : 'Demo Preview';
    dataModeBadgeEl.classList.toggle('mode-live', isLive);
    dataModeNoticeEl.classList.toggle('is-live', isLive);
    dataModeNoticeTextEl.innerHTML = isLive
      ? '<strong>Connected to Flask + DynamoDB Backend:</strong> Seat availability reflects live showtime records.'
      : '<strong>Temporary Demo Preview:</strong> Sample unavailable seats are placeholders for UI demonstration only. Real-time seat locks and availability will connect to the Java + Flask + DynamoDB backend API.';

    // Populate theatres dropdown for the city
    theatreSelectEl.innerHTML = '';
    cityTheatres.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.name;
      theatreSelectEl.appendChild(opt);
    });
    theatreSelectEl.value = theatre.id;
    screenLabelEl.textContent = `${theatre.screenName} • ${theatre.area}`;

    dateDisplayEl.textContent = formatDateDisplay(date);
    cityDisplayEl.textContent = city;

    // Render showtime pills
    showtimePillsEl.innerHTML = '';
    (theatre.showtimes || []).forEach((slot) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `showtime-pill ${slot === showtime ? 'active' : ''}`;
      btn.textContent = slot;
      btn.setAttribute('aria-pressed', String(slot === showtime));
      btn.addEventListener('click', () => {
        if (slot === currentContext.showtime) return;
        currentContext.showtime = slot;
        currentContext.showtimeIndex = theatre.showtimes.indexOf(slot);
        selectedSeats.clear();
        clearInlineAlert();
        saveBookingContext(currentContext);
        syncUrlWithContext(currentContext);
        renderContextHeader();
        loadAndRenderSeats();
        notify(`Switched showtime to ${slot}.`);
      });
      showtimePillsEl.appendChild(btn);
    });

    // Update Summary show metadata
    summaryMovieNameEl.textContent = `${movie.title} (${movie.format || '2D'})`;
    summaryTheatreNameEl.textContent = `${theatre.name}, ${city}`;
    summaryShowtimeEl.textContent = `${formatDateDisplay(date)} • ${showtime}`;
  }

  /* ========================================================================
     Seat Map Generation & Rendering
     ======================================================================== */
  function buildSeatCatalog(unavailableSet) {
    const catalog = [];
    (seatLayout.categories || []).forEach((cat) => {
      cat.rows.forEach((rowLabel) => {
        for (let num = 1; num <= cat.seatsPerRow; num += 1) {
          const seatId = `${rowLabel}${num}`;
          const isBooked = unavailableSet.has(seatId);
          catalog.push({
            id: seatId,
            row: rowLabel,
            number: num,
            categoryId: cat.id,
            categoryLabel: cat.label,
            price: cat.price,
            status: isBooked ? 'booked' : 'available'
          });
        }
      });
    });
    return catalog;
  }

  function renderSeatMap() {
    seatMapContainerEl.innerHTML = '';

    const seatById = new Map(seatCatalog.map((s) => [s.id, s]));

    (seatLayout.categories || []).forEach((cat) => {
      const tierGroup = document.createElement('section');
      tierGroup.className = 'seat-tier-group';
      tierGroup.setAttribute('aria-label', `${cat.label} seats - ${formatCurrency(cat.price)}`);

      const tierHeader = document.createElement('div');
      tierHeader.className = 'seat-tier-header';
      tierHeader.innerHTML = `
        <div class="seat-tier-title-wrap">
          <span class="tier-dot tier-${cat.id}" aria-hidden="true"></span>
          <span class="seat-tier-name">${cat.label}</span>
          <span class="seat-tier-desc">${cat.description}</span>
        </div>
        <span class="seat-tier-price">${formatCurrency(cat.price)}</span>
      `;
      tierGroup.appendChild(tierHeader);

      const aisleSet = new Set(cat.aisleAfter || []);

      cat.rows.forEach((rowLabel) => {
        const rowEl = document.createElement('div');
        rowEl.className = 'seat-row';

        const leftLabel = document.createElement('span');
        leftLabel.className = 'row-label';
        leftLabel.textContent = rowLabel;
        rowEl.appendChild(leftLabel);

        const rowButtons = document.createElement('div');
        rowButtons.className = 'seat-row-buttons';

        for (let num = 1; num <= cat.seatsPerRow; num += 1) {
          const seatId = `${rowLabel}${num}`;
          const seat = seatById.get(seatId);
          const isBooked = seat.status === 'booked';
          const isSelected = !isBooked && selectedSeats.has(seatId);

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `seat-btn seat-category-${cat.id}`;
          if (isBooked) btn.classList.add('is-booked');
          if (isSelected) btn.classList.add('is-selected');

          btn.textContent = String(num);
          btn.dataset.seatId = seatId;
          btn.disabled = isBooked;
          btn.setAttribute('aria-pressed', String(isSelected));
          btn.setAttribute(
            'aria-label',
            `Row ${rowLabel} Seat ${num}, ${cat.label}, ${formatCurrency(cat.price)}, ${
              isBooked ? 'Unavailable' : isSelected ? 'Selected' : 'Available'
            }`
          );
          btn.title = isBooked
            ? `${seatId} • Unavailable`
            : `${seatId} • ${cat.label} • ${formatCurrency(cat.price)}`;

          btn.addEventListener('click', () => handleSeatToggle(seatId));
          rowButtons.appendChild(btn);

          if (aisleSet.has(num)) {
            const gap = document.createElement('span');
            gap.className = 'seat-aisle-gap';
            gap.setAttribute('aria-hidden', 'true');
            rowButtons.appendChild(gap);
          }
        }

        rowEl.appendChild(rowButtons);

        const rightLabel = document.createElement('span');
        rightLabel.className = 'row-label';
        rightLabel.textContent = rowLabel;
        rightLabel.setAttribute('aria-hidden', 'true');
        rowEl.appendChild(rightLabel);

        tierGroup.appendChild(rowEl);
      });

      seatMapContainerEl.appendChild(tierGroup);
    });
  }

  /* ========================================================================
     Seat Selection, Pricing & Summary Updates
     ======================================================================== */
  function getSortedSelectedSeats() {
    return Array.from(selectedSeats.values()).sort((a, b) => {
      if (a.row !== b.row) return a.row.localeCompare(b.row);
      return a.number - b.number;
    });
  }

  function calculatePricing(seatsList) {
    const byCategoryMap = new Map();
    let totalAmount = 0;

    seatsList.forEach((seat) => {
      totalAmount += seat.price;
      const existing = byCategoryMap.get(seat.categoryId) || {
        categoryId: seat.categoryId,
        categoryLabel: seat.categoryLabel,
        unitPrice: seat.price,
        count: 0,
        subtotal: 0
      };
      existing.count += 1;
      existing.subtotal += seat.price;
      byCategoryMap.set(seat.categoryId, existing);
    });

    return {
      quantity: seatsList.length,
      breakdown: Array.from(byCategoryMap.values()),
      ticketSubtotal: totalAmount,
      totalAmount,
      currencySymbol: apiConfig.currencySymbol
    };
  }

  function updateSeatButtonVisual(seatId) {
    const btn = seatMapContainerEl.querySelector(`[data-seat-id="${seatId}"]`);
    if (!btn) return;
    const seat = seatCatalog.find((s) => s.id === seatId);
    if (!seat) return;

    const isSelected = selectedSeats.has(seatId);
    btn.classList.toggle('is-selected', isSelected);
    btn.setAttribute('aria-pressed', String(isSelected));
    btn.setAttribute(
      'aria-label',
      `Row ${seat.row} Seat ${seat.number}, ${seat.categoryLabel}, ${formatCurrency(seat.price)}, ${
        seat.status === 'booked' ? 'Unavailable' : isSelected ? 'Selected' : 'Available'
      }`
    );
  }

  function updateBookingSummary() {
    const sortedSeats = getSortedSelectedSeats();
    const pricing = calculatePricing(sortedSeats);
    const maxLimit = apiConfig.maxSeatsPerBooking || 8;
    const hasSelection = sortedSeats.length > 0;

    seatLimitBadgeEl.textContent = `${pricing.quantity} / ${maxLimit} Selected`;
    summaryTicketBadgeEl.textContent = `${pricing.quantity} ${pricing.quantity === 1 ? 'Ticket' : 'Tickets'}`;
    summaryQuantityEl.textContent = String(pricing.quantity);
    summaryTotalAmountEl.textContent = formatCurrency(pricing.totalAmount);

    toolbarClearBtn.disabled = !hasSelection;
    summaryClearBtn.disabled = !hasSelection;
    continuePaymentBtn.disabled = !hasSelection;

    noSeatsMessageEl.hidden = hasSelection;
    selectedSeatsListEl.hidden = !hasSelection;

    if (hasSelection) {
      selectedSeatsListEl.innerHTML = '';
      sortedSeats.forEach((seat) => {
        const chip = document.createElement('span');
        chip.className = 'selected-seat-chip';
        chip.innerHTML = `
          <span>${seat.id}</span>
          <span class="chip-tier-tag">${seat.categoryLabel} &bull; ${formatCurrency(seat.price)}</span>
        `;

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'chip-remove-btn';
        removeBtn.setAttribute('aria-label', `Deselect seat ${seat.id}`);
        removeBtn.innerHTML = '&times;';
        removeBtn.addEventListener('click', () => handleSeatToggle(seat.id));

        chip.appendChild(removeBtn);
        selectedSeatsListEl.appendChild(chip);
      });

      categoryBreakdownEl.innerHTML = '';
      pricing.breakdown.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'pricing-row pricing-muted';
        row.innerHTML = `
          <span>${item.categoryLabel} (${item.count} &times; ${formatCurrency(item.unitPrice)})</span>
          <strong>${formatCurrency(item.subtotal)}</strong>
        `;
        categoryBreakdownEl.appendChild(row);
      });
    } else {
      selectedSeatsListEl.innerHTML = '';
      categoryBreakdownEl.innerHTML = `
        <div class="pricing-row pricing-muted">
          <span>Ticket Price</span>
          <span>${formatCurrency(0)}</span>
        </div>
      `;
    }
  }

  function handleSeatToggle(seatId) {
    const seat = seatCatalog.find((s) => s.id === seatId);
    if (!seat) return;

    // Guard against unavailable/booked seats
    if (seat.status !== 'available') {
      showInlineAlert(`Seat ${seat.id} is unavailable and cannot be selected.`);
      return;
    }

    if (selectedSeats.has(seatId)) {
      selectedSeats.delete(seatId);
      clearInlineAlert();
    } else {
      const maxLimit = apiConfig.maxSeatsPerBooking || 8;
      if (selectedSeats.size >= maxLimit) {
        const limitMsg = `Maximum ${maxLimit} seats allowed per booking. Deselect a seat to choose another.`;
        showInlineAlert(limitMsg);
        notify(limitMsg);
        return;
      }
      selectedSeats.set(seatId, seat);
      clearInlineAlert();
    }

    updateSeatButtonVisual(seatId);
    updateBookingSummary();
  }

  function clearAllSelectedSeats() {
    if (selectedSeats.size === 0) return;
    const previouslySelected = Array.from(selectedSeats.keys());
    selectedSeats.clear();
    clearInlineAlert();
    previouslySelected.forEach((id) => updateSeatButtonVisual(id));
    updateBookingSummary();
    notify('Seat selection cleared.');
  }

  /* ========================================================================
     Load / Refresh Availability & Checkout Handoff
     ======================================================================== */
  async function loadAndRenderSeats(isRefresh = false) {
    try {
      const availability = await BookingAPI.fetchSeatAvailability(currentContext);
      seatCatalog = buildSeatCatalog(availability.unavailableSet);

      // Remove any selected seat that became unavailable on refresh
      let removedConflicts = [];
      if (selectedSeats.size > 0) {
        Array.from(selectedSeats.keys()).forEach((seatId) => {
          if (availability.unavailableSet.has(seatId)) {
            selectedSeats.delete(seatId);
            removedConflicts.push(seatId);
          }
        });
      }

      renderSeatMap();
      updateBookingSummary();

      if (removedConflicts.length > 0) {
        const msg = `Seat(s) ${removedConflicts.join(', ')} became unavailable and were removed from your selection.`;
        showInlineAlert(msg);
        notify(msg);
      } else if (isRefresh) {
        notify('Seat availability refreshed.');
      }
    } catch (err) {
      showInlineAlert(err.message || 'Failed to load seat availability.');
      notify(err.message || 'Unable to load seat map.');
    }
  }

  function openPaymentHandoffModal(draftPayload) {
    activeDraftId = draftPayload.bookingDraftId;
    if (handoffReleaseBtn) {
      handoffReleaseBtn.hidden = BookingAPI.getMode() !== 'FLASK_API';
    }
    const seatLabels = draftPayload.seats.map((s) => `${s.seatId} (${s.category})`).join(', ');
    handoffSummaryBoxEl.innerHTML = `
      <div class="handoff-kv">
        <span>Draft Reference</span>
        <strong>${draftPayload.bookingDraftId}</strong>
      </div>
      <div class="handoff-kv">
        <span>Status</span>
        <strong>${draftPayload.status}</strong>
      </div>
      <div class="handoff-kv">
        <span>Movie</span>
        <strong>${draftPayload.movie.title} (${draftPayload.movie.format})</strong>
      </div>
      <div class="handoff-kv">
        <span>Theatre &amp; Showtime</span>
        <strong>${draftPayload.theatre.name} &bull; ${draftPayload.showtime}</strong>
      </div>
      <div class="handoff-kv">
        <span>Selected Seats (${draftPayload.pricing.quantity})</span>
        <strong>${seatLabels}</strong>
      </div>
      <div class="handoff-kv">
        <span>Total Amount</span>
        <strong>${formatCurrency(draftPayload.pricing.totalAmount)}</strong>
      </div>
    `;
    handoffPayloadPreviewEl.textContent = JSON.stringify(draftPayload, null, 2);
    handoffModalEl.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closePaymentHandoffModal() {
    handoffModalEl.classList.remove('open');
    document.body.style.overflow = '';
  }

  async function handleContinueToPayment() {
    const sortedSeats = getSortedSelectedSeats();
    if (!sortedSeats.length) {
      showInlineAlert('Please select at least one seat before continuing to payment.');
      return;
    }

    const pricing = calculatePricing(sortedSeats);
    continuePaymentBtn.disabled = true;

    try {
      const draftPayload = await BookingAPI.createPendingHold(currentContext, sortedSeats, pricing);

      // Navigate to Phase 7 Snacks & Beverages step first (retaining bookingDraftId), else payment
      const nextTargetUrl = apiConfig.snacksPageUrl || apiConfig.paymentPageUrl;
      if (nextTargetUrl) {
        const targetUrl = new URL(nextTargetUrl, window.location.href);
        targetUrl.searchParams.set('bookingDraftId', draftPayload.bookingDraftId);
        window.location.href = targetUrl.toString();
        return;
      }

      // Otherwise show transparent Phase 7 Handoff preview (no fake payment success)
      openPaymentHandoffModal(draftPayload);
    } catch (err) {
      if (err.code === 'SEAT_CONFLICT') {
        await loadAndRenderSeats(false);
      }
      showInlineAlert(err.message || 'Unable to proceed to payment.');
      notify(err.message || 'Checkout validation failed.');
    } finally {
      continuePaymentBtn.disabled = selectedSeats.size === 0;
    }
  }

  /* ========================================================================
     Event Binding & Initialization
     ======================================================================== */
  function bindEvents() {
    theatreSelectEl.addEventListener('change', (e) => {
      const nextTheatre = currentContext.cityTheatres.find((t) => t.id === e.target.value);
      if (!nextTheatre) return;

      currentContext.theatre = nextTheatre;
      if (!nextTheatre.showtimes.includes(currentContext.showtime)) {
        currentContext.showtime = nextTheatre.showtimes[0] || '10:30 AM';
      }
      currentContext.showtimeIndex = nextTheatre.showtimes.indexOf(currentContext.showtime);

      selectedSeats.clear();
      clearInlineAlert();
      saveBookingContext(currentContext);
      syncUrlWithContext(currentContext);
      renderContextHeader();
      loadAndRenderSeats();
      notify(`Theatre changed to ${nextTheatre.name}.`);
    });

    refreshSeatsBtn.addEventListener('click', () => loadAndRenderSeats(true));
    toolbarClearBtn.addEventListener('click', clearAllSelectedSeats);
    summaryClearBtn.addEventListener('click', clearAllSelectedSeats);
    continuePaymentBtn.addEventListener('click', handleContinueToPayment);

    handoffCloseBtn.addEventListener('click', closePaymentHandoffModal);
    handoffModifyBtn.addEventListener('click', closePaymentHandoffModal);
    if (handoffReleaseBtn) {
      handoffReleaseBtn.addEventListener('click', async () => {
        if (!activeDraftId) return;
        handoffReleaseBtn.disabled = true;
        try {
          await BookingAPI.releasePendingHold(activeDraftId);
          sessionStorage.removeItem(PENDING_BOOKING_KEY);
          activeDraftId = null;
          selectedSeats.clear();
          closePaymentHandoffModal();
          await loadAndRenderSeats(false);
          notify('Temporary seat hold released.');
        } catch (err) {
          notify(err.message || 'Could not release hold.');
        } finally {
          handoffReleaseBtn.disabled = false;
        }
      });
    }
    handoffModalEl.addEventListener('click', (e) => {
      if (e.target === handoffModalEl) closePaymentHandoffModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && handoffModalEl.classList.contains('open')) {
        closePaymentHandoffModal();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    currentContext = resolveInitialContext();
    saveBookingContext(currentContext);
    syncUrlWithContext(currentContext);
    renderContextHeader();
    bindEvents();
    await BookingAPI.detectBackendMode();
    renderContextHeader();
    await loadAndRenderSeats();
  });
})();
