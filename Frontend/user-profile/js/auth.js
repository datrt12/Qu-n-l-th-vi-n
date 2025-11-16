import { apiRequest, setAuthSession, getErrorMessage } from '../../shared/js/apiClient.js';

const loginForm = document.querySelector('[data-login-form]');
const loginFeedback = document.querySelector('[data-login-feedback]');
const registerForm = document.querySelector('[data-register-form]');
const registerFeedback = document.querySelector('[data-register-feedback]');

function showFeedback(element, message, variant = 'info') {
  if (!element) return;
  element.textContent = message || '';
  element.dataset.variant = variant;
  element.hidden = !message;
}

function decodeRoleFromToken(token) {
  if (!token) return '';
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload?.role || '';
  } catch (err) {
    return '';
  }
}

function toggleButtonState(button, isBusy) {
  if (!button) return;
  if (isBusy) {
    button.dataset.label = button.textContent;
    button.textContent = 'Đang xử lý...';
    button.disabled = true;
  } else {
    const prev = button.dataset.label;
    button.textContent = prev || button.textContent;
    button.disabled = false;
    delete button.dataset.label;
  }
}

if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = loginForm.elements.email?.value.trim();
    const password = loginForm.elements.password?.value.trim();
    if (!email || !password) {
      showFeedback(loginFeedback, 'Vui lòng nhập đầy đủ thông tin', 'error');
      return;
    }

    const submitBtn = loginForm.querySelector('button[type="submit"]');
    toggleButtonState(submitBtn, true);
    showFeedback(loginFeedback, '', 'info');

    try {
      const data = await apiRequest('/api/users/login', {
        method: 'POST',
        body: { username: email, password },
        auth: false
      });
      const token = data?.token;
      if (!token) {
        throw new Error('Máy chủ không trả về token');
      }
      const role = decodeRoleFromToken(token);
      setAuthSession({ token, role });
      showFeedback(loginFeedback, 'Đăng nhập thành công, đang chuyển hướng...', 'success');
      const target = role === 'admin' ? '../admin-profile/index.html' : 'index.html';
      setTimeout(() => {
        window.location.href = target;
      }, 700);
    } catch (err) {
      showFeedback(loginFeedback, getErrorMessage(err, 'Không thể đăng nhập'), 'error');
    } finally {
      toggleButtonState(loginForm.querySelector('button[type="submit"]'), false);
    }
  });
}

if (registerForm) {
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const fullName = registerForm.elements.fullname?.value.trim();
    const studentId = registerForm.elements.studentId?.value.trim();
    const email = registerForm.elements.email?.value.trim();
    const password = registerForm.elements.password?.value.trim();
    const confirm = registerForm.elements.confirm?.value.trim();

    if (!fullName || !studentId || !email || !password || !confirm) {
      showFeedback(registerFeedback, 'Vui lòng điền đầy đủ các trường bắt buộc', 'error');
      return;
    }

    if (password.length < 6) {
      showFeedback(registerFeedback, 'Mật khẩu cần ít nhất 6 ký tự', 'error');
      return;
    }

    if (password !== confirm) {
      showFeedback(registerFeedback, 'Mật khẩu xác nhận không khớp', 'error');
      return;
    }

    const submitBtn = registerForm.querySelector('button[type="submit"]');
    toggleButtonState(submitBtn, true);
    showFeedback(registerFeedback, '', 'info');

    try {
      await apiRequest('/api/users/register', {
        method: 'POST',
        body: {
          username: studentId,
          password,
          role: 'user'
        },
        auth: false
      });
      showFeedback(registerFeedback, 'Đăng ký thành công! Vui lòng đăng nhập.', 'success');
      registerForm.reset();
    } catch (err) {
      showFeedback(registerFeedback, getErrorMessage(err, 'Không thể đăng ký'), 'error');
    } finally {
      toggleButtonState(submitBtn, false);
    }
  });
}
