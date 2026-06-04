/**
 * auth.js — Authentication UI & Logic
 * Handles: Login, Register, Forgot Password, Reset Password, Change Password, Logout
 */
(function () {
    'use strict';

    const API = '/api/auth';

    // ─── Token helpers ────────────────────────────────────────────────────────
    const Auth = {
        getAccessToken:  () => localStorage.getItem('access_token'),
        getRefreshToken: () => localStorage.getItem('refresh_token'),
        getUser:         () => { try { return JSON.parse(localStorage.getItem('auth_user')); } catch { return null; } },

        save(tokens, user) {
            localStorage.setItem('access_token',  tokens.access_token);
            localStorage.setItem('refresh_token', tokens.refresh_token);
            localStorage.setItem('auth_user',     JSON.stringify(user));
        },

        clear() {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            localStorage.removeItem('auth_user');
        },

        isLoggedIn() {
            return !!this.getAccessToken();
        },

        /** Attach Authorization header to every fetch call automatically */
        async fetchAuth(url, options = {}) {
            const token = this.getAccessToken();
            options.headers = options.headers || {};
            if (token) options.headers['Authorization'] = `Bearer ${token}`;

            let res = await fetch(url, options);

            // If 401, try to refresh
            if (res.status === 401 && this.getRefreshToken()) {
                const refreshed = await this._tryRefresh();
                if (refreshed) {
                    options.headers['Authorization'] = `Bearer ${this.getAccessToken()}`;
                    res = await fetch(url, options);
                } else {
                    this.clear();
                    AuthUI.showScreen('login');
                    return res;
                }
            }
            return res;
        },

        async _tryRefresh() {
            try {
                const res = await fetch(`${API}/refresh`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ refresh_token: this.getRefreshToken() })
                });
                if (!res.ok) return false;
                const data = await res.json();
                localStorage.setItem('access_token', data.access_token);
                return true;
            } catch {
                return false;
            }
        }
    };

    // ─── UI helpers ───────────────────────────────────────────────────────────
    const AuthUI = {
        overlay:    null,
        screens:    {},
        currentScreen: null,

        init() {
            this.overlay = document.getElementById('auth-overlay');
            this.screens = {
                login:           document.getElementById('auth-screen-login'),
                register:        document.getElementById('auth-screen-register'),
                forgot:          document.getElementById('auth-screen-forgot'),
                forgot_sent:     document.getElementById('auth-screen-forgot-sent'),
                reset:           document.getElementById('auth-screen-reset'),
                change_password: document.getElementById('auth-screen-change-password'),
            };
            this._bindEvents();
        },

        showScreen(name) {
            this.currentScreen = name;
            // Hide all
            Object.values(this.screens).forEach(s => s && s.classList.add('hidden'));
            // Show target
            if (this.screens[name]) this.screens[name].classList.remove('hidden');

            if (name === 'change_password') {
                this.overlay.classList.add('active');
            } else if (name === null) {
                this.overlay.classList.remove('active');
            } else {
                this.overlay.classList.add('active');
            }
        },

        hide() { this.showScreen(null); },

        setLoading(btn, loading) {
            if (loading) {
                btn.dataset.originalText = btn.innerHTML;
                btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Đang xử lý...';
                btn.disabled = true;
            } else {
                btn.innerHTML = btn.dataset.originalText || btn.innerHTML;
                btn.disabled = false;
            }
        },

        showError(containerId, message) {
            const el = document.getElementById(containerId);
            if (!el) return;
            el.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${message}`;
            el.classList.remove('hidden', 'auth-success');
            el.classList.add('auth-error');
        },

        showSuccess(containerId, message) {
            const el = document.getElementById(containerId);
            if (!el) return;
            el.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${message}`;
            el.classList.remove('hidden', 'auth-error');
            el.classList.add('auth-success');
        },

        clearMsg(containerId) {
            const el = document.getElementById(containerId);
            if (el) { el.innerHTML = ''; el.classList.add('hidden'); }
        },

        /** Read ?token= from URL for reset password flow */
        getResetTokenFromURL() {
            return new URLSearchParams(window.location.search).get('token');
        },

        _bindEvents() {
            // ── Switch links ──────────────────────────────────────────────────
            document.getElementById('link-to-register')   ?.addEventListener('click', e => { e.preventDefault(); this.showScreen('register'); });
            document.getElementById('link-to-login')      ?.addEventListener('click', e => { e.preventDefault(); this.showScreen('login'); });
            document.getElementById('link-to-login-2')    ?.addEventListener('click', e => { e.preventDefault(); this.showScreen('login'); });
            document.getElementById('link-to-login-3')    ?.addEventListener('click', e => { e.preventDefault(); this.showScreen('login'); });
            document.getElementById('link-to-forgot')     ?.addEventListener('click', e => { e.preventDefault(); this.showScreen('forgot'); });
            document.getElementById('link-change-password')?.addEventListener('click', e => { e.preventDefault(); this.showScreen('change_password'); });

            // ── Logout ────────────────────────────────────────────────────────
            document.getElementById('btn-logout')?.addEventListener('click', () => this._handleLogout());

            // ── Toggle password visibility ────────────────────────────────────
            document.querySelectorAll('.toggle-pw').forEach(btn => {
                btn.addEventListener('click', () => {
                    const targetId = btn.dataset.target;
                    const input = document.getElementById(targetId);
                    if (!input) return;
                    const isText = input.type === 'text';
                    input.type = isText ? 'password' : 'text';
                    btn.querySelector('i').className = isText ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
                });
            });

            // ── Form submissions ──────────────────────────────────────────────
            document.getElementById('form-login')           ?.addEventListener('submit', e => { e.preventDefault(); this._handleLogin(); });
            document.getElementById('form-register')        ?.addEventListener('submit', e => { e.preventDefault(); this._handleRegister(); });
            document.getElementById('form-forgot')          ?.addEventListener('submit', e => { e.preventDefault(); this._handleForgot(); });
            document.getElementById('form-reset')           ?.addEventListener('submit', e => { e.preventDefault(); this._handleReset(); });
            document.getElementById('form-change-password') ?.addEventListener('submit', e => { e.preventDefault(); this._handleChangePassword(); });

            // ── Close change-password overlay on backdrop click ───────────────
            this.overlay?.addEventListener('click', e => {
                if (e.target === this.overlay && this.currentScreen === 'change_password') {
                    this.hide();
                }
            });
        },

        // ── Handlers ─────────────────────────────────────────────────────────
        async _handleLogin() {
            const btn   = document.getElementById('btn-login');
            const email = document.getElementById('login-email').value.trim();
            const pass  = document.getElementById('login-password').value;
            this.clearMsg('login-msg');
            this.setLoading(btn, true);

            try {
                const res = await fetch(`${API}/login`, {
                    method:  'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body:    JSON.stringify({ email, password: pass })
                });
                const data = await res.json();

                if (!res.ok) {
                    this.showError('login-msg', data.detail || 'Đăng nhập thất bại.');
                    return;
                }

                // Fetch user profile
                const meRes = await fetch(`${API}/me`, {
                    headers: { 'Authorization': `Bearer ${data.access_token}` }
                });
                const user = await meRes.json();

                Auth.save(data, user);
                this.hide();
                onLoginSuccess(user);
            } catch {
                this.showError('login-msg', 'Lỗi kết nối tới server.');
            } finally {
                this.setLoading(btn, false);
            }
        },

        async _handleRegister() {
            const btn = document.getElementById('btn-register');
            const payload = {
                email:            document.getElementById('reg-email').value.trim(),
                username:         document.getElementById('reg-username').value.trim(),
                password:         document.getElementById('reg-password').value,
                confirm_password: document.getElementById('reg-confirm-password').value
            };
            this.clearMsg('register-msg');
            this.setLoading(btn, true);

            try {
                const res  = await fetch(`${API}/register`, {
                    method:  'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body:    JSON.stringify(payload)
                });
                const data = await res.json();

                if (!res.ok) {
                    // Pydantic validation errors come as array
                    const msg = Array.isArray(data.detail)
                        ? data.detail.map(e => e.msg).join('; ')
                        : (data.detail || 'Đăng ký thất bại.');
                    this.showError('register-msg', msg);
                    return;
                }

                this.showSuccess('register-msg', 'Tạo tài khoản thành công! Đang chuyển đến đăng nhập...');
                setTimeout(() => this.showScreen('login'), 1500);
            } catch {
                this.showError('register-msg', 'Lỗi kết nối tới server.');
            } finally {
                this.setLoading(btn, false);
            }
        },

        async _handleForgot() {
            const btn   = document.getElementById('btn-forgot');
            const email = document.getElementById('forgot-email').value.trim();
            this.clearMsg('forgot-msg');
            this.setLoading(btn, true);

            try {
                const res = await fetch(`${API}/forgot-password`, {
                    method:  'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body:    JSON.stringify({ email })
                });

                // Always show generic success (API design prevents email enumeration)
                this.showScreen('forgot_sent');
            } catch {
                this.showError('forgot-msg', 'Lỗi kết nối tới server.');
            } finally {
                this.setLoading(btn, false);
            }
        },

        async _handleReset() {
            const btn   = document.getElementById('btn-reset');
            const token = document.getElementById('reset-token-input').value.trim()
                       || this.getResetTokenFromURL();
            const payload = {
                token:            token,
                new_password:     document.getElementById('reset-new-password').value,
                confirm_password: document.getElementById('reset-confirm-password').value
            };
            this.clearMsg('reset-msg');
            this.setLoading(btn, true);

            try {
                const res  = await fetch(`${API}/reset-password`, {
                    method:  'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body:    JSON.stringify(payload)
                });
                const data = await res.json();

                if (!res.ok) {
                    const msg = Array.isArray(data.detail)
                        ? data.detail.map(e => e.msg).join('; ')
                        : (data.detail || 'Đặt lại mật khẩu thất bại.');
                    this.showError('reset-msg', msg);
                    return;
                }

                this.showSuccess('reset-msg', 'Đặt lại mật khẩu thành công! Đang chuyển sang đăng nhập...');
                // Clean URL token
                window.history.replaceState({}, '', window.location.pathname);
                setTimeout(() => this.showScreen('login'), 2000);
            } catch {
                this.showError('reset-msg', 'Lỗi kết nối tới server.');
            } finally {
                this.setLoading(btn, false);
            }
        },

        async _handleChangePassword() {
            const btn = document.getElementById('btn-change-password');
            const payload = {
                current_password: document.getElementById('cp-current-password').value,
                new_password:     document.getElementById('cp-new-password').value,
                confirm_password: document.getElementById('cp-confirm-password').value
            };
            this.clearMsg('change-password-msg');
            this.setLoading(btn, true);

            try {
                const res  = await Auth.fetchAuth(`${API}/change-password`, {
                    method:  'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body:    JSON.stringify(payload)
                });
                const data = await res.json();

                if (!res.ok) {
                    const msg = Array.isArray(data.detail)
                        ? data.detail.map(e => e.msg).join('; ')
                        : (data.detail || 'Đổi mật khẩu thất bại.');
                    this.showError('change-password-msg', msg);
                    return;
                }

                this.showSuccess('change-password-msg', 'Đổi mật khẩu thành công! Vui lòng đăng nhập lại.');
                Auth.clear();
                setTimeout(() => { this.hide(); this.showScreen('login'); }, 2000);
            } catch {
                this.showError('change-password-msg', 'Lỗi kết nối tới server.');
            } finally {
                this.setLoading(btn, false);
            }
        },

        async _handleLogout() {
            const rt = Auth.getRefreshToken();
            if (rt) {
                try {
                    await fetch(`${API}/logout`, {
                        method:  'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body:    JSON.stringify({ refresh_token: rt })
                    });
                } catch { /* ignore */ }
            }
            Auth.clear();
            onLogout();
        }
    };

    // ─── App-level callbacks ──────────────────────────────────────────────────
    function onLoginSuccess(user) {
        // Update sidebar user info
        const usernameEl = document.getElementById('sidebar-username');
        const roleEl     = document.getElementById('sidebar-user-role');
        const avatarEl   = document.getElementById('sidebar-avatar-letter');

        if (usernameEl) usernameEl.textContent = user.username;
        if (roleEl)     roleEl.textContent     = user.role === 'admin' ? '⭐ Admin' : '🎓 Học viên';
        if (avatarEl)   avatarEl.textContent   = (user.username || 'U')[0].toUpperCase();

        // Show the main app (use style, not class — .hidden not defined in CSS)
        const appContainer = document.getElementById('app-container');
        if (appContainer) appContainer.style.display = '';

        // Trigger app init if defined
        if (typeof window.__appInit === 'function') window.__appInit();
    }

    function onLogout() {
        // Hide main app (use style, not class)
        const appContainer = document.getElementById('app-container');
        if (appContainer) appContainer.style.display = 'none';
        // Clear sidebar
        const usernameEl = document.getElementById('sidebar-username');
        if (usernameEl) usernameEl.textContent = 'Học viên';
        AuthUI.showScreen('login');
    }

    // ─── Bootstrap ────────────────────────────────────────────────────────────
    document.addEventListener('DOMContentLoaded', () => {
        AuthUI.init();

        // Check if URL has a reset token → go to reset screen
        const resetToken = AuthUI.getResetTokenFromURL();
        if (resetToken) {
            document.getElementById('reset-token-input').value = resetToken;
            AuthUI.showScreen('reset');
            return;
        }

        if (Auth.isLoggedIn()) {
            // Verify token is still valid
            fetch(`${API}/me`, {
                headers: { 'Authorization': `Bearer ${Auth.getAccessToken()}` }
            }).then(async res => {
                if (res.ok) {
                    const user = await res.json();
                    Auth.save({ access_token: Auth.getAccessToken(), refresh_token: Auth.getRefreshToken() }, user);
                    onLoginSuccess(user);
                } else {
                    Auth.clear();
                    AuthUI.showScreen('login');
                }
            }).catch(() => AuthUI.showScreen('login'));
        } else {
            AuthUI.showScreen('login');
        }
    });

    // Expose Auth for app.js to use in API calls
    window.Auth = Auth;
    window.AuthUI = AuthUI;
})();
