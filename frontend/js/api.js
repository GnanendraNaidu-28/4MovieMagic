/**
 * MOVIE MAGIC - Centralized Environment-Aware REST API Client
 * ---------------------------------------------------------------------------
 * Connects Customer Website and Admin Dashboard to the Python 3 + Flask + Boto3
 * backend while gracefully supporting offline/demo preview fallback where
 * permitted (never faking payment confirmation or admin authorization).
 */
window.MovieMagicApiClient = (function () {
  const TOKEN_KEY = 'movieMagic_authToken';
  const USER_KEY = 'movieMagic_authUser';

  function resolveDefaultApiBase() {
    if (window.__MOVIE_MAGIC_API_BASE__) {
      return String(window.__MOVIE_MAGIC_API_BASE__).replace(/\/+$/, '');
    }
    const host = window.location.hostname || 'localhost';
    const port = window.location.port || '';
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:8080/api/v1';
    }
    if (port === '5500') {
      return `${window.location.protocol}//${host}:8080/api/v1`;
    }
    return `${window.location.origin}/api/v1`;
  }

  function getBaseUrl() {
    const cfg = window.MOVIE_MAGIC_API_CONFIG || {};
    return (cfg.apiBaseUrl || resolveDefaultApiBase()).replace(/\/+$/, '');
  }

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  }

  function getCurrentUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveAuthSession(authResponse) {
    if (!authResponse || !authResponse.token) return;
    try {
      localStorage.setItem(TOKEN_KEY, authResponse.token);
      // Store only non-sensitive profile metadata (never password/secret)
      const safeUser = authResponse.user
        ? {
            id: authResponse.user.id,
            username: authResponse.user.username,
            fullName: authResponse.user.fullName,
            email: authResponse.user.email,
            role: authResponse.user.role,
            mustChangePassword: Boolean(authResponse.user.mustChangePassword)
          }
        : null;
      localStorage.setItem(USER_KEY, JSON.stringify(safeUser));
    } catch {
      // Ignore storage errors
    }
  }

  function updateStoredUser(userProfile) {
    if (!userProfile) return;
    try {
      const safeUser = {
        id: userProfile.id,
        username: userProfile.username,
        fullName: userProfile.fullName,
        email: userProfile.email,
        role: userProfile.role,
        mustChangePassword: Boolean(userProfile.mustChangePassword)
      };
      localStorage.setItem(USER_KEY, JSON.stringify(safeUser));
    } catch {
      // Ignore storage errors
    }
  }

  function clearAuthSession() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function isAdmin() {
    const user = getCurrentUser();
    return Boolean(user && user.role === 'ROLE_ADMIN' && getToken());
  }

  async function request(path, options = {}) {
    const { timeoutMs = 8000, auth = false, isMultipart = false, ...fetchOpts } = options;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    const headers = {
      Accept: 'application/json',
      ...(!isMultipart && fetchOpts.body ? { 'Content-Type': 'application/json' } : {}),
      ...(fetchOpts.headers || {})
    };

    const token = getToken();
    if (token && (auth || !headers.Authorization)) {
      headers.Authorization = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${getBaseUrl()}${path}`, {
        ...fetchOpts,
        headers,
        signal: controller.signal
      });

      const isJson = (response.headers.get('content-type') || '').includes('application/json');
      const data = isJson ? await response.json().catch(() => null) : null;

      if (!response.ok) {
        const err = new Error((data && data.message) || `Request failed (HTTP ${response.status}).`);
        err.status = response.status;
        err.payload = data;
        if (data && data.conflictedSeats) {
          err.code = 'SEAT_CONFLICT';
          err.conflictedSeats = data.conflictedSeats;
        }
        if (data && data.code) {
          err.code = data.code;
        }
        throw err;
      }

      return data;
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function checkHealth() {
    try {
      return await request('/health', { method: 'GET', timeoutMs: 2500 });
    } catch {
      return null;
    }
  }

  // Auth & Profile
  async function register(fullName, email, password, phone = '') {
    const res = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password, phone })
    });
    saveAuthSession(res);
    return res;
  }

  async function login(identifier, password) {
    const payload = identifier.includes('@')
      ? { email: identifier, username: identifier, password }
      : { username: identifier, password };
    const res = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    saveAuthSession(res);
    return res;
  }

  async function changePassword(currentPassword, newPassword) {
    const res = await request('/auth/change-password', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ currentPassword, newPassword })
    });
    if (res && res.token) {
      saveAuthSession(res);
    } else if (res && res.user) {
      updateStoredUser(res.user);
    }
    return res;
  }

  async function forgotPassword(email) {
    return request('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  }

  async function resetPassword(email, resetToken, newPassword) {
    return request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, resetToken, newPassword })
    });
  }

  async function getMe() {
    const res = await request('/users/me', { method: 'GET', auth: true });
    updateStoredUser(res);
    return res;
  }

  async function updateMe(payload) {
    const res = await request('/users/me', {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload)
    });
    updateStoredUser(res);
    return res;
  }

  function logout() {
    clearAuthSession();
  }

  // Movies
  async function fetchMovies(params = {}) {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.status) qs.set('status', params.status);
    if (params.language) qs.set('language', params.language);
    if (params.genre) qs.set('genre', params.genre);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/movies${suffix}`, { method: 'GET' });
  }

  async function getMovie(id) {
    return request(`/movies/${encodeURIComponent(id)}`, { method: 'GET' });
  }

  async function createMovie(moviePayload) {
    return request('/admin/movies', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(moviePayload)
    });
  }

  async function updateMovie(id, moviePayload) {
    return request(`/admin/movies/${encodeURIComponent(id)}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(moviePayload)
    });
  }

  async function updateMovieStatus(id, status) {
    return request(`/admin/movies/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify({ status })
    });
  }

  async function deleteMovie(id) {
    return request(`/admin/movies/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      auth: true
    });
  }

  async function importMergeMovies(movies) {
    return request('/admin/movies/import-merge', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ movies })
    });
  }

  // Theatres & Showtimes
  async function fetchTheatres(city) {
    const query = city ? `?city=${encodeURIComponent(city)}` : '';
    return request(`/theatres${query}`, { method: 'GET' });
  }

  async function fetchShowtimes(params = {}) {
    const qs = new URLSearchParams();
    if (params.movieId) qs.set('movieId', params.movieId);
    if (params.theatreId) qs.set('theatreId', params.theatreId);
    if (params.city) qs.set('city', params.city);
    if (params.date) qs.set('date', params.date);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/showtimes${suffix}`, { method: 'GET' });
  }

  async function getShowSeats(showtimeKey) {
    return request(`/shows/${encodeURIComponent(showtimeKey)}/seats`, { method: 'GET' });
  }

  // Bookings & User Lists
  async function createHold(payload, idempotencyKey) {
    return request('/bookings/holds', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: JSON.stringify(payload)
    });
  }

  async function getBooking(draftId) {
    return request(`/bookings/${encodeURIComponent(draftId)}`, { method: 'GET' });
  }

  async function releaseHold(draftId) {
    return request(`/bookings/${encodeURIComponent(draftId)}`, { method: 'DELETE' });
  }

  async function cancelBooking(draftId, reason = 'Cancelled by customer') {
    return request(`/bookings/${encodeURIComponent(draftId)}/cancel`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ reason })
    });
  }

  async function fetchMyBookings() {
    return request('/users/me/bookings', { method: 'GET', auth: true });
  }

  async function fetchWatchlist() {
    return request('/users/me/watchlist', { method: 'GET', auth: true });
  }

  async function toggleWatchlist(movieId) {
    return request(`/users/me/watchlist/${encodeURIComponent(movieId)}`, {
      method: 'POST',
      auth: true
    });
  }

  // Snacks
  async function fetchSnackCategories() {
    return request('/snacks/categories', { method: 'GET' });
  }

  async function fetchSnacks(categoryId) {
    const query =
      categoryId && categoryId !== 'all' ? `?categoryId=${encodeURIComponent(categoryId)}` : '';
    return request(`/snacks${query}`, { method: 'GET' });
  }

  async function fetchBookingSnacks(draftId) {
    return request(`/bookings/${encodeURIComponent(draftId)}/snacks`, { method: 'GET' });
  }

  async function saveBookingSnacks(draftId, items) {
    return request(`/bookings/${encodeURIComponent(draftId)}/snacks`, {
      method: 'POST',
      body: JSON.stringify({ items })
    });
  }

  async function clearBookingSnacks(draftId) {
    return request(`/bookings/${encodeURIComponent(draftId)}/snacks`, {
      method: 'DELETE'
    });
  }

  // Direct Booking Confirmation (No Payment Gateway)
  async function confirmBooking(draftId) {
    return request(`/bookings/${encodeURIComponent(draftId)}/confirm`, {
      method: 'POST',
      auth: true
    });
  }

  // Admin APIs
  async function fetchAdminDashboard() {
    return request('/admin/dashboard', { method: 'GET', auth: true });
  }

  async function fetchAdminBookings(status) {
    const q = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return request(`/admin/bookings${q}`, { method: 'GET', auth: true });
  }

  async function updateAdminBookingStatus(draftId, status, reason = '') {
    return request(`/admin/bookings/${encodeURIComponent(draftId)}/status`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify({ status, reason })
    });
  }

  async function fetchAdminCustomers() {
    return request('/admin/customers', { method: 'GET', auth: true });
  }

  async function fetchAdminAnalytics() {
    return request('/admin/analytics', { method: 'GET', auth: true });
  }

  async function fetchAdminNotifications() {
    return request('/admin/notifications', { method: 'GET', auth: true });
  }

  async function sendTestNotification(subject, message, topic = 'admin-alerts') {
    return request('/admin/notifications/test', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ subject, message, topic })
    });
  }

  async function fetchAdminAuditLogs() {
    return request('/admin/audit-logs', { method: 'GET', auth: true });
  }

  async function fetchAdminSettings() {
    return request('/admin/settings', { method: 'GET', auth: true });
  }

  async function saveAdminSettings(payload) {
    return request('/admin/settings', {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload)
    });
  }

  async function createAdminTheatre(payload) {
    return request('/admin/theatres', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload)
    });
  }

  async function updateAdminTheatre(id, payload) {
    return request(`/admin/theatres/${encodeURIComponent(id)}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload)
    });
  }

  async function deleteAdminTheatre(id) {
    return request(`/admin/theatres/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      auth: true
    });
  }

  async function createAdminShowtime(payload) {
    return request('/admin/showtimes', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload)
    });
  }

  async function deleteAdminShowtime(id) {
    return request(`/admin/showtimes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      auth: true
    });
  }

  async function createAdminSnack(payload) {
    return request('/admin/snacks', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(payload)
    });
  }

  async function updateAdminSnack(id, payload) {
    return request(`/admin/snacks/${encodeURIComponent(id)}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload)
    });
  }

  async function deleteAdminSnack(id) {
    return request(`/admin/snacks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      auth: true
    });
  }

  async function releaseAdminSeats(showtimeKey, seatIds = []) {
    return request('/admin/seats/release', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ showtimeKey, seatIds })
    });
  }

  async function uploadMedia(file, folder = 'posters') {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);
    return request('/admin/media/upload', {
      method: 'POST',
      auth: true,
      isMultipart: true,
      body: formData,
      timeoutMs: 15000
    });
  }

  return {
    getBaseUrl,
    getToken,
    getCurrentUser,
    isAdmin,
    checkHealth,
    register,
    login,
    changePassword,
    forgotPassword,
    resetPassword,
    getMe,
    updateMe,
    logout,
    fetchMovies,
    getMovie,
    createMovie,
    updateMovie,
    updateMovieStatus,
    deleteMovie,
    importMergeMovies,
    fetchTheatres,
    fetchShowtimes,
    getShowSeats,
    createHold,
    getBooking,
    releaseHold,
    cancelBooking,
    fetchMyBookings,
    fetchWatchlist,
    toggleWatchlist,
    fetchSnackCategories,
    fetchSnacks,
    fetchBookingSnacks,
    saveBookingSnacks,
    clearBookingSnacks,
    confirmBooking,
    fetchAdminDashboard,
    fetchAdminBookings,
    updateAdminBookingStatus,
    fetchAdminCustomers,
    fetchAdminAnalytics,
    fetchAdminNotifications,
    sendTestNotification,
    fetchAdminAuditLogs,
    fetchAdminSettings,
    saveAdminSettings,
    createAdminTheatre,
    updateAdminTheatre,
    deleteAdminTheatre,
    createAdminShowtime,
    deleteAdminShowtime,
    createAdminSnack,
    updateAdminSnack,
    deleteAdminSnack,
    releaseAdminSeats,
    uploadMedia,
    request
  };
})();
