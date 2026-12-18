/**
 * MOVIE MAGIC - Booking Summary & Confirmation Controller
 * ---------------------------------------------------------------------------
 * Displays complete movie, theatre, showtime, seat-by-seat pricing, snack
 * items, and final booking total, then confirms the booking directly against
 * the Flask + DynamoDB backend without any payment gateway integration.
 */
(function () {
  const PENDING_BOOKING_KEY = 'movieMagic_pendingBooking';

  const apiClient = window.MovieMagicApiClient;
  const movieStore = window.MovieMagicMovieStore;
  const ui = window.MovieMagicUI;

  let activeDraft = null;
  let countdownInterval = null;

  // DOM References
  const stateLoadingEl = document.getElementById('stateLoading');
  const statePendingEl = document.getElementById('statePending');
  const stateSuccessEl = document.getElementById('stateSuccess');
  const stateExpiredEl = document.getElementById('stateExpired');

  const bookingInfoBannerEl = document.getElementById('bookingInfoBanner');
  const bookingInfoBannerTextEl = document.getElementById('bookingInfoBannerText');
  const holdCountdownTextEl = document.getElementById('holdCountdownText');
  const bookingInlineAlertEl = document.getElementById('bookingInlineAlert');

  const confirmBookingBtn = document.getElementById('confirmBookingBtn');
  const refreshBookingStatusBtn = document.getElementById('refreshBookingStatusBtn');
  const cancelAndReleaseBtn = document.getElementById('cancelAndReleaseBtn');
  const backToSnacksLinkEl = document.getElementById('backToSnacksLink');

  // Detailed summary DOM
  const detailMovieTitleEl = document.getElementById('detailMovieTitle');
  const detailTheatreNameEl = document.getElementById('detailTheatreName');
  const detailDateShowtimeEl = document.getElementById('detailDateShowtime');
  const detailSeatNumbersEl = document.getElementById('detailSeatNumbers');
  const detailSeatCountEl = document.getElementById('detailSeatCount');
  const detailPricePerSeatEl = document.getElementById('detailPricePerSeat');
  const detailTicketTotalEl = document.getElementById('detailTicketTotal');
  const detailSnacksListEl = document.getElementById('detailSnacksList');
  const detailFinalTotalEl = document.getElementById('detailFinalTotal');

  // Cost summary card DOM
  const summaryStatusPillEl = document.getElementById('summaryStatusPill');
  const summaryDraftIdEl = document.getElementById('summaryDraftId');
  const summaryMovieTitleEl = document.getElementById('summaryMovieTitle');
  const summaryTheatreNameEl = document.getElementById('summaryTheatreName');
  const summaryDateShowtimeEl = document.getElementById('summaryDateShowtime');
  const summarySeatsEl = document.getElementById('summarySeats');
  const summarySeatCountBadgeEl = document.getElementById('summarySeatCountBadge');
  const summarySnacksListEl = document.getElementById('summarySnacksList');
  const summaryTicketAmountEl = document.getElementById('summaryTicketAmount');
  const summarySnacksAmountEl = document.getElementById('summarySnacksAmount');
  const summaryFeesAmountEl = document.getElementById('summaryFeesAmount');
  const summaryTotalAmountEl = document.getElementById('summaryTotalAmount');

  // Confirmation & Expired DOM
  const successDetailsGridEl = document.getElementById('successDetailsGrid');
  const expiredStatusPillEl = document.getElementById('expiredStatusPill');
  const expiredTitleEl = document.getElementById('expiredTitle');
  const expiredSubtitleEl = document.getElementById('expiredSubtitle');

  function notify(msg) {
    if (ui && typeof ui.showToast === 'function') {
      ui.showToast(msg);
    }
  }

  function formatCurrency(amount) {
    return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
  }

  function showOnlySection(sectionName) {
    stateLoadingEl.hidden = sectionName !== 'loading';
    statePendingEl.hidden = sectionName !== 'pending';
    stateSuccessEl.hidden = sectionName !== 'success';
    stateExpiredEl.hidden = sectionName !== 'expired';
  }

  function showInlineAlert(msg) {
    if (!bookingInlineAlertEl) return;
    bookingInlineAlertEl.textContent = msg;
    bookingInlineAlertEl.hidden = false;
  }

  function clearInlineAlert() {
    if (!bookingInlineAlertEl) return;
    bookingInlineAlertEl.hidden = true;
    bookingInlineAlertEl.textContent = '';
  }

  function readSessionDraft() {
    try {
      const raw = sessionStorage.getItem(PENDING_BOOKING_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function resolveMovieTitle(movieId, fallbackDraft) {
    if (fallbackDraft && fallbackDraft.movie && fallbackDraft.movie.title) {
      return fallbackDraft.movie.title;
    }
    if (movieStore) {
      const found = movieStore.getMovieById(movieId);
      if (found) return found.title;
    }
    return movieId || 'Selected Movie';
  }

  function resolveTheatreName(theatreId, fallbackDraft) {
    if (fallbackDraft && fallbackDraft.theatre && fallbackDraft.theatre.name) {
      return fallbackDraft.theatre.name;
    }
    const theatresMap = window.MOVIE_MAGIC_DEMO_THEATRES || {};
    for (const list of Object.values(theatresMap)) {
      const match = list.find((t) => t.id === theatreId);
      if (match) return match.name;
    }
    return theatreId || 'Selected Theatre';
  }

  function formatPerSeatPricing(seatDetails, seatIds, ticketAmount) {
    if (Array.isArray(seatDetails) && seatDetails.length > 0) {
      const grouped = new Map();
      seatDetails.forEach((s) => {
        const key = `${s.category || 'Standard'} (${formatCurrency(s.price)})`;
        grouped.set(key, (grouped.get(key) || 0) + 1);
      });
      return Array.from(grouped.entries())
        .map(([label, qty]) => `${qty} × ${label}`)
        .join(', ');
    }
    if (seatIds.length > 0 && ticketAmount > 0) {
      return `${formatCurrency(Math.round(ticketAmount / seatIds.length))} avg per seat`;
    }
    return '—';
  }

  function renderPendingSummary() {
    const seats = Array.isArray(activeDraft.seatIds)
      ? activeDraft.seatIds
      : (activeDraft.seats || []).map((s) => s.seatId);
    const seatDetails = Array.isArray(activeDraft.seatDetails) ? activeDraft.seatDetails : [];
    const snacks = Array.isArray(activeDraft.snacks) ? activeDraft.snacks : [];

    const ticketAmount = Number(
      activeDraft.ticketAmount ??
        activeDraft.pricing?.ticketAmount ??
        activeDraft.pricing?.ticketSubtotal ??
        activeDraft.totalAmount ??
        0
    );
    const snacksAmount = Number(
      activeDraft.snacksAmount ?? activeDraft.pricing?.snacksAmount ?? 0
    );
    const feesAmount =
      Number(activeDraft.convenienceFee || 0) + Number(activeDraft.taxAmount || 0);
    const finalTotal = Number(activeDraft.totalAmount ?? ticketAmount + snacksAmount + feesAmount);
    const seatCount = seats.length;
    const perSeatText = formatPerSeatPricing(seatDetails, seats, ticketAmount);

    const snacksHtml =
      snacks.length === 0
        ? '<span class="summary-snacks-empty">No snacks added</span>'
        : snacks
            .map(
              (s) =>
                `<div class="summary-snack-line"><span>${s.snackName || s.name} &times; ${s.quantity}</span><span>${formatCurrency(s.lineTotal)}</span></div>`
            )
            .join('');

    // Left panel detailed breakdown
    if (detailMovieTitleEl) detailMovieTitleEl.textContent = activeDraft.movieTitle;
    if (detailTheatreNameEl) detailTheatreNameEl.textContent = activeDraft.theatreName;
    if (detailDateShowtimeEl) detailDateShowtimeEl.textContent = `${activeDraft.date} • ${activeDraft.showtime}`;
    if (detailSeatNumbersEl) detailSeatNumbersEl.textContent = seats.join(', ');
    if (detailSeatCountEl) detailSeatCountEl.textContent = `${seatCount} ${seatCount === 1 ? 'Seat' : 'Seats'}`;
    if (detailPricePerSeatEl) detailPricePerSeatEl.textContent = perSeatText;
    if (detailTicketTotalEl) detailTicketTotalEl.textContent = formatCurrency(ticketAmount);
    if (detailSnacksListEl) detailSnacksListEl.innerHTML = snacksHtml;
    if (detailFinalTotalEl) detailFinalTotalEl.textContent = formatCurrency(finalTotal);

    // Right cost summary card
    summaryStatusPillEl.textContent = activeDraft.status || 'PENDING';
    summaryDraftIdEl.textContent = activeDraft.bookingDraftId;
    summaryMovieTitleEl.textContent = activeDraft.movieTitle;
    summaryTheatreNameEl.textContent = activeDraft.theatreName;
    summaryDateShowtimeEl.textContent = `${activeDraft.date} • ${activeDraft.showtime}`;
    summarySeatsEl.textContent = seats.join(', ');
    if (summarySeatCountBadgeEl) {
      summarySeatCountBadgeEl.textContent = `${seatCount} ${seatCount === 1 ? 'Seat' : 'Seats'}`;
    }
    if (summarySnacksListEl) summarySnacksListEl.innerHTML = snacksHtml;
    if (summaryTicketAmountEl) summaryTicketAmountEl.textContent = formatCurrency(ticketAmount);
    if (summarySnacksAmountEl) summarySnacksAmountEl.textContent = formatCurrency(snacksAmount);
    if (summaryFeesAmountEl) summaryFeesAmountEl.textContent = formatCurrency(feesAmount);
    summaryTotalAmountEl.textContent = formatCurrency(finalTotal);

    if (backToSnacksLinkEl && activeDraft.bookingDraftId) {
      backToSnacksLinkEl.href = `snacks.html?bookingDraftId=${encodeURIComponent(activeDraft.bookingDraftId)}`;
    }
  }

  function renderSuccessScreen(confirmed) {
    stopCountdown();
    const seats = Array.isArray(confirmed.seatIds) ? confirmed.seatIds : [];
    const snacks = Array.isArray(confirmed.snackItems) ? confirmed.snackItems : [];
    const snacksLabel = snacks.length
      ? snacks.map((s) => `${s.snackName || s.name} × ${s.quantity} (${formatCurrency(s.lineTotal)})`).join(', ')
      : 'None';
    const perSeatText = formatPerSeatPricing(
      confirmed.seatDetails || activeDraft.seatDetails,
      seats,
      confirmed.ticketAmount ?? activeDraft.ticketAmount
    );

    successDetailsGridEl.innerHTML = `
      <div class="detail-kv"><span>Booking Reference</span><strong>${confirmed.bookingDraftId}</strong></div>
      <div class="detail-kv"><span>Confirmation Code</span><strong>${confirmed.confirmationCode || confirmed.bookingDraftId}</strong></div>
      <div class="detail-kv"><span>Movie &amp; Theatre</span><strong>${confirmed.movieTitle || activeDraft.movieTitle} &bull; ${confirmed.theatreName || activeDraft.theatreName}</strong></div>
      <div class="detail-kv"><span>Show Date &amp; Time</span><strong>${confirmed.date || activeDraft.date} &bull; ${confirmed.showtime || activeDraft.showtime}</strong></div>
      <div class="detail-kv"><span>Seats (${seats.length})</span><strong>${seats.join(', ')} (${perSeatText})</strong></div>
      <div class="detail-kv"><span>Snacks &amp; Final Total</span><strong>${snacksLabel} &bull; Total: ${formatCurrency(confirmed.totalAmount ?? activeDraft.totalAmount)}</strong></div>
    `;
    sessionStorage.removeItem(PENDING_BOOKING_KEY);
    try {
      const localList = JSON.parse(localStorage.getItem('movieMagic_localBookings') || '[]');
      const filtered = Array.isArray(localList)
        ? localList.filter((b) => b.bookingDraftId !== confirmed.bookingDraftId)
        : [];
      filtered.unshift({
        bookingDraftId: confirmed.bookingDraftId,
        confirmationCode: confirmed.confirmationCode || confirmed.bookingDraftId,
        movieId: activeDraft.movieId || '',
        movieTitle: confirmed.movieTitle || activeDraft.movieTitle,
        theatreName: confirmed.theatreName || activeDraft.theatreName,
        date: confirmed.date || activeDraft.date,
        showtime: confirmed.showtime || activeDraft.showtime,
        seatIds: seats,
        snackItems: snacks,
        totalAmount: confirmed.totalAmount ?? activeDraft.totalAmount,
        status: 'CONFIRMED'
      });
      localStorage.setItem('movieMagic_localBookings', JSON.stringify(filtered.slice(0, 20)));
    } catch {}

    const dlBtn = document.getElementById('downloadTicketBtn');
    if (dlBtn) {
      dlBtn.onclick = () => {
        const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>MOVIE MAGIC Ticket</title><style>body{font-family:system-ui,sans-serif;background:#080808;color:#fff;padding:32px}.card{max-width:560px;margin:0 auto;background:#141414;border:2px solid #FFD600;border-radius:14px;padding:26px}.h{color:#FFD600;font-weight:800;font-size:20px;margin-bottom:14px}.r{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid #333}</style></head><body><div class="card"><div class="h">MOVIE MAGIC &bull; BOOKING CONFIRMED</div><div class="r"><span>Booking Ref</span><strong>${confirmed.bookingDraftId}</strong></div><div class="r"><span>Confirmation Code</span><strong>${confirmed.confirmationCode || confirmed.bookingDraftId}</strong></div><div class="r"><span>Movie</span><strong>${confirmed.movieTitle || activeDraft.movieTitle}</strong></div><div class="r"><span>Theatre</span><strong>${confirmed.theatreName || activeDraft.theatreName}</strong></div><div class="r"><span>Showtime</span><strong>${confirmed.date || activeDraft.date} &bull; ${confirmed.showtime || activeDraft.showtime}</strong></div><div class="r"><span>Seats (${seats.length})</span><strong>${seats.join(', ')}</strong></div><div class="r"><span>Snacks</span><strong>${snacksLabel}</strong></div><div class="r"><span>Total Booking Amount</span><strong>₹${Number(confirmed.totalAmount ?? activeDraft.totalAmount ?? 0).toLocaleString('en-IN')}</strong></div></div></body></html>`;
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `MovieMagic-Ticket-${confirmed.bookingDraftId}.html`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      };
    }
    showOnlySection('success');
  }

  function renderExpiredOrCancelled(statusLabel, title, subtitle) {
    stopCountdown();
    if (summaryStatusPillEl) summaryStatusPillEl.textContent = statusLabel;
    expiredStatusPillEl.textContent = statusLabel;
    expiredTitleEl.textContent = title;
    expiredSubtitleEl.textContent = subtitle;
    showOnlySection('expired');
  }

  function stopCountdown() {
    if (countdownInterval) {
      window.clearInterval(countdownInterval);
      countdownInterval = null;
    }
  }

  function startHoldCountdown(expiresIso) {
    stopCountdown();
    if (!expiresIso) {
      holdCountdownTextEl.textContent = '05:00';
      return;
    }
    const targetMs = new Date(expiresIso).getTime();

    const tick = () => {
      const remainingSec = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
      const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
      const secs = String(remainingSec % 60).padStart(2, '0');
      holdCountdownTextEl.textContent = `${mins}:${secs}`;
      if (remainingSec <= 0) {
        stopCountdown();
        refreshBookingStatus();
      }
    };
    tick();
    countdownInterval = window.setInterval(tick, 1000);
  }

  async function refreshBookingStatus() {
    if (!activeDraft || !apiClient) return;
    try {
      const serverBooking = await apiClient.request(
        `/bookings/${encodeURIComponent(activeDraft.bookingDraftId)}`,
        { method: 'GET' }
      );
      activeDraft.status = serverBooking.status;
      activeDraft.confirmationCode = serverBooking.confirmationCode;
      activeDraft.holdExpiresAt = serverBooking.holdExpiresAt;
      activeDraft.seatIds = serverBooking.seatIds;
      activeDraft.seatDetails = serverBooking.seatDetails || [];
      activeDraft.ticketAmount = serverBooking.ticketAmount ?? serverBooking.totalAmount;
      activeDraft.snacksAmount = serverBooking.snacksAmount || 0;
      activeDraft.convenienceFee = serverBooking.convenienceFee || 0;
      activeDraft.taxAmount = serverBooking.taxAmount || 0;
      activeDraft.snacks = serverBooking.snackItems || [];
      activeDraft.totalAmount = serverBooking.totalAmount;
      if (serverBooking.movieTitle) activeDraft.movieTitle = serverBooking.movieTitle;
      if (serverBooking.theatreName) activeDraft.theatreName = serverBooking.theatreName;

      if (serverBooking.status === 'CONFIRMED') {
        renderSuccessScreen(serverBooking);
        return;
      }
      if (serverBooking.status === 'EXPIRED') {
        sessionStorage.removeItem(PENDING_BOOKING_KEY);
        renderExpiredOrCancelled(
          'EXPIRED',
          'Seat Hold Expired',
          'Your 5-minute temporary seat hold expired before booking confirmation, and seats were released.'
        );
        return;
      }
      if (serverBooking.status === 'CANCELLED' || serverBooking.status === 'FAILED') {
        sessionStorage.removeItem(PENDING_BOOKING_KEY);
        renderExpiredOrCancelled(
          serverBooking.status,
          'Booking Hold Released',
          'This seat hold was cancelled or released. Select seats again to start a new booking.'
        );
        return;
      }

      if (bookingInfoBannerEl) bookingInfoBannerEl.classList.add('is-configured');
      if (bookingInfoBannerTextEl) {
        bookingInfoBannerTextEl.textContent =
          'Booking summary verified with Flask & Amazon DynamoDB. Click Confirm Booking to finalize your tickets.';
      }

      renderPendingSummary();
      startHoldCountdown(activeDraft.holdExpiresAt);
      showOnlySection('pending');
    } catch (err) {
      if (err.status === 404) {
        renderExpiredOrCancelled(
          'NOT FOUND',
          'Booking Draft Not Found',
          'This booking draft does not exist on the backend. Please select seats again.'
        );
      } else {
        showInlineAlert(err.message || 'Unable to refresh booking summary. Ensure Flask API is running.');
      }
    }
  }

  async function confirmBookingNow() {
    clearInlineAlert();
    if (!activeDraft || !apiClient) return;

    confirmBookingBtn.disabled = true;
    try {
      const confirmed = await apiClient.confirmBooking(activeDraft.bookingDraftId);
      renderSuccessScreen(confirmed);
      notify('Booking confirmed! Your seats are now BOOKED.');
    } catch (err) {
      showInlineAlert(err.message || 'Could not confirm booking.');
      notify(err.message || 'Booking confirmation failed.');
    } finally {
      confirmBookingBtn.disabled = false;
    }
  }

  async function cancelAndReleaseHold() {
    if (!activeDraft || !apiClient) return;
    cancelAndReleaseBtn.disabled = true;
    try {
      await apiClient.request(`/bookings/${encodeURIComponent(activeDraft.bookingDraftId)}`, {
        method: 'DELETE'
      });
      sessionStorage.removeItem(PENDING_BOOKING_KEY);
      renderExpiredOrCancelled(
        'CANCELLED',
        'Seat Hold Cancelled & Released',
        'Your temporary seat hold was cancelled and the seats are immediately available again.'
      );
      notify('Seat hold cancelled and seats released.');
    } catch (err) {
      showInlineAlert(err.message || 'Unable to release seat hold.');
    } finally {
      cancelAndReleaseBtn.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(window.location.search);
    const sessionDraft = readSessionDraft();
    const draftId = params.get('bookingDraftId') || (sessionDraft && sessionDraft.bookingDraftId);

    if (!draftId) {
      renderExpiredOrCancelled(
        'NO DRAFT',
        'No Active Booking Found',
        'Select a movie, showtime, and seats first before confirming your booking.'
      );
      return;
    }

    activeDraft = {
      bookingDraftId: draftId,
      movieTitle: resolveMovieTitle(sessionDraft && sessionDraft.movie && sessionDraft.movie.id, sessionDraft),
      theatreName: resolveTheatreName(sessionDraft && sessionDraft.theatre && sessionDraft.theatre.id, sessionDraft),
      date: (sessionDraft && sessionDraft.date) || '',
      showtime: (sessionDraft && sessionDraft.showtime) || '',
      seatIds: sessionDraft && sessionDraft.seats ? sessionDraft.seats.map((s) => s.seatId) : [],
      seatDetails: sessionDraft && sessionDraft.seats ? sessionDraft.seats : [],
      ticketAmount:
        (sessionDraft && (sessionDraft.ticketAmount ?? sessionDraft.pricing?.ticketAmount ?? sessionDraft.pricing?.ticketSubtotal)) || 0,
      snacksAmount: (sessionDraft && (sessionDraft.snacksAmount ?? sessionDraft.pricing?.snacksAmount)) || 0,
      convenienceFee: (sessionDraft && (sessionDraft.convenienceFee ?? sessionDraft.pricing?.convenienceFee)) || 0,
      taxAmount: (sessionDraft && (sessionDraft.taxAmount ?? sessionDraft.pricing?.taxAmount)) || 0,
      snacks: (sessionDraft && sessionDraft.snacks) || [],
      totalAmount: sessionDraft && sessionDraft.pricing ? sessionDraft.pricing.totalAmount : 0,
      holdExpiresAt: sessionDraft ? sessionDraft.holdExpiresAt : null,
      status: (sessionDraft && sessionDraft.status) || 'PENDING'
    };

    await refreshBookingStatus();

    confirmBookingBtn.addEventListener('click', confirmBookingNow);
    refreshBookingStatusBtn.addEventListener('click', refreshBookingStatus);
    cancelAndReleaseBtn.addEventListener('click', cancelAndReleaseHold);
  });
})();
