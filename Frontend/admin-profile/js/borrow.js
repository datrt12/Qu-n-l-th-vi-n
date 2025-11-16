import { apiRequest, getErrorMessage, isAdmin } from '../../shared/js/apiClient.js';
import { initCommonUI, setStatus, paginate, formatDate, formatCurrency, toggleBusy } from './common.js';

const borrowForm = document.querySelector('[data-borrow-form]');
const borrowFeedback = document.querySelector('[data-borrow-feedback]');
const userSelect = document.querySelector('[data-borrow-user]');
const bookSelect = document.querySelector('[data-borrow-book]');
const tableBody = document.getElementById('borrow-table-body');
const tableFeedback = document.querySelector('[data-borrow-table-feedback]');
const paginationEl = document.getElementById('borrow-pagination');
const returnListEl = document.querySelector('[data-return-list]');
const returnFeedback = document.querySelector('[data-return-feedback]');
const overdueCountEl = document.querySelector('[data-overdue-count]');
const overdueFineEl = document.querySelector('[data-overdue-fine]');
const overdueResolvedEl = document.querySelector('[data-overdue-resolved]');
const fineRateInput = document.querySelector('[data-fine-rate]');
const fineDaysInput = document.querySelector('[data-fine-days]');
const fineSubmitBtn = document.querySelector('[data-fine-submit]');
const fineResultEl = document.querySelector('[data-fine-result]');
const filterSearch = document.querySelector('[data-borrow-filter="search"]');
const filterStatus = document.querySelector('[data-borrow-filter="status"]');
const exportBtn = document.querySelector('[data-borrow-export]');

const state = {
  books: [],
  users: [],
  borrows: [],
  filtered: [],
  page: 1,
  pageSize: 8,
  filters: {
    search: '',
    status: ''
  }
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

initCommonUI();
setDefaultDates();
loadInitialData();

function setDefaultDates() {
  if (!borrowForm) return;
  const borrowDateInput = borrowForm.querySelector('input[name="borrowDate"]');
  const dueDateInput = borrowForm.querySelector('input[name="dueDate"]');
  const today = new Date();
  const due = new Date(today);
  due.setDate(due.getDate() + 14);
  if (borrowDateInput) borrowDateInput.value = formatInputDate(today);
  if (dueDateInput) dueDateInput.value = formatInputDate(due);
}

function formatInputDate(date) {
  return date.toISOString().split('T')[0];
}

async function loadInitialData() {
  try {
    await Promise.all([loadUsers(), loadBooks()]);
    await loadBorrows();
  } catch (err) {
    setStatus(tableFeedback, getErrorMessage(err, 'Không thể tải dữ liệu mượn trả'), 'error');
  }
}

async function loadUsers() {
  const users = await apiRequest('/api/users');
  state.users = Array.isArray(users) ? users : [];
  populateUserSelect();
}

function populateUserSelect() {
  if (!userSelect) return;
  userSelect.innerHTML = '<option value="">Chọn độc giả</option>';
  state.users.forEach((user) => {
    const option = document.createElement('option');
    option.value = user._id;
    option.textContent = `${user.username} · ${user.role}`;
    userSelect.appendChild(option);
  });
}

async function loadBooks() {
  const books = await apiRequest('/books', { auth: false });
  state.books = Array.isArray(books) ? books : [];
  populateBookSelect();
}

function populateBookSelect() {
  if (!bookSelect) return;
  bookSelect.innerHTML = '<option value="">Chọn sách có sẵn</option>';
  state.books.forEach((book) => {
    const option = document.createElement('option');
    option.value = book._id;
    const label = book.title ? `${book.title} (${book.bookID || 'N/A'})` : book.bookID || 'Không tên';
    option.textContent = book.available ? label : `${label} · đã mượn`;
    if (!book.available) {
      option.disabled = true;
    }
    bookSelect.appendChild(option);
  });
}

async function loadBorrows() {
  const borrows = await apiRequest('/borrows', { auth: false });
  state.borrows = Array.isArray(borrows) ? borrows.map(normalizeBorrow) : [];
  applyFilters();
  renderReturnQueue();
  updateOverdueStats();
}

function normalizeBorrow(record) {
  const borrowDate = record.borrowDate ? new Date(record.borrowDate) : null;
  let dueDate = record.dueDate ? new Date(record.dueDate) : null;
  if (!dueDate && borrowDate) {
    dueDate = new Date(borrowDate);
    dueDate.setDate(dueDate.getDate() + 14);
  }
  const returnDate = record.returnDate ? new Date(record.returnDate) : null;
  const now = new Date();
  const isOverdue = !returnDate && dueDate && dueDate < now;
  const status = returnDate ? 'returned' : isOverdue ? 'overdue' : 'borrowed';
  const fineDays = isOverdue ? Math.ceil((now - dueDate) / MS_PER_DAY) : 0;
  return {
    id: record._id,
    book: record.bookId,
    user: record.userId,
    borrowDate,
    dueDate,
    returnDate,
    status,
    fineDays
  };
}

function applyFilters() {
  const search = state.filters.search.trim().toLowerCase();
  const status = state.filters.status;
  state.filtered = state.borrows.filter((borrow) => {
    const haystack = `${borrow.book?.title || ''} ${borrow.book?.bookID || ''} ${borrow.user?.username || ''}`.toLowerCase();
    if (search && !haystack.includes(search)) return false;
    if (status && borrow.status !== status) return false;
    return true;
  });
  state.page = 1;
  renderTable();
}

function renderTable() {
  if (!tableBody) return;
  if (!state.filtered.length) {
    tableBody.innerHTML = '<tr><td colspan="7">Không có phiếu mượn nào</td></tr>';
    renderPagination({ currentPage: 1, totalPages: 1 });
    return;
  }
  const { pageItems, totalPages, currentPage } = paginate(state.filtered, state.page, state.pageSize);
  tableBody.innerHTML = pageItems
    .map((borrow) => {
      const chip = getStatusPill(borrow.status);
      return `
        <tr>
          <td>${formatBorrowCode(borrow.id)}</td>
          <td>${escapeHtml(borrow.user?.username || 'Không rõ')}</td>
          <td>${escapeHtml(borrow.book?.title || borrow.book?.bookID || 'Không rõ')}</td>
          <td>${formatDate(borrow.borrowDate)}</td>
          <td>${formatDate(borrow.dueDate)}</td>
          <td>${chip}</td>
          <td class="table-actions">
            ${renderActions(borrow)}
          </td>
        </tr>
      `;
    })
    .join('');
  renderPagination({ currentPage, totalPages });
}

function renderActions(borrow) {
  const buttons = [];
  if (borrow.status !== 'returned') {
    buttons.push(`<button class="text-btn" type="button" data-action="return" data-borrow-id="${borrow.id}">Hoàn trả</button>`);
  } else {
    buttons.push(`<span class="text-muted">Đã trả ${formatDate(borrow.returnDate)}</span>`);
  }
  buttons.push(`<button class="text-btn text-danger" type="button" data-action="delete" data-borrow-id="${borrow.id}">❌</button>`);
  return buttons.join('');
}

function getStatusPill(status) {
  switch (status) {
    case 'returned':
      return '<span class="pill pill-success">Đã trả</span>';
    case 'overdue':
      return '<span class="pill pill-warning">Quá hạn</span>';
    default:
      return '<span class="pill pill-info">Đang mượn</span>';
  }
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
  info.textContent = `Trang ${currentPage}/${totalPages} · ${totalItems} phiếu`;

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.textContent = 'Trang sau →';
  nextBtn.dataset.pageDirection = 'next';
  nextBtn.disabled = currentPage >= totalPages;

  paginationEl.append(prevBtn, info, nextBtn);
}

function renderReturnQueue() {
  if (!returnListEl) return;
  const queue = state.borrows
    .filter((borrow) => borrow.status !== 'returned')
    .sort((a, b) => (a.dueDate || Infinity) - (b.dueDate || Infinity))
    .slice(0, 3);
  if (!queue.length) {
    returnListEl.innerHTML = '<p class="text-muted">Chưa có phiếu cần trả.</p>';
    return;
  }
  returnListEl.innerHTML = queue
    .map((borrow) => {
      const due = borrow.dueDate ? formatDate(borrow.dueDate) : 'Chưa rõ';
      const badge = borrow.status === 'overdue' ? '· Quá hạn' : '';
      return `
        <div class="return-list">
          <div>
            <p><strong>${escapeHtml(borrow.user?.username || 'Không rõ')}</strong> · ${escapeHtml(borrow.book?.title || borrow.book?.bookID || '')}</p>
            <small>Hạn: ${due} ${badge}</small>
          </div>
          <div>
            <button class="btn ${borrow.status === 'overdue' ? 'btn-secondary' : 'btn-outline'}" type="button" data-action="return" data-borrow-id="${borrow.id}">
              ${borrow.status === 'overdue' ? 'Xử lý trả' : 'Hoàn trả'}
            </button>
          </div>
        </div>
      `;
    })
    .join('');
}

function updateOverdueStats() {
  const overdueBorrows = state.borrows.filter((borrow) => borrow.status === 'overdue');
  const resolved = state.borrows.filter((borrow) => borrow.returnDate && borrow.dueDate && borrow.returnDate > borrow.dueDate);
  const rate = Number(fineRateInput?.value) || 5000;
  const totalFine = overdueBorrows.reduce((sum, borrow) => sum + borrow.fineDays * rate, 0);
  if (overdueCountEl) overdueCountEl.textContent = overdueBorrows.length.toString();
  if (overdueResolvedEl) overdueResolvedEl.textContent = resolved.length.toString();
  if (overdueFineEl) overdueFineEl.textContent = formatCurrency(totalFine);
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

function formatBorrowCode(id) {
  if (!id) return 'BR-???';
  return `BR-${String(id).slice(-6).toUpperCase()}`;
}

if (filterSearch) {
  filterSearch.addEventListener('input', (event) => {
    state.filters.search = event.target.value;
    applyFilters();
  });
}

if (filterStatus) {
  filterStatus.addEventListener('change', (event) => {
    state.filters.status = event.target.value;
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

if (borrowForm) {
  borrowForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!isAdmin()) {
      setStatus(borrowFeedback, 'Cần đăng nhập bằng tài khoản admin để tạo phiếu', 'error');
      return;
    }
    const formData = new FormData(borrowForm);
    const payload = {
      userId: formData.get('userId'),
      bookId: formData.get('bookId'),
      borrowDate: formData.get('borrowDate'),
      dueDate: formData.get('dueDate')
    };

    if (!payload.userId || !payload.bookId || !payload.borrowDate || !payload.dueDate) {
      setStatus(borrowFeedback, 'Vui lòng chọn đầy đủ độc giả, sách và ngày', 'error');
      return;
    }
    if (new Date(payload.dueDate) < new Date(payload.borrowDate)) {
      setStatus(borrowFeedback, 'Hạn trả phải sau ngày mượn', 'error');
      return;
    }
    const submitBtn = borrowForm.querySelector('button[type="submit"]');
    toggleBusy(submitBtn, true);
    setStatus(borrowFeedback, '', 'info');
    try {
      await apiRequest('/borrows', { method: 'POST', body: payload });
      setStatus(borrowFeedback, 'Đã tạo phiếu mượn', 'success');
      borrowForm.reset();
      setDefaultDates();
      await Promise.all([loadBooks(), loadBorrows()]);
    } catch (err) {
      setStatus(borrowFeedback, getErrorMessage(err, 'Không thể tạo phiếu'), 'error');
    } finally {
      toggleBusy(submitBtn, false);
    }
  });

  borrowForm.addEventListener('reset', () => {
    setTimeout(() => setDefaultDates(), 0);
  });
}

if (tableBody) {
  tableBody.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-action]');
    if (!btn) return;
    const borrowId = btn.dataset.borrowId;
    if (!borrowId) return;
    if (btn.dataset.action === 'return') {
      await handleReturn(borrowId);
      return;
    }
    if (btn.dataset.action === 'delete') {
      await handleDelete(borrowId);
    }
  });
}

if (returnListEl) {
  returnListEl.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-action="return"]');
    if (!btn) return;
    const borrowId = btn.dataset.borrowId;
    if (borrowId) {
      await handleReturn(borrowId);
    }
  });
}

async function handleReturn(borrowId) {
  if (!isAdmin()) {
    setStatus(returnFeedback, 'Cần quyền admin để xử lý trả sách', 'error');
    return;
  }
  try {
    await apiRequest(`/borrows/${borrowId}/return`, { method: 'PUT' });
    setStatus(returnFeedback, 'Đã cập nhật trạng thái trả sách', 'success');
    await Promise.all([loadBooks(), loadBorrows()]);
  } catch (err) {
    setStatus(returnFeedback, getErrorMessage(err, 'Không thể xử lý trả sách'), 'error');
  }
}

async function handleDelete(borrowId) {
  if (!isAdmin()) {
    setStatus(tableFeedback, 'Chỉ admin mới được xóa phiếu', 'error');
    return;
  }
  if (!confirm('Bạn chắc chắn muốn xóa phiếu này?')) return;
  try {
    await apiRequest(`/borrows/${borrowId}`, { method: 'DELETE' });
    setStatus(tableFeedback, 'Đã xóa phiếu mượn', 'success');
    await Promise.all([loadBooks(), loadBorrows()]);
  } catch (err) {
    setStatus(tableFeedback, getErrorMessage(err, 'Không thể xóa phiếu'), 'error');
  }
}

if (fineSubmitBtn) {
  fineSubmitBtn.addEventListener('click', () => {
    const rate = Number(fineRateInput?.value) || 0;
    const days = Number(fineDaysInput?.value) || 0;
    const total = rate * days;
    setStatus(fineResultEl, `Tiền phạt dự kiến: ${formatCurrency(total)}`, 'info');
  });
}

if (fineRateInput) {
  fineRateInput.addEventListener('change', () => updateOverdueStats());
}

if (exportBtn) {
  exportBtn.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state.filtered, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'borrows.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  });
}
