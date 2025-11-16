import { apiRequest, getErrorMessage, isAdmin } from '../../shared/js/apiClient.js';
import { initCommonUI, setStatus, paginate, toggleBusy } from './common.js';

const readerForm = document.querySelector('[data-reader-form]');
const readerFeedback = document.querySelector('[data-reader-feedback]');
const tableBody = document.getElementById('reader-table-body');
const tableFeedback = document.querySelector('[data-reader-table-feedback]');
const paginationEl = document.getElementById('reader-pagination');
const applyFilterBtn = document.querySelector('[data-reader-apply-filter]');
const filterControls = {
  search: document.querySelector('[data-reader-filter="search"]'),
  class: document.querySelector('[data-reader-filter="class"]'),
  ageFrom: document.querySelector('[data-reader-filter="ageFrom"]'),
  ageTo: document.querySelector('[data-reader-filter="ageTo"]')
};

const state = {
  students: [],
  filtered: [],
  page: 1,
  pageSize: 10,
  editingId: null
};

initCommonUI();
loadStudents();

function getField(name) {
  return readerForm?.elements?.namedItem(name);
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

async function loadStudents() {
  setStatus(tableFeedback, 'Đang tải danh sách độc giả...', 'info');
  try {
    const data = await apiRequest('/api/students', { auth: false });
    const students = Array.isArray(data?.students) ? data.students : [];
    state.students = students;
    setStatus(tableFeedback, '', 'info');
    syncClassOptions();
    applyFilters();
  } catch (err) {
    setStatus(tableFeedback, getErrorMessage(err, 'Không thể tải danh sách độc giả'), 'error');
  }
}

function syncClassOptions() {
  if (!filterControls.class) return;
  const current = filterControls.class.value;
  filterControls.class.innerHTML = '';
  const baseOption = document.createElement('option');
  baseOption.value = '';
  baseOption.textContent = 'Lớp học (tất cả)';
  filterControls.class.appendChild(baseOption);
  const classes = Array.from(new Set(state.students.map((s) => s.class).filter(Boolean))).sort((a, b) => a.localeCompare(b));
  classes.forEach((cls) => {
    const option = document.createElement('option');
    option.value = cls;
    option.textContent = cls;
    filterControls.class.appendChild(option);
  });
  filterControls.class.value = classes.includes(current) ? current : '';
}

function applyFilters() {
  const query = (filterControls.search?.value || '').trim().toLowerCase();
  const classFilter = filterControls.class?.value || '';
  const ageFrom = Number(filterControls.ageFrom?.value) || null;
  const ageTo = Number(filterControls.ageTo?.value) || null;

  state.filtered = state.students.filter((student) => {
    if (query) {
      const haystack = `${student.name || ''} ${student.rollNumber || ''}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (classFilter && student.class !== classFilter) return false;
    if (ageFrom && (!student.age || student.age < ageFrom)) return false;
    if (ageTo && (!student.age || student.age > ageTo)) return false;
    return true;
  });

  state.page = 1;
  renderTable();
}

function renderTable() {
  if (!tableBody) return;
  if (!state.filtered.length) {
    tableBody.innerHTML = '<tr><td colspan="5">Không có độc giả phù hợp</td></tr>';
    renderPagination({ currentPage: 1, totalPages: 1 });
    return;
  }

  const { pageItems, totalPages, currentPage } = paginate(state.filtered, state.page, state.pageSize);
  tableBody.innerHTML = pageItems
    .map((student) => `
      <tr>
        <td>${escapeHtml(student.name)}</td>
        <td>${escapeHtml(student.rollNumber)}</td>
        <td>${escapeHtml(student.class)}</td>
        <td>${student.age || '-'}</td>
        <td class="table-actions">
          <button class="text-btn" type="button" data-action="edit-student" data-student-id="${student._id}">✏️</button>
          <button class="text-btn text-danger" type="button" data-action="delete-student" data-student-id="${student._id}">❌</button>
        </td>
      </tr>
    `)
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
  info.textContent = `Trang ${currentPage}/${totalPages} · ${totalItems} độc giả`;

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.textContent = 'Trang sau →';
  nextBtn.dataset.pageDirection = 'next';
  nextBtn.disabled = currentPage >= totalPages;

  paginationEl.append(prevBtn, info, nextBtn);
}

function setEditingMode(student = null, options = {}) {
  if (!readerForm) return;
  const { silent = false, skipReset = false } = options;
  state.editingId = student?._id || null;
  const submitBtn = readerForm.querySelector('button[type="submit"]');
  if (state.editingId && student) {
    const nameField = getField('name');
    const rollField = getField('rollNumber');
    const classField = getField('class');
    const ageField = getField('age');
    if (nameField) nameField.value = student.name || '';
    if (rollField) rollField.value = student.rollNumber || '';
    if (classField) classField.value = student.class || '';
    if (ageField) ageField.value = student.age || '';
    if (submitBtn) submitBtn.textContent = 'Cập nhật độc giả';
    setStatus(readerFeedback, `Đang chỉnh sửa ${student.name}`, 'info');
  } else {
    if (!skipReset) {
      readerForm.reset();
    }
    if (submitBtn) submitBtn.textContent = 'Lưu độc giả';
    if (!silent) {
      setStatus(readerFeedback, '', 'info');
    }
  }
}

if (paginationEl) {
  paginationEl.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-page-direction]');
    if (!btn) return;
    const direction = btn.dataset.pageDirection;
    state.page += direction === 'next' ? 1 : -1;
    state.page = Math.max(1, Math.min(state.page, Math.ceil(state.filtered.length / state.pageSize) || 1));
    renderTable();
  });
}

if (applyFilterBtn) {
  applyFilterBtn.addEventListener('click', () => applyFilters());
}

Object.values(filterControls).forEach((control) => {
  if (!control) return;
  control.addEventListener('change', () => applyFilters());
});

if (filterControls.search) {
  filterControls.search.addEventListener('input', () => applyFilters());
}

if (readerForm) {
  readerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!isAdmin()) {
      setStatus(readerFeedback, 'Cần quyền admin để chỉnh sửa độc giả', 'error');
      return;
    }
    const formData = new FormData(readerForm);
    const payload = {
      name: formData.get('name')?.toString().trim(),
      rollNumber: formData.get('rollNumber')?.toString().trim(),
      class: formData.get('class')?.toString().trim(),
      age: formData.get('age') ? Number(formData.get('age')) : null
    };

    if (!payload.name || !payload.rollNumber || !payload.class || !payload.age) {
      setStatus(readerFeedback, 'Vui lòng nhập đầy đủ họ tên, lớp, mã độc giả và tuổi hợp lệ', 'error');
      return;
    }

    const submitBtn = readerForm.querySelector('button[type="submit"]');
    toggleBusy(submitBtn, true);
    setStatus(readerFeedback, '', 'info');

    const method = state.editingId ? 'PUT' : 'POST';
    const endpoint = state.editingId ? `/api/students/${state.editingId}` : '/api/students';

    try {
      await apiRequest(endpoint, { method, body: payload });
      setStatus(readerFeedback, state.editingId ? 'Đã cập nhật độc giả' : 'Đã thêm độc giả mới', 'success');
      setEditingMode(null, { silent: true });
      await loadStudents();
    } catch (err) {
      setStatus(readerFeedback, getErrorMessage(err, 'Không thể lưu độc giả'), 'error');
    } finally {
      toggleBusy(submitBtn, false);
    }
  });

  readerForm.addEventListener('reset', () => {
    setTimeout(() => setEditingMode(null, { skipReset: true }), 0);
  });
}

if (tableBody) {
  tableBody.addEventListener('click', async (event) => {
    const actionBtn = event.target.closest('[data-action]');
    if (!actionBtn) return;
    const studentId = actionBtn.dataset.studentId;
    if (!studentId) return;

    if (actionBtn.dataset.action === 'edit-student') {
      const student = state.students.find((item) => item._id === studentId);
      if (student) {
        setEditingMode(student);
      }
      return;
    }

    if (actionBtn.dataset.action === 'delete-student') {
      if (!isAdmin()) {
        setStatus(tableFeedback, 'Chỉ admin mới được xóa độc giả', 'error');
        return;
      }
      if (!confirm('Bạn chắc chắn muốn xóa độc giả này?')) return;
      try {
        await apiRequest(`/api/students/${studentId}`, { method: 'DELETE' });
        setStatus(tableFeedback, 'Đã xóa độc giả', 'success');
        state.students = state.students.filter((student) => student._id !== studentId);
        applyFilters();
      } catch (err) {
        setStatus(tableFeedback, getErrorMessage(err, 'Không thể xóa độc giả'), 'error');
      }
    }
  });
}
