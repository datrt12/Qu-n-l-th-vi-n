import { clearAuthSession, getRole } from '../../shared/js/apiClient.js';

export function initCommonUI() {
  document.querySelectorAll('[data-logout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearAuthSession();
      window.location.href = '../user-profile/login.html';
    });
  });

  const roleBadge = document.querySelector('[data-role-badge]');
  if (roleBadge) {
    const role = getRole();
    roleBadge.textContent = role ? role.toUpperCase() : 'Khách';
  }
}

export function setStatus(element, message, variant = 'info') {
  if (!element) return;
  element.textContent = message || '';
  element.dataset.variant = variant;
  element.hidden = !message;
}

export function paginate(items, page, pageSize) {
  if (!Array.isArray(items)) {
    return { pageItems: [], totalPages: 1, currentPage: 1 };
  }
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    pageItems: items.slice(start, start + pageSize),
    totalPages,
    currentPage: safePage
  };
}

export function formatDate(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleDateString('vi-VN');
  } catch (err) {
    return value;
  }
}

export function formatDateTime(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short'
    });
  } catch (err) {
    return value;
  }
}

export function formatCurrency(value) {
  const amount = Number(value) || 0;
  try {
    return amount.toLocaleString('vi-VN', {
      style: 'currency',
      currency: 'VND'
    });
  } catch (err) {
    return `${amount.toFixed(0)}₫`;
  }
}

export function toggleBusy(el, isBusy, label) {
  if (!el) return;
  if (isBusy) {
    el.dataset.label = label || el.textContent;
    el.textContent = 'Đang xử lý...';
    el.disabled = true;
  } else {
    const prev = el.dataset.label;
    if (prev) {
      el.textContent = prev;
      delete el.dataset.label;
    }
    el.disabled = false;
  }
}
