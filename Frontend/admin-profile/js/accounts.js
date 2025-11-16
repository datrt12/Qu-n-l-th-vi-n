import { apiRequest, getErrorMessage, isAdmin, setAuthSession } from '../../shared/js/apiClient.js';
import { initCommonUI, setStatus, paginate, toggleBusy } from './common.js';

const accountForm = document.querySelector('[data-account-form]');
const accountFeedback = document.querySelector('[data-account-feedback]');
const loginTestForm = document.querySelector('[data-login-test-form]');
const loginFeedback = document.querySelector('[data-login-feedback]');
const dangerSelect = document.querySelector('[data-account-select]');
const dangerFeedback = document.querySelector('[data-account-danger-feedback]');
const tableBody = document.getElementById('account-table-body');
const tableFeedback = document.querySelector('[data-account-table-feedback]');
const paginationEl = document.getElementById('account-pagination');
const filterSearch = document.querySelector('[data-account-filter="search"]');
const filterRole = document.querySelector('[data-account-filter="role"]');
const exportBtn = document.querySelector('[data-account-export]');
const disableBtn = document.querySelector('[data-disable-account]');
const deleteBtn = document.querySelector('[data-delete-account]');

const state = {
  users: [],
  filtered: [],
  page: 1,
  pageSize: 8,
  filters: {
    search: '',
    role: ''
  }
};

initCommonUI();
loadUsers();

async function loadUsers() {
  try {
    const users = await apiRequest('/api/users');
    state.users = Array.isArray(users) ? users : [];
    applyFilters();
    populateDangerSelect();
  } catch (err) {
    setStatus(tableFeedback, getErrorMessage(err, 'Không thể tải danh sách tài khoản'), 'error');
  }
}

function populateDangerSelect() {
  if (!dangerSelect) return;
  const current = dangerSelect.value;
  dangerSelect.innerHTML = '<option value="">Chọn tài khoản</option>';
  state.users.forEach((user) => {
    const option = document.createElement('option');
    option.value = user._id;
    option.textContent = `${user.username} · ${user.role}`;
    dangerSelect.appendChild(option);
  });
  if (current && state.users.some((user) => user._id === current)) {
    dangerSelect.value = current;
  }
}

function applyFilters() {
  const search = state.filters.search.trim().toLowerCase();
  const role = state.filters.role;
  state.filtered = state.users.filter((user) => {
    const haystack = `${user.username || ''} ${user.role || ''} ${user._id || ''}`.toLowerCase();
    if (search && !haystack.includes(search)) return false;
    if (role && user.role !== role) return false;
    return true;
  });
  state.page = 1;
  renderTable();
}

function renderTable() {
  if (!tableBody) return;
  if (!state.filtered.length) {
    tableBody.innerHTML = '<tr><td colspan="6">Chưa có tài khoản nào</td></tr>';
    renderPagination({ currentPage: 1, totalPages: 1 });
    return;
  }
  const { pageItems, totalPages, currentPage } = paginate(state.filtered, state.page, state.pageSize);
  tableBody.innerHTML = pageItems
    .map((user) => {
      const identifier = user.email || user._id || '—';
      return `
      <tr>
        <td>${escapeHtml(user.username)}</td>
        <td>${escapeHtml(identifier)}</td>
        <td>${formatRole(user.role)}</td>
        <td>${user.role === 'admin' ? 'Toàn quyền' : 'Tài khoản thư viện'}</td>
        <td><span class="pill pill-success">Hoạt động</span></td>
        <td class="table-actions">
          <button class="text-btn text-danger" type="button" data-action="delete" data-user-id="${user._id}">❌</button>
        </td>
      </tr>
    `;
    })
    .join('');
  renderPagination({ currentPage, totalPages });
}

function renderPagination(meta) {
  if (!paginationEl) return;
  const { currentPage, totalPages } = meta;
  const totalItems = state.filtered.length;
  paginationEl.innerHTML = '';
  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.textContent = '← Trang trước';
  prevBtn.dataset.pageDirection = 'prev';
  prevBtn.disabled = currentPage <= 1;

  const info = document.createElement('span');
  info.textContent = `Trang ${currentPage}/${totalPages} · ${totalItems} tài khoản`;

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.textContent = 'Trang sau →';
  nextBtn.dataset.pageDirection = 'next';
  nextBtn.disabled = currentPage >= totalPages;

  paginationEl.append(prevBtn, info, nextBtn);
}

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRole(role) {
  return role === 'admin' ? 'Admin' : 'Người dùng';
}

if (filterSearch) {
  filterSearch.addEventListener('input', (event) => {
    state.filters.search = event.target.value;
    applyFilters();
  });
}

if (filterRole) {
  filterRole.addEventListener('change', (event) => {
    state.filters.role = event.target.value;
    applyFilters();
  });
}

if (paginationEl) {
  paginationEl.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-page-direction]');
    if (!btn) return;
    state.page += btn.dataset.pageDirection === 'next' ? 1 : -1;
    const maxPage = Math.max(1, Math.ceil(state.filtered.length / state.pageSize));
    state.page = Math.min(Math.max(state.page, 1), maxPage);
    renderTable();
  });
}

if (accountForm) {
  accountForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!isAdmin()) {
      setStatus(accountFeedback, 'Cần tài khoản admin để tạo người dùng mới', 'error');
      return;
    }
    const formData = new FormData(accountForm);
    const payload = {
      username: formData.get('username')?.toString().trim(),
      password: formData.get('password')?.toString().trim(),
      role: formData.get('role') || 'user'
    };
    if (!payload.username || !payload.password) {
      setStatus(accountFeedback, 'Vui lòng nhập tên đăng nhập và mật khẩu', 'error');
      return;
    }
    const submitBtn = accountForm.querySelector('button[type="submit"]');
    toggleBusy(submitBtn, true);
    setStatus(accountFeedback, '', 'info');
    try {
      await apiRequest('/api/users/register', { method: 'POST', body: payload });
      setStatus(accountFeedback, 'Đã tạo tài khoản mới', 'success');
      accountForm.reset();
      await loadUsers();
    } catch (err) {
      setStatus(accountFeedback, getErrorMessage(err, 'Không thể tạo tài khoản'), 'error');
    } finally {
      toggleBusy(submitBtn, false);
    }
  });
}

if (loginTestForm) {
  loginTestForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(loginTestForm);
    const username = formData.get('username')?.toString().trim();
    const password = formData.get('password')?.toString().trim();
    if (!username || !password) {
      setStatus(loginFeedback, 'Vui lòng nhập đầy đủ thông tin', 'error');
      return;
    }
    const submitBtn = loginTestForm.querySelector('button[type="submit"]');
    toggleBusy(submitBtn, true);
    setStatus(loginFeedback, '', 'info');
    try {
      const data = await apiRequest('/api/users/login', { method: 'POST', body: { username, password }, auth: false });
      const token = data?.token;
      if (!token) throw new Error('Máy chủ không trả về token');
      const role = decodeRole(token);
      setAuthSession({ token, role });
      setStatus(loginFeedback, `Đăng nhập thành công (${role || 'không rõ'})`, 'success');
    } catch (err) {
      setStatus(loginFeedback, getErrorMessage(err, 'Không thể xác thực'), 'error');
    } finally {
      toggleBusy(submitBtn, false);
    }
  });
}

function decodeRole(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload?.role || '';
  } catch (err) {
    return '';
  }
}

if (tableBody) {
  tableBody.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-action="delete"]');
    if (!btn) return;
    await deleteUser(btn.dataset.userId, 'table');
  });
}

if (deleteBtn) {
  deleteBtn.addEventListener('click', async () => {
    const userId = dangerSelect?.value;
    if (!userId) {
      setStatus(dangerFeedback, 'Vui lòng chọn tài khoản cần xóa', 'error');
      return;
    }
    await deleteUser(userId, 'danger');
  });
}

async function deleteUser(userId, source = 'danger') {
  if (!userId) return;
  if (!isAdmin()) {
    setStatus(getFeedbackEl(source), 'Cần quyền admin để xóa tài khoản', 'error');
    return;
  }
  if (!confirm('Bạn chắc chắn muốn xóa tài khoản này?')) return;
  try {
    await apiRequest(`/api/users/${userId}`, { method: 'DELETE' });
    setStatus(getFeedbackEl(source), 'Đã xóa tài khoản', 'success');
    await loadUsers();
  } catch (err) {
    setStatus(getFeedbackEl(source), getErrorMessage(err, 'Không thể xóa tài khoản'), 'error');
  }
}

function getFeedbackEl(source) {
  return source === 'table' ? tableFeedback : dangerFeedback;
}

if (disableBtn) {
  disableBtn.addEventListener('click', () => {
    setStatus(dangerFeedback, 'Tính năng vô hiệu tạm thời sẽ được bổ sung sau', 'info');
  });
}

if (exportBtn) {
  exportBtn.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state.filtered, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'accounts.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  });
}
