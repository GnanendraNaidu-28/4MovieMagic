/**
 * MOVIE MAGIC - Shared UI Utilities (Navbar, City Selector, Mobile Drawer, Toast, Modals)
 */

(function () {
  const CITY_STORAGE_KEY = 'movieMagic_selectedCity';
  const LEGACY_CITY_KEY = 'screenSquad_selectedCity';

  function showToast(message, duration = 3800) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');

    const text = document.createElement('span');
    text.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.innerHTML = '&times;';
    closeBtn.addEventListener('click', () => toast.remove());

    toast.appendChild(text);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    window.setTimeout(() => {
      if (toast.parentNode) {
        toast.remove();
      }
    }, duration);
  }

  function getSelectedCity() {
    try {
      return (
        localStorage.getItem(CITY_STORAGE_KEY) ||
        localStorage.getItem(LEGACY_CITY_KEY) ||
        'Hyderabad'
      );
    } catch {
      return 'Hyderabad';
    }
  }

  function initCitySelectors() {
    const selectors = document.querySelectorAll('[data-city-select]');
    if (!selectors.length) return;

    const savedCity = getSelectedCity();

    selectors.forEach((select) => {
      select.value = savedCity;
      select.addEventListener('change', (event) => {
        const nextCity = event.target.value;
        try {
          localStorage.setItem(CITY_STORAGE_KEY, nextCity);
        } catch {
          // Ignore storage error
        }
        selectors.forEach((other) => {
          if (other !== event.target) {
            other.value = nextCity;
          }
        });
        window.dispatchEvent(new CustomEvent('moviemagic:citychange', { detail: { city: nextCity } }));
        showToast(`City updated to ${nextCity}. Showing cinemas & listings for ${nextCity}.`);
      });
    });
  }

  function initMobileMenu() {
    const toggleBtn = document.getElementById('mobileMenuToggle');
    const drawer = document.getElementById('mobileDrawer');
    if (!toggleBtn || !drawer) return;

    toggleBtn.addEventListener('click', () => {
      const isOpen = drawer.classList.toggle('open');
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
    });

    drawer.querySelectorAll('a, button').forEach((el) => {
      el.addEventListener('click', () => {
        if (el.tagName === 'A') {
          drawer.classList.remove('open');
          toggleBtn.setAttribute('aria-expanded', 'false');
        }
      });
    });
  }

  function formatCurrency(amount) {
    return `₹${Math.max(0, Number(amount || 0)).toLocaleString('en-IN')}`;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  document.addEventListener('DOMContentLoaded', () => {
    initCitySelectors();
    initMobileMenu();
  });

  window.MovieMagicUI = {
    showToast,
    getSelectedCity,
    formatCurrency,
    escapeHtml
  };
})();
