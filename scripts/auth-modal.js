/* ==========================================================================
   GamjA Auth Modal Controller (Login & Sign Up with Supabase Auth)
   Exposes window.GamjA.authModal = { init, open, close }
   ========================================================================== */

(function () {
  window.GamjA = window.GamjA || {};

  const CLOSE_ANIMATION_MS = 220;

  let rootEl = null;
  let backdropEl = null;
  let isOpen = false;
  let isInitialized = false;
  let isSubmitting = false;
  let closeTimer = null;
  let lastFocusedEl = null;

  let currentMode = 'login'; // 'login' | 'signup'
  let currentNotice = '';
  let bannerState = null; // { type: 'error' | 'info', message: string } | null

  let onAuthSuccessCallback = null;
  let onCloseCallback = null;

  function escapeHTML(value) {
    if (window.GamjA && window.GamjA.utils && window.GamjA.utils.escapeHTML) {
      return window.GamjA.utils.escapeHTML(value);
    }
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildModalMarkup(prefillEmail) {
    const isSignup = currentMode === 'signup';
    const titleText = isSignup ? 'GamjA 회원가입' : 'GamjA 로그인';
    const submitLabel = isSignup ? '회원가입 완료' : '로그인';
    const footerPrompt = isSignup ? '이미 계정이 있으신가요?' : '아직 GamjA 회원이 아니신가요?';
    const footerAction = isSignup ? '로그인하기' : '회원가입하기';
    const nextMode = isSignup ? 'login' : 'signup';

    const noticeHTML = currentNotice
      ? `<div class="auth-modal__notice" role="status">${escapeHTML(currentNotice)}</div>`
      : '';

    const bannerHTML = bannerState
      ? `<div class="auth-modal__alert auth-modal__alert--${
          bannerState.type === 'info' ? 'info' : 'error'
        }" role="alert">${escapeHTML(bannerState.message)}</div>`
      : '';

    const nicknameFieldHTML = isSignup
      ? `
        <div class="auth-modal__field" data-auth-field="nickname">
          <label class="auth-modal__label" for="auth-nickname-input">
            닉네임<span class="auth-modal__required" aria-hidden="true">*</span>
          </label>
          <input
            type="text"
            id="auth-nickname-input"
            name="nickname"
            class="input-field"
            maxlength="30"
            placeholder="예: 고소한감자"
            autocomplete="nickname"
            required
          />
          <p class="auth-modal__hint">목록과 상세 화면에 표시되는 공개 이름이에요 (최대 30자)</p>
          <p class="auth-modal__error" data-auth-error="nickname" role="alert"></p>
        </div>
      `
      : '';

    return `
      <div
        class="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
      >
        <div class="auth-modal__header">
          <div class="auth-modal__brand">
            <img
              class="auth-modal__logo"
              src="assets/logo-gamja.svg"
              alt=""
              width="34"
              height="34"
            />
            <h2 id="auth-modal-title" class="auth-modal__title">${titleText}</h2>
          </div>
          <button
            type="button"
            class="auth-modal__close"
            data-auth-close
            aria-label="로그인 창 닫기"
          >
            <svg
              class="auth-modal__close-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        ${noticeHTML}

        <div class="auth-modal__tabs" role="tablist" aria-label="로그인 및 회원가입 전환">
          <button
            type="button"
            role="tab"
            class="auth-modal__tab${!isSignup ? ' is-active' : ''}"
            data-auth-tab="login"
            aria-selected="${String(!isSignup)}"
          >
            로그인
          </button>
          <button
            type="button"
            role="tab"
            class="auth-modal__tab${isSignup ? ' is-active' : ''}"
            data-auth-tab="signup"
            aria-selected="${String(isSignup)}"
          >
            회원가입
          </button>
        </div>

        <form class="auth-modal__form" id="auth-modal-form" novalidate>
          ${bannerHTML}

          ${nicknameFieldHTML}

          <div class="auth-modal__field" data-auth-field="email">
            <label class="auth-modal__label" for="auth-email-input">
              이메일<span class="auth-modal__required" aria-hidden="true">*</span>
            </label>
            <input
              type="email"
              id="auth-email-input"
              name="email"
              class="input-field"
              value="${escapeHTML(prefillEmail || '')}"
              placeholder="example@gamja.kr"
              autocomplete="email"
              required
            />
            <p class="auth-modal__error" data-auth-error="email" role="alert"></p>
          </div>

          <div class="auth-modal__field" data-auth-field="password">
            <label class="auth-modal__label" for="auth-password-input">
              비밀번호<span class="auth-modal__required" aria-hidden="true">*</span>
            </label>
            <input
              type="password"
              id="auth-password-input"
              name="password"
              class="input-field"
              placeholder="${isSignup ? '6자 이상 입력해 주세요' : '비밀번호를 입력해 주세요'}"
              autocomplete="${isSignup ? 'new-password' : 'current-password'}"
              minlength="6"
              required
            />
            <p class="auth-modal__error" data-auth-error="password" role="alert"></p>
          </div>

          <button
            type="submit"
            class="btn btn-primary btn-lg auth-modal__submit"
            id="auth-modal-submit"
          >
            ${submitLabel}
          </button>
        </form>

        <div class="auth-modal__footer">
          <span>${footerPrompt}</span>
          <button
            type="button"
            class="auth-modal__switch-btn"
            data-auth-tab="${nextMode}"
          >
            ${footerAction}
          </button>
        </div>
      </div>
    `;
  }

  function setFieldError(fieldName, message) {
    if (!backdropEl) return;
    const fieldEl = backdropEl.querySelector(`[data-auth-field="${fieldName}"]`);
    const errorEl = backdropEl.querySelector(`[data-auth-error="${fieldName}"]`);
    if (!fieldEl || !errorEl) return;

    fieldEl.classList.toggle('is-invalid', Boolean(message));
    errorEl.textContent = message || '';
  }

  function renderContent(prefillEmail) {
    if (!backdropEl) return;
    backdropEl.innerHTML = buildModalMarkup(prefillEmail);

    const form = backdropEl.querySelector('#auth-modal-form');
    if (form) {
      form.addEventListener('submit', handleSubmit);
      form.addEventListener('input', (event) => {
        const input = event.target;
        if (input && input.name) {
          setFieldError(input.name, '');
        }
      });
    }
  }

  function switchMode(nextMode, options) {
    const opts = options || {};
    const emailInput = backdropEl && backdropEl.querySelector('#auth-email-input');
    const preservedEmail =
      typeof opts.prefillEmail === 'string'
        ? opts.prefillEmail
        : emailInput
          ? emailInput.value.trim()
          : '';

    currentMode = nextMode === 'signup' ? 'signup' : 'login';
    bannerState = opts.banner || null;
    renderContent(preservedEmail);

    const firstInput =
      currentMode === 'signup'
        ? backdropEl.querySelector('#auth-nickname-input')
        : backdropEl.querySelector('#auth-email-input');
    if (firstInput) {
      firstInput.focus({ preventScroll: true });
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting || !backdropEl) return;

    const form = event.currentTarget;
    const nicknameInput = form.querySelector('#auth-nickname-input');
    const emailInput = form.querySelector('#auth-email-input');
    const passwordInput = form.querySelector('#auth-password-input');
    const submitBtn = form.querySelector('#auth-modal-submit');

    const nickname = nicknameInput ? nicknameInput.value.trim() : '';
    const email = emailInput ? emailInput.value.trim() : '';
    const password = passwordInput ? passwordInput.value : '';

    let firstInvalid = null;

    if (currentMode === 'signup') {
      if (!nickname) {
        setFieldError('nickname', '닉네임을 입력해 주세요.');
        firstInvalid = firstInvalid || nicknameInput;
      } else if (nickname.length > 30) {
        setFieldError('nickname', '닉네임은 최대 30자까지 입력할 수 있어요.');
        firstInvalid = firstInvalid || nicknameInput;
      } else {
        setFieldError('nickname', '');
      }
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError('email', '올바른 이메일 주소를 입력해 주세요.');
      firstInvalid = firstInvalid || emailInput;
    } else {
      setFieldError('email', '');
    }

    if (!password) {
      setFieldError('password', '비밀번호를 입력해 주세요.');
      firstInvalid = firstInvalid || passwordInput;
    } else if (password.length < 6) {
      setFieldError('password', '비밀번호는 6자 이상 입력해 주세요.');
      firstInvalid = firstInvalid || passwordInput;
    } else {
      setFieldError('password', '');
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const authApi = window.GamjA && window.GamjA.auth;
    if (!authApi) {
      bannerState = { type: 'error', message: '인증 모듈을 불러오지 못했어요.' };
      renderContent(email);
      return;
    }

    isSubmitting = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = currentMode === 'signup' ? '회원가입 중...' : '로그인 중...';
    }

    try {
      if (currentMode === 'signup') {
        const result = await authApi.signUp({ email, password, nickname });
        if (result.needsEmailConfirmation) {
          switchMode('login', {
            prefillEmail: email,
            banner: {
              type: 'info',
              message:
                '회원가입이 완료되었어요! 이메일로 전송된 인증 링크를 누른 뒤 로그인해 주세요.',
            },
          });
          return;
        }

        const successResult = {
          mode: 'signup',
          user: result.user,
          profile: result.profile,
        };
        close({ silent: true });
        if (typeof onAuthSuccessCallback === 'function') {
          onAuthSuccessCallback(successResult);
        }
      } else {
        const result = await authApi.signIn({ email, password });
        const successResult = {
          mode: 'login',
          user: result.user,
          profile: result.profile,
        };
        close({ silent: true });
        if (typeof onAuthSuccessCallback === 'function') {
          onAuthSuccessCallback(successResult);
        }
      }
    } catch (error) {
      const preservedNickname = nickname;
      bannerState = {
        type: 'error',
        message: (error && error.message) || '처리 중 오류가 발생했어요.',
      };
      renderContent(email);
      if (currentMode === 'signup' && preservedNickname) {
        const nextNickInput = backdropEl.querySelector('#auth-nickname-input');
        if (nextNickInput) {
          nextNickInput.value = preservedNickname;
        }
      }
    } finally {
      isSubmitting = false;
      const activeSubmitBtn = backdropEl && backdropEl.querySelector('#auth-modal-submit');
      if (activeSubmitBtn) {
        activeSubmitBtn.disabled = false;
        activeSubmitBtn.textContent =
          currentMode === 'signup' ? '회원가입 완료' : '로그인';
      }
    }
  }

  function handleBackdropClick(event) {
    if (event.target === backdropEl) {
      close();
      return;
    }

    if (event.target.closest('[data-auth-close]')) {
      close();
      return;
    }

    const tabBtn = event.target.closest('[data-auth-tab]');
    if (tabBtn && !isSubmitting) {
      const targetMode = tabBtn.dataset.authTab;
      if (targetMode && targetMode !== currentMode) {
        switchMode(targetMode);
      }
    }
  }

  function handleKeyDown(event) {
    if (!isOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  }

  function ensureBackdrop() {
    if (!rootEl) {
      rootEl = document.createElement('div');
      rootEl.id = 'auth-modal-root';
      document.body.appendChild(rootEl);
    }

    if (!backdropEl || !rootEl.contains(backdropEl)) {
      backdropEl = document.createElement('div');
      backdropEl.className = 'auth-modal-backdrop';
      backdropEl.hidden = true;
      backdropEl.setAttribute('aria-hidden', 'true');
      backdropEl.addEventListener('click', handleBackdropClick);
      rootEl.innerHTML = '';
      rootEl.appendChild(backdropEl);
    }
  }

  function init(options) {
    const config = options || {};
    if (config.modalRoot) {
      rootEl = config.modalRoot;
    }
    onAuthSuccessCallback =
      typeof config.onAuthSuccess === 'function' ? config.onAuthSuccess : null;
    onCloseCallback = typeof config.onClose === 'function' ? config.onClose : null;

    ensureBackdrop();

    if (!isInitialized) {
      document.addEventListener('keydown', handleKeyDown);
      isInitialized = true;
    }
  }

  function open(options) {
    const opts = options || {};
    if (!isInitialized) {
      init({});
    } else {
      ensureBackdrop();
    }

    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }

    if (!isOpen && document.activeElement instanceof HTMLElement) {
      lastFocusedEl = document.activeElement;
    }

    currentMode = opts.mode === 'signup' ? 'signup' : 'login';
    currentNotice = opts.notice || '';
    bannerState = null;

    renderContent('');

    backdropEl.hidden = false;
    backdropEl.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    isOpen = true;

    requestAnimationFrame(() => {
      if (backdropEl && isOpen) {
        backdropEl.classList.add('is-open');
        const firstInput =
          currentMode === 'signup'
            ? backdropEl.querySelector('#auth-nickname-input')
            : backdropEl.querySelector('#auth-email-input');
        if (firstInput) {
          firstInput.focus({ preventScroll: true });
        }
      }
    });
  }

  function close(options) {
    const opts = options || {};
    if (!backdropEl) return;

    const wasOpen = isOpen;
    isOpen = false;
    backdropEl.classList.remove('is-open');
    backdropEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');

    if (closeTimer) {
      clearTimeout(closeTimer);
    }

    closeTimer = setTimeout(() => {
      if (!isOpen && backdropEl) {
        backdropEl.hidden = true;
      }
      closeTimer = null;
    }, CLOSE_ANIMATION_MS);

    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      if (document.body.contains(lastFocusedEl)) {
        lastFocusedEl.focus({ preventScroll: true });
      }
      lastFocusedEl = null;
    }

    if (wasOpen && !opts.silent && typeof onCloseCallback === 'function') {
      onCloseCallback();
    }
  }

  window.GamjA.authModal = {
    init,
    open,
    close,
  };
})();
