/**
 * MOVIE MAGIC - Phase 7 Snacks & Beverages Booking Controller
 * ---------------------------------------------------------------------------
 * Handles:
 * - Resolving real booking draft (movie, poster, theatre, date, showtime, seats)
 * - Loading categories & 23 snack items from Flask API or structured catalog
 * - Live category filtering, veg toggle, and search
 * - Add / Increase (+) / Decrease (-) / Remove / Clear Cart without negative qtys
 * - Persisting snacks cart to sessionStorage and Flask + DynamoDB POST/DELETE APIs
 * - Sticky bottom booking summary with Skip Snacks and Continue to Payment
 */
(function () {
  const PENDING_BOOKING_KEY = 'movieMagic_pendingBooking';
  const SNACK_CART_PREFIX = 'movieMagic_snacksCart_';
  const FALLBACK_POSTER = 'images/posters/crimson-horizon.svg';
  const FALLBACK_SNACK_IMG = 'images/snacks/fallback-snack.svg';

  const apiClient = window.MovieMagicApiClient;
  const movieStore = window.MovieMagicMovieStore;
  const ui = window.MovieMagicUI;
  const apiConfig = window.MOVIE_MAGIC_API_CONFIG || {
    mode: 'AUTO',
    paymentPageUrl: 'payment.html',
    currencySymbol: '₹',
    convenienceFeePerTicket: 0,
    taxPercent: 0
  };

  // Runtime state
  let backendOnline = false;
  let activeDraft = null;
  let categories = [];
  let catalog = [];
  let cart = new Map(); // Map<snackId, quantity>
  let activeCategory = 'all';
  let vegOnly = false;
  let searchQuery = '';
  let countdownInterval = null;

  // DOM References
  const snacksModeBadgeEl = document.getElementById('snacksModeBadge');
  const snacksHoldTimerEl = document.getElementById('snacksHoldTimer');
  const backToSeatsBtn = document.getElementById('backToSeatsBtn');
  const snacksDraftAlertEl = document.getElementById('snacksDraftAlert');
  const snacksDraftAlertTitleEl = document.getElementById('snacksDraftAlertTitle');
  const snacksDraftAlertMsgEl = document.getElementById('snacksDraftAlertMsg');

  const ctxMoviePosterEl = document.getElementById('ctxMoviePoster');
  const ctxDraftPillEl = document.getElementById('ctxDraftPill');
  const ctxMovieFormatEl = document.getElementById('ctxMovieFormat');
  const ctxMovieTitleEl = document.getElementById('ctxMovieTitle');
  const ctxMovieMetaEl = document.getElementById('ctxMovieMeta');
  const ctxTheatreNameEl = document.getElementById('ctxTheatreName');
  const ctxScreenCityEl = document.getElementById('ctxScreenCity');
  const ctxShowtimeEl = document.getElementById('ctxShowtime');
  const ctxDateEl = document.getElementById('ctxDate');
  const ctxTicketCountEl = document.getElementById('ctxTicketCount');
  const ctxSelectedSeatsEl = document.getElementById('ctxSelectedSeats');
  const ctxTicketAmountEl = document.getElementById('ctxTicketAmount');

  const categoryTabsEl = document.getElementById('categoryTabs');
  const snackSearchInputEl = document.getElementById('snackSearchInput');
  const vegOnlyBtn = document.getElementById('vegOnlyBtn');
  const activeCategoryHeadingEl = document.getElementById('activeCategoryHeading');
  const activeCategoryTaglineEl = document.getElementById('activeCategoryTagline');
  const visibleItemsCountEl = document.getElementById('visibleItemsCount');
  const snacksGridEl = document.getElementById('snacksGrid');
  const emptyMenuStateEl = document.getElementById('emptyMenuState');
  const resetMenuFiltersBtn = document.getElementById('resetMenuFiltersBtn');

  const cartItemCountBadgeEl = document.getElementById('cartItemCountBadge');
  const clearCartBtn = document.getElementById('clearCartBtn');
  const emptyCartBoxEl = document.getElementById('emptyCartBox');
  const cartItemsListEl = document.getElementById('cartItemsList');
  const panelTicketQtyEl = document.getElementById('panelTicketQty');
  const panelTicketAmountEl = document.getElementById('panelTicketAmount');
  const panelSnacksAmountEl = document.getElementById('panelSnacksAmount');
  const panelFeesAmountEl = document.getElementById('panelFeesAmount');
  const panelFinalTotalEl = document.getElementById('panelFinalTotal');

  const stickySnacksCountEl = document.getElementById('stickySnacksCount');
  const stickyTicketAmountEl = document.getElementById('stickyTicketAmount');
  const stickySnacksAmountEl = document.getElementById('stickySnacksAmount');
  const stickyFeesAmountEl = document.getElementById('stickyFeesAmount');
  const stickyFinalTotalEl = document.getElementById('stickyFinalTotal');
  const skipSnacksBtn = document.getElementById('skipSnacksBtn');
  const continueToPaymentBtn = document.getElementById('continueToPaymentBtn');

  function notify(msg) {
    if (ui && typeof ui.showToast === 'function') {
      ui.showToast(msg);
    }
  }

  function formatCurrency(amount) {
    const num = Math.max(0, Number(amount || 0));
    return `₹${num.toLocaleString('en-IN')}`;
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

  function readSessionDraft() {
    try {
      const raw = sessionStorage.getItem(PENDING_BOOKING_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSessionDraft(draft) {
    if (!draft) return;
    try {
      sessionStorage.setItem(PENDING_BOOKING_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota issues
    }
  }

  function getCartStorageKey(draftId) {
    return `${SNACK_CART_PREFIX}${draftId || 'default'}`;
  }

  function persistCartLocally() {
    if (!activeDraft || !activeDraft.bookingDraftId) return;
    const summary = computeTotals();
    const serialized = summary.items.map((item) => ({
      snackId: item.snackId,
      name: item.name,
      categoryId: item.categoryId,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal
    }));
    try {
      sessionStorage.setItem(getCartStorageKey(activeDraft.bookingDraftId), JSON.stringify(serialized));
    } catch {
      // Ignore storage issues
    }

    activeDraft.snacks = serialized;
    activeDraft.pricing = {
      ...(activeDraft.pricing || {}),
      quantity: activeDraft.seatIds.length,
      ticketAmount: summary.ticketAmount,
      ticketSubtotal: summary.ticketAmount,
      snacksAmount: summary.snacksAmount,
      convenienceFee: summary.convenienceFee,
      taxAmount: summary.taxAmount,
      feesAndTaxes: summary.feesAndTaxes,
      totalAmount: summary.finalTotal
    };
    saveSessionDraft(activeDraft);
  }

  function restoreCartFromStorage(draftId, backendItems) {
    cart.clear();
    if (Array.isArray(backendItems) && backendItems.length > 0) {
      backendItems.forEach((item) => {
        const qty = Number(item.quantity || 0);
        if (qty > 0 && item.snackId) {
          cart.set(item.snackId, qty);
        }
      });
      return;
    }

    try {
      const raw = sessionStorage.getItem(getCartStorageKey(draftId));
      const parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed)) {
        parsed.forEach((item) => {
          const qty = Number(item.quantity || 0);
          if (qty > 0 && item.snackId) {
            cart.set(item.snackId, qty);
          }
        });
      }
    } catch {
      // Ignore parse errors
    }
  }

  function resolveMovieObject(movieId, fallbackDraft) {
    if (movieStore && movieId) {
      const found = movieStore.getMovieById(movieId);
      if (found) return found;
    }
    const demoList = window.MOVIE_MAGIC_DEMO_MOVIES || [];
    const demoMatch = demoList.find((m) => m.id === movieId);
    if (demoMatch) return demoMatch;
    return (fallbackDraft && fallbackDraft.movie) || {
      id: movieId || '',
      title: 'Selected Movie',
      language: 'Multilingual',
      duration: '',
      format: '2D',
      poster: FALLBACK_POSTER
    };
  }

  function resolveTheatreObject(theatreId, fallbackDraft) {
    const theatresMap = window.MOVIE_MAGIC_DEMO_THEATRES || {};
    for (const [city, list] of Object.entries(theatresMap)) {
      const match = list.find((t) => t.id === theatreId);
      if (match) return { ...match, city };
    }
    return (fallbackDraft && fallbackDraft.theatre) || {
      id: theatreId || '',
      name: theatreId || 'Selected Theatre',
      area: '',
      screenName: 'Audi 01',
      city: 'Hyderabad'
    };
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
      snacksHoldTimerEl.textContent = '05:00';
      return;
    }
    const targetMs = new Date(expiresIso).getTime();
    const tick = () => {
      const remainingSec = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
      const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
      const secs = String(remainingSec % 60).padStart(2, '0');
      snacksHoldTimerEl.textContent = `${mins}:${secs}`;
      if (remainingSec <= 0) {
        stopCountdown();
        showDraftAlert(
          'Seat Hold Expired',
          'Your 5-minute seat hold expired before payment. Please re-select your seats.'
        );
      }
    };
    tick();
    countdownInterval = window.setInterval(tick, 1000);
  }

  function showDraftAlert(title, message, disableCheckout = true) {
    snacksDraftAlertTitleEl.textContent = title;
    snacksDraftAlertMsgEl.textContent = message;
    snacksDraftAlertEl.hidden = false;
    if (disableCheckout) {
      skipSnacksBtn.disabled = true;
      continueToPaymentBtn.disabled = true;
    }
  }

  function computeTotals() {
    const items = [];
    let snacksAmount = 0;
    let totalSnackItems = 0;

    cart.forEach((rawQty, snackId) => {
      const product = catalog.find((p) => p.id === snackId);
      const qty = Math.max(0, Math.floor(Number(rawQty || 0)));
      if (!product || qty <= 0 || Number(product.price) <= 0) return;

      const unitPrice = Number(product.price);
      const lineTotal = unitPrice * qty;
      totalSnackItems += qty;
      snacksAmount += lineTotal;
      items.push({
        snackId: product.id,
        name: product.name,
        categoryId: product.categoryId,
        unitPrice,
        quantity: qty,
        lineTotal
      });
    });

    const ticketAmount = Math.max(
      0,
      Number((activeDraft && (activeDraft.ticketAmount ?? activeDraft.pricing?.ticketAmount ?? activeDraft.pricing?.ticketSubtotal)) || 0)
    );
    const ticketCount = activeDraft && Array.isArray(activeDraft.seatIds) ? activeDraft.seatIds.length : 0;

    let convenienceFee = 0;
    let taxAmount = 0;
    if (backendOnline && activeDraft && activeDraft.serverPricingSynced) {
      convenienceFee = Number(activeDraft.convenienceFee || 0);
      taxAmount = Number(activeDraft.taxAmount || 0);
    } else {
      const feePerTicket = Math.max(0, Number(apiConfig.convenienceFeePerTicket || 0));
      const taxPercent = Math.max(0, Number(apiConfig.taxPercent || 0));
      convenienceFee = feePerTicket * ticketCount;
      taxAmount =
        taxPercent > 0 ? Math.round((ticketAmount + snacksAmount + convenienceFee) * (taxPercent / 100)) : 0;
    }

    const feesAndTaxes = convenienceFee + taxAmount;
    const finalTotal = ticketAmount + snacksAmount + feesAndTaxes;

    return {
      items,
      totalSnackItems,
      ticketCount,
      ticketAmount,
      snacksAmount,
      convenienceFee,
      taxAmount,
      feesAndTaxes,
      finalTotal
    };
  }

  function renderBookingContext() {
    if (!activeDraft) return;
    const movie = activeDraft.movie || resolveMovieObject(activeDraft.movieId, activeDraft);
    const theatre = activeDraft.theatre || resolveTheatreObject(activeDraft.theatreId, activeDraft);
    const seats = activeDraft.seatIds || [];

    ctxMoviePosterEl.src = movie.poster || movie.fallbackPoster || FALLBACK_POSTER;
    ctxMoviePosterEl.alt = `${movie.title} poster`;
    ctxMoviePosterEl.onerror = () => {
      if (ctxMoviePosterEl.dataset.fallbackApplied) return;
      ctxMoviePosterEl.dataset.fallbackApplied = 'true';
      ctxMoviePosterEl.src = movie.fallbackPoster || FALLBACK_POSTER;
    };

    ctxDraftPillEl.textContent = activeDraft.bookingDraftId;
    ctxMovieFormatEl.textContent = movie.format || '2D';
    ctxMovieTitleEl.textContent = movie.title || 'Selected Movie';
    ctxMovieMetaEl.textContent = [movie.language, movie.duration].filter(Boolean).join(' • ') || 'In Cinemas';

    ctxTheatreNameEl.textContent = theatre.name || 'Selected Theatre';
    ctxScreenCityEl.textContent = [theatre.screenName, theatre.city || activeDraft.city].filter(Boolean).join(' • ');
    ctxShowtimeEl.textContent = activeDraft.showtime || '—';
    ctxDateEl.textContent = formatDateDisplay(activeDraft.date);

    ctxTicketCountEl.textContent = String(seats.length);
    ctxSelectedSeatsEl.textContent = seats.length ? seats.join(', ') : 'None';

    const totals = computeTotals();
    ctxTicketAmountEl.textContent = formatCurrency(totals.ticketAmount);

    // Wire Back to Seats link retaining current showtime context
    if (backToSeatsBtn) {
      const seatParams = new URLSearchParams();
      if (movie.id) seatParams.set('movieId', movie.id);
      if (theatre.city || activeDraft.city) seatParams.set('city', theatre.city || activeDraft.city);
      if (theatre.id) seatParams.set('theatreId', theatre.id);
      if (activeDraft.date) seatParams.set('date', activeDraft.date);
      if (activeDraft.showtime) seatParams.set('showtime', activeDraft.showtime);
      backToSeatsBtn.href = `seats.html?${seatParams.toString()}`;
    }
  }

  function renderCategoryTabs() {
    categoryTabsEl.innerHTML = '';

    const allTab = document.createElement('button');
    allTab.type = 'button';
    allTab.className = `category-tab-btn${activeCategory === 'all' ? ' is-active' : ''}`;
    allTab.setAttribute('role', 'tab');
    allTab.setAttribute('aria-selected', String(activeCategory === 'all'));
    allTab.innerHTML = `All Items <span class="cat-tab-count">(${catalog.length})</span>`;
    allTab.addEventListener('click', () => {
      activeCategory = 'all';
      renderCategoryTabs();
      renderMenuGrid();
    });
    categoryTabsEl.appendChild(allTab);

    categories.forEach((cat) => {
      const count = catalog.filter((s) => s.categoryId === cat.id).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `category-tab-btn${activeCategory === cat.id ? ' is-active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(activeCategory === cat.id));
      btn.dataset.categoryId = cat.id;
      btn.innerHTML = `${cat.name} <span class="cat-tab-count">(${count})</span>`;
      btn.addEventListener('click', () => {
        activeCategory = cat.id;
        renderCategoryTabs();
        renderMenuGrid();
      });
      categoryTabsEl.appendChild(btn);
    });
  }

  function getFilteredSnacks() {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      if (activeCategory !== 'all' && item.categoryId !== activeCategory) return false;
      if (vegOnly && !item.veg) return false;
      if (q) {
        const hay = `${item.name} ${item.description} ${item.categoryId} ${item.badge || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderMenuGrid() {
    if (activeCategory === 'all') {
      activeCategoryHeadingEl.textContent = 'All Snacks & Combos';
      activeCategoryTaglineEl.textContent =
        'Fresh cinema food delivered straight to your seat or ready for express pickup.';
    } else {
      const catObj = categories.find((c) => c.id === activeCategory);
      activeCategoryHeadingEl.textContent = (catObj && catObj.name) || 'Snacks';
      activeCategoryTaglineEl.textContent =
        (catObj && catObj.tagline) || 'Freshly prepared for your movie.';
    }

    const filtered = getFilteredSnacks();
    visibleItemsCountEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'Item' : 'Items'}`;
    snacksGridEl.innerHTML = '';

    if (filtered.length === 0) {
      emptyMenuStateEl.hidden = false;
      return;
    }
    emptyMenuStateEl.hidden = true;

    filtered.forEach((item) => {
      const qty = cart.get(item.id) || 0;
      const card = document.createElement('article');
      card.className = `snack-card${qty > 0 ? ' in-cart' : ''}`;
      card.dataset.snackId = item.id;

      const media = document.createElement('div');
      media.className = 'snack-media';

      const img = document.createElement('img');
      img.src = item.imageUrl || FALLBACK_SNACK_IMG;
      img.alt = item.name;
      img.loading = 'lazy';
      img.onerror = () => {
        if (img.dataset.fallbackApplied) return;
        img.dataset.fallbackApplied = 'true';
        img.src = item.fallbackImageUrl || FALLBACK_SNACK_IMG;
      };
      media.appendChild(img);

      if (item.badge) {
        const badge = document.createElement('span');
        badge.className = `snack-badge${item.popular ? ' is-popular' : ''}`;
        badge.textContent = item.badge;
        media.appendChild(badge);
      }

      if (item.servingInfo) {
        const srv = document.createElement('span');
        srv.className = 'snack-serving-pill';
        srv.textContent = item.servingInfo;
        media.appendChild(srv);
      }

      const body = document.createElement('div');
      body.className = 'snack-card-body';

      const titleRow = document.createElement('div');
      titleRow.className = 'snack-title-row';

      const dot = document.createElement('span');
      dot.className = `diet-dot ${item.veg ? 'diet-veg' : 'diet-nonveg'}`;
      dot.title = item.veg ? 'Vegetarian' : 'Non-Vegetarian';
      titleRow.appendChild(dot);

      const h3 = document.createElement('h3');
      h3.className = 'snack-name';
      h3.textContent = item.name;
      titleRow.appendChild(h3);

      const desc = document.createElement('p');
      desc.className = 'snack-desc';
      desc.textContent = item.description;

      const footer = document.createElement('div');
      footer.className = 'snack-card-footer';

      const priceEl = document.createElement('span');
      priceEl.className = 'snack-price';
      priceEl.textContent = formatCurrency(item.price);
      footer.appendChild(priceEl);

      if (!item.available) {
        const unavail = document.createElement('span');
        unavail.className = 'snacks-mode-badge';
        unavail.textContent = 'Sold Out';
        footer.appendChild(unavail);
      } else if (qty === 0) {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn-add-snack';
        addBtn.textContent = '+ Add';
        addBtn.setAttribute('aria-label', `Add ${item.name} to cart`);
        addBtn.addEventListener('click', () => updateCartQuantity(item.id, 1));
        footer.appendChild(addBtn);
      } else {
        const stepper = document.createElement('div');
        stepper.className = 'qty-stepper';

        const decBtn = document.createElement('button');
        decBtn.type = 'button';
        decBtn.className = 'qty-step-btn';
        decBtn.textContent = '−';
        decBtn.setAttribute('aria-label', `Decrease ${item.name} quantity`);
        decBtn.addEventListener('click', () => updateCartQuantity(item.id, qty - 1));

        const valSpan = document.createElement('span');
        valSpan.className = 'qty-step-value';
        valSpan.textContent = String(qty);

        const incBtn = document.createElement('button');
        incBtn.type = 'button';
        incBtn.className = 'qty-step-btn';
        incBtn.textContent = '+';
        incBtn.setAttribute('aria-label', `Increase ${item.name} quantity`);
        incBtn.addEventListener('click', () => updateCartQuantity(item.id, qty + 1));

        stepper.appendChild(decBtn);
        stepper.appendChild(valSpan);
        stepper.appendChild(incBtn);
        footer.appendChild(stepper);
      }

      body.appendChild(titleRow);
      body.appendChild(desc);
      body.appendChild(footer);

      card.appendChild(media);
      card.appendChild(body);
      snacksGridEl.appendChild(card);
    });
  }

  function renderCartAndSummaries() {
    const totals = computeTotals();
    const hasSnacks = totals.items.length > 0;

    cartItemCountBadgeEl.textContent = `${totals.totalSnackItems} ${totals.totalSnackItems === 1 ? 'Item' : 'Items'}`;
    clearCartBtn.disabled = !hasSnacks;
    emptyCartBoxEl.hidden = hasSnacks;
    cartItemsListEl.hidden = !hasSnacks;

    cartItemsListEl.innerHTML = '';
    if (hasSnacks) {
      totals.items.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'cart-item-row';

        const info = document.createElement('div');
        info.className = 'cart-item-info';
        info.innerHTML = `
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-calc">${formatCurrency(item.unitPrice)} &times; ${item.quantity} = <strong>${formatCurrency(item.lineTotal)}</strong></div>
        `;

        const controls = document.createElement('div');
        controls.className = 'cart-item-controls';

        const mini = document.createElement('div');
        mini.className = 'cart-mini-qty';

        const dec = document.createElement('button');
        dec.type = 'button';
        dec.className = 'cart-mini-btn';
        dec.textContent = '−';
        dec.setAttribute('aria-label', `Decrease ${item.name} in cart`);
        dec.addEventListener('click', () => updateCartQuantity(item.snackId, item.quantity - 1));

        const qtyVal = document.createElement('span');
        qtyVal.className = 'cart-mini-val';
        qtyVal.textContent = String(item.quantity);

        const inc = document.createElement('button');
        inc.type = 'button';
        inc.className = 'cart-mini-btn';
        inc.textContent = '+';
        inc.setAttribute('aria-label', `Increase ${item.name} in cart`);
        inc.addEventListener('click', () => updateCartQuantity(item.snackId, item.quantity + 1));

        mini.appendChild(dec);
        mini.appendChild(qtyVal);
        mini.appendChild(inc);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'cart-remove-btn';
        removeBtn.innerHTML = '&times;';
        removeBtn.title = `Remove ${item.name}`;
        removeBtn.setAttribute('aria-label', `Remove ${item.name}`);
        removeBtn.addEventListener('click', () => updateCartQuantity(item.snackId, 0));

        controls.appendChild(mini);
        controls.appendChild(removeBtn);

        row.appendChild(info);
        row.appendChild(controls);
        cartItemsListEl.appendChild(row);
      });
    }

    // Update right cart summary
    panelTicketQtyEl.textContent = String(totals.ticketCount);
    panelTicketAmountEl.textContent = formatCurrency(totals.ticketAmount);
    panelSnacksAmountEl.textContent = formatCurrency(totals.snacksAmount);
    panelFeesAmountEl.textContent =
      totals.feesAndTaxes > 0 ? formatCurrency(totals.feesAndTaxes) : '₹0 (Waived)';
    panelFinalTotalEl.textContent = formatCurrency(totals.finalTotal);

    // Update sticky bottom summary
    stickySnacksCountEl.textContent = `${totals.totalSnackItems} ${totals.totalSnackItems === 1 ? 'Item' : 'Items'} • ${formatCurrency(totals.snacksAmount)}`;
    stickyTicketAmountEl.textContent = formatCurrency(totals.ticketAmount);
    stickySnacksAmountEl.textContent = formatCurrency(totals.snacksAmount);
    stickyFeesAmountEl.textContent = formatCurrency(totals.feesAndTaxes);
    stickyFinalTotalEl.textContent = formatCurrency(totals.finalTotal);
  }

  function updateCartQuantity(snackId, nextQty) {
    const product = catalog.find((p) => p.id === snackId);
    if (!product || !product.available) return;

    const cleanQty = Math.floor(Number(nextQty || 0));
    if (cleanQty <= 0) {
      cart.delete(snackId);
    } else if (cleanQty > 20) {
      notify('Maximum 20 units allowed per snack item.');
      return;
    } else {
      cart.set(snackId, cleanQty);
    }

    if (activeDraft) {
      activeDraft.serverPricingSynced = false;
    }
    persistCartLocally();
    renderMenuGrid();
    renderCartAndSummaries();
  }

  function clearAllSnacks() {
    if (cart.size === 0) return;
    cart.clear();
    if (activeDraft) {
      activeDraft.serverPricingSynced = false;
    }
    persistCartLocally();
    renderMenuGrid();
    renderCartAndSummaries();
    notify('Snacks cart cleared.');
  }

  async function syncSnacksAndProceed(skipMode) {
    if (!activeDraft || !activeDraft.bookingDraftId) {
      notify('No active seat booking found. Please select seats first.');
      return;
    }

    skipSnacksBtn.disabled = true;
    continueToPaymentBtn.disabled = true;

    try {
      if (skipMode) {
        cart.clear();
        renderMenuGrid();
        renderCartAndSummaries();
      }

      const summary = computeTotals();
      persistCartLocally();

      if (backendOnline && apiClient) {
        const res = skipMode
          ? await apiClient.clearBookingSnacks(activeDraft.bookingDraftId)
          : await apiClient.saveBookingSnacks(
              activeDraft.bookingDraftId,
              summary.items.map((i) => ({ snackId: i.snackId, quantity: i.quantity }))
            );

        activeDraft.ticketAmount = res.ticketAmount;
        activeDraft.snacksAmount = res.snacksAmount;
        activeDraft.convenienceFee = res.convenienceFee;
        activeDraft.taxAmount = res.taxAmount;
        activeDraft.totalAmount = res.totalAmount;
        activeDraft.snacks = res.items || [];
        activeDraft.serverPricingSynced = true;
        activeDraft.pricing = {
          ...(activeDraft.pricing || {}),
          quantity: activeDraft.seatIds.length,
          ticketAmount: res.ticketAmount,
          ticketSubtotal: res.ticketAmount,
          snacksAmount: res.snacksAmount,
          convenienceFee: res.convenienceFee,
          taxAmount: res.taxAmount,
          feesAndTaxes: (res.convenienceFee || 0) + (res.taxAmount || 0),
          totalAmount: res.totalAmount
        };
        saveSessionDraft(activeDraft);
      }

      const paymentUrl = new URL(apiConfig.paymentPageUrl || 'payment.html', window.location.href);
      paymentUrl.searchParams.set('bookingDraftId', activeDraft.bookingDraftId);
      window.location.href = paymentUrl.toString();
    } catch (err) {
      notify(err.message || 'Could not save snack selection.');
      showDraftAlert('Unable to Save Snacks', err.message || 'Please check your seat hold status.', false);
      skipSnacksBtn.disabled = false;
      continueToPaymentBtn.disabled = false;
    }
  }

  async function initializePage() {
    const params = new URLSearchParams(window.location.search);
    const sessionDraft = readSessionDraft();
    const draftId = params.get('bookingDraftId') || (sessionDraft && sessionDraft.bookingDraftId);

    // 1. Detect backend & load snack menu catalog
    if (apiClient && apiConfig.mode !== 'DEMO_PREVIEW') {
      const health = await apiClient.checkHealth();
      backendOnline = Boolean(health && health.status === 'UP');
    }

    if (backendOnline && apiClient) {
      try {
        const [cats, items] = await Promise.all([
          apiClient.fetchSnackCategories(),
          apiClient.fetchSnacks()
        ]);
        if (Array.isArray(cats) && cats.length > 0 && Array.isArray(items) && items.length > 0) {
          categories = cats;
          catalog = items;
        }
      } catch {
        backendOnline = false;
      }
    }

    if (categories.length === 0 || catalog.length === 0) {
      categories = window.MOVIE_MAGIC_SNACK_CATEGORIES || [];
      catalog = window.MOVIE_MAGIC_SNACKS_CATALOG || [];
    }

    snacksModeBadgeEl.textContent = backendOnline
      ? 'Live Backend & Menu Sync'
      : 'Standalone Demo Preview';
    snacksModeBadgeEl.classList.toggle('is-live', backendOnline);

    // 2. Resolve active booking draft (never hardcode movie data)
    if (!draftId) {
      activeDraft = {
        bookingDraftId: 'NO_DRAFT',
        seatIds: [],
        ticketAmount: 0,
        snacksAmount: 0,
        convenienceFee: 0,
        taxAmount: 0
      };
      showDraftAlert(
        'No Active Seat Hold Found',
        'Please select a movie, theatre, showtime, and seats before ordering snacks.'
      );
      renderBookingContext();
      renderCategoryTabs();
      renderMenuGrid();
      renderCartAndSummaries();
      return;
    }

    let serverBooking = null;
    if (backendOnline && apiClient) {
      try {
        serverBooking = await apiClient.request(`/bookings/${encodeURIComponent(draftId)}`, {
          method: 'GET'
        });
      } catch (err) {
        if (err.status === 404) {
          showDraftAlert(
            'Booking Draft Not Found',
            'This booking reference was not found on the server. Select seats again to start a fresh hold.'
          );
        }
      }
    }

    if (serverBooking) {
      const movie = resolveMovieObject(serverBooking.movieId, sessionDraft);
      const theatre = resolveTheatreObject(serverBooking.theatreId, sessionDraft);
      activeDraft = {
        ...(sessionDraft || {}),
        bookingDraftId: serverBooking.bookingDraftId,
        status: serverBooking.status,
        showtimeKey: serverBooking.showtimeKey,
        movieId: serverBooking.movieId,
        theatreId: serverBooking.theatreId,
        movie,
        theatre,
        city: theatre.city || (sessionDraft && sessionDraft.city) || 'Hyderabad',
        date: serverBooking.date,
        showtime: serverBooking.showtime,
        seatIds: serverBooking.seatIds || [],
        ticketAmount: serverBooking.ticketAmount ?? serverBooking.totalAmount ?? 0,
        snacksAmount: serverBooking.snacksAmount || 0,
        convenienceFee: serverBooking.convenienceFee || 0,
        taxAmount: serverBooking.taxAmount || 0,
        totalAmount: serverBooking.totalAmount || 0,
        holdExpiresAt: serverBooking.holdExpiresAt,
        snacks: serverBooking.snackItems || [],
        serverPricingSynced: true
      };

      if (serverBooking.status !== 'PENDING' && serverBooking.status !== 'PENDING_PAYMENT') {
        showDraftAlert(
          `Booking is ${serverBooking.status}`,
          'This seat hold is no longer active for snack edits. Please return to movies or select seats again.'
        );
      }
      restoreCartFromStorage(activeDraft.bookingDraftId, serverBooking.snackItems);
    } else if (sessionDraft && sessionDraft.bookingDraftId === draftId) {
      const seatIds = Array.isArray(sessionDraft.seatIds)
        ? sessionDraft.seatIds
        : (sessionDraft.seats || []).map((s) => s.seatId);
      const ticketAmount =
        sessionDraft.ticketAmount ??
        sessionDraft.pricing?.ticketAmount ??
        sessionDraft.pricing?.ticketSubtotal ??
        sessionDraft.pricing?.totalAmount ??
        0;
      activeDraft = {
        ...sessionDraft,
        seatIds,
        ticketAmount,
        movie: resolveMovieObject(sessionDraft.movie && sessionDraft.movie.id, sessionDraft),
        theatre: resolveTheatreObject(sessionDraft.theatre && sessionDraft.theatre.id, sessionDraft),
        serverPricingSynced: false
      };
      restoreCartFromStorage(activeDraft.bookingDraftId, sessionDraft.snacks);
    } else {
      activeDraft = {
        bookingDraftId: draftId,
        seatIds: [],
        ticketAmount: 0,
        snacksAmount: 0
      };
      showDraftAlert(
        'Booking Context Unavailable',
        'No saved seat selection was found for this booking reference. Please select seats again.'
      );
    }

    renderBookingContext();
    renderCategoryTabs();
    renderMenuGrid();
    renderCartAndSummaries();
    persistCartLocally();

    if (activeDraft.holdExpiresAt && (!activeDraft.status || activeDraft.status === 'PENDING' || activeDraft.status === 'PENDING_PAYMENT')) {
      startHoldCountdown(activeDraft.holdExpiresAt);
    }
  }

  function bindEvents() {
    snackSearchInputEl.addEventListener('input', (e) => {
      searchQuery = e.target.value || '';
      renderMenuGrid();
    });

    vegOnlyBtn.addEventListener('click', () => {
      vegOnly = !vegOnly;
      vegOnlyBtn.setAttribute('aria-pressed', String(vegOnly));
      renderMenuGrid();
    });

    resetMenuFiltersBtn.addEventListener('click', () => {
      activeCategory = 'all';
      vegOnly = false;
      searchQuery = '';
      snackSearchInputEl.value = '';
      vegOnlyBtn.setAttribute('aria-pressed', 'false');
      renderCategoryTabs();
      renderMenuGrid();
    });

    clearCartBtn.addEventListener('click', clearAllSnacks);
    skipSnacksBtn.addEventListener('click', () => syncSnacksAndProceed(true));
    continueToPaymentBtn.addEventListener('click', () => syncSnacksAndProceed(false));
  }

  document.addEventListener('DOMContentLoaded', async () => {
    bindEvents();
    await initializePage();
  });
})();
