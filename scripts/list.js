/* ==========================================================================
   GamjA Screen 1: Header & Product List Screen
   Registers window.GamjA.listScreen
   ========================================================================== */

(function () {
  window.GamjA = window.GamjA || {};

  let headerRootEl = null;
  let mainRootEl = null;
  let callbacks = {
    onSelectProduct: null,
    onOpenWrite: null,
    onClickLogin: null,
    onClickLogout: null,
    onRetryLoad: null,
  };

  /* Cached DOM references (preserved across render calls to avoid losing focus/scroll) */
  let searchInputEl = null;
  let searchClearBtnEl = null;
  let loginBtnEl = null;
  let userChipEl = null;
  let userNicknameEl = null;
  let logoutBtnEl = null;
  let categoryListEl = null;
  let countEl = null;
  let availableToggleEl = null;
  let gridContainerEl = null;

  function getApp() {
    return window.GamjA;
  }

  function syncSearchUI() {
    if (!searchInputEl || !searchClearBtnEl) {
      return;
    }
    const query = getApp().state.filters.query || '';
    if (searchInputEl.value !== query) {
      searchInputEl.value = query;
    }
    searchClearBtnEl.classList.toggle('hidden', query.length === 0);
  }

  function resetFilters(options) {
    const opts = options || {};
    const { state } = getApp();
    state.filters.query = '';
    state.filters.category = '전체';
    state.filters.onlyAvailable = false;

    syncSearchUI();
    render();

    if (opts.scrollToTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function renderHeaderShell() {
    if (!headerRootEl) {
      return;
    }

    const { state } = getApp();
    const initialQuery = getApp().utils.escapeHTML(state.filters.query || '');
    const clearHiddenClass = state.filters.query ? '' : ' hidden';

    headerRootEl.classList.add('site-header');
    if (headerRootEl.tagName !== 'HEADER') {
      headerRootEl.setAttribute('role', 'banner');
    }

    headerRootEl.innerHTML = `
      <div class="container header-inner">
        <button
          type="button"
          class="brand-btn"
          data-role="brand-home"
          aria-label="GamjA 홈으로 이동 및 필터 초기화"
        >
          <img
            class="brand-logo"
            src="assets/logo-gamja.svg"
            alt="GamjA 로고"
            width="36"
            height="36"
          />
          <span class="brand-name">GamjA</span>
        </button>

        <div class="header-search" role="search">
          <svg
            class="header-search-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            class="header-search-input"
            data-role="search-input"
            value="${initialQuery}"
            placeholder="찾으시는 중고 상품을 검색해 보세요"
            aria-label="상품 검색"
            autocomplete="off"
          />
          <button
            type="button"
            class="header-search-clear${clearHiddenClass}"
            data-role="search-clear"
            aria-label="검색어 지우기"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="header-actions">
          <button
            type="button"
            class="btn btn-primary btn-sm"
            data-role="open-write"
          >
            <svg
              class="btn-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span>글쓰기</span>
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            data-role="click-login"
          >
            로그인
          </button>
          <span
            class="header-user-badge hidden"
            data-role="user-chip"
            aria-label="로그인한 사용자"
          >
            <span class="header-user-dot" aria-hidden="true"></span>
            <span class="header-user-name" data-role="user-nickname"></span>
          </span>
          <button
            type="button"
            class="btn btn-secondary btn-sm hidden"
            data-role="click-logout"
          >
            로그아웃
          </button>
        </div>
      </div>
    `;

    const brandBtn = headerRootEl.querySelector('[data-role="brand-home"]');
    searchInputEl = headerRootEl.querySelector('[data-role="search-input"]');
    searchClearBtnEl = headerRootEl.querySelector('[data-role="search-clear"]');
    const writeBtn = headerRootEl.querySelector('[data-role="open-write"]');
    loginBtnEl = headerRootEl.querySelector('[data-role="click-login"]');
    userChipEl = headerRootEl.querySelector('[data-role="user-chip"]');
    userNicknameEl = headerRootEl.querySelector('[data-role="user-nickname"]');
    logoutBtnEl = headerRootEl.querySelector('[data-role="click-logout"]');

    brandBtn.addEventListener('click', () => {
      resetFilters({ scrollToTop: true });
    });

    searchInputEl.addEventListener('input', (event) => {
      const value = event.target.value;
      getApp().state.filters.query = value;
      searchClearBtnEl.classList.toggle('hidden', value.length === 0);
      renderListContent();
    });

    searchInputEl.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && searchInputEl.value.length > 0) {
        getApp().state.filters.query = '';
        syncSearchUI();
        renderListContent();
      }
    });

    searchClearBtnEl.addEventListener('click', () => {
      getApp().state.filters.query = '';
      syncSearchUI();
      renderListContent();
      searchInputEl.focus();
    });

    writeBtn.addEventListener('click', () => {
      if (typeof callbacks.onOpenWrite === 'function') {
        callbacks.onOpenWrite();
      }
    });

    loginBtnEl.addEventListener('click', () => {
      if (typeof callbacks.onClickLogin === 'function') {
        callbacks.onClickLogin();
      }
    });

    logoutBtnEl.addEventListener('click', () => {
      if (typeof callbacks.onClickLogout === 'function') {
        callbacks.onClickLogout();
      }
    });
  }

  function renderAuthHeader() {
    if (!loginBtnEl || !userChipEl || !userNicknameEl || !logoutBtnEl) {
      return;
    }

    const { utils } = getApp();
    const loggedIn = Boolean(utils && utils.isLoggedIn && utils.isLoggedIn());
    const nickname = (utils && utils.getCurrentNickname && utils.getCurrentNickname()) || '감자이웃';

    loginBtnEl.classList.toggle('hidden', loggedIn);
    userChipEl.classList.toggle('hidden', !loggedIn);
    logoutBtnEl.classList.toggle('hidden', !loggedIn);

    if (loggedIn) {
      userNicknameEl.textContent = nickname;
      userChipEl.setAttribute('title', `${nickname} 님으로 로그인됨`);
    } else {
      userNicknameEl.textContent = '';
    }
  }

  function renderMainShell() {
    if (!mainRootEl) {
      return;
    }

    const { constants, utils } = getApp();
    const categoriesHTML = constants.CATEGORIES.map((category) => {
      const escaped = utils.escapeHTML(category);
      return `
        <button
          type="button"
          class="category-chip"
          data-category="${escaped}"
          aria-pressed="false"
        >
          ${escaped}
        </button>
      `;
    }).join('');

    mainRootEl.innerHTML = `
      <section class="list-section" aria-label="중고 상품 목록">
        <div class="container">
          <nav class="category-nav" aria-label="카테고리 필터">
            <div class="category-list" data-role="category-list">
              ${categoriesHTML}
            </div>
          </nav>

          <div class="list-toolbar">
            <p class="list-count" data-role="list-count" aria-live="polite"></p>
            <button
              type="button"
              class="available-toggle"
              data-role="available-toggle"
              aria-pressed="false"
            >
              <span class="available-toggle-track" aria-hidden="true">
                <span class="available-toggle-thumb"></span>
              </span>
              <span>거래 가능만 보기</span>
            </button>
          </div>

          <div data-role="grid-container"></div>
        </div>
      </section>
    `;

    const sectionEl = mainRootEl.querySelector('.list-section');
    categoryListEl = mainRootEl.querySelector('[data-role="category-list"]');
    countEl = mainRootEl.querySelector('[data-role="list-count"]');
    availableToggleEl = mainRootEl.querySelector('[data-role="available-toggle"]');
    gridContainerEl = mainRootEl.querySelector('[data-role="grid-container"]');

    sectionEl.addEventListener('click', (event) => {
      const categoryBtn = event.target.closest('[data-category]');
      if (categoryBtn) {
        getApp().state.filters.category = categoryBtn.dataset.category;
        render();
        return;
      }

      const toggleBtn = event.target.closest('[data-role="available-toggle"]');
      if (toggleBtn) {
        const { filters } = getApp().state;
        filters.onlyAvailable = !filters.onlyAvailable;
        render();
        return;
      }

      const resetBtn = event.target.closest('[data-role="reset-filters"]');
      if (resetBtn) {
        resetFilters({ scrollToTop: false });
        return;
      }

      const retryBtn = event.target.closest('[data-role="retry-load"]');
      if (retryBtn && typeof callbacks.onRetryLoad === 'function') {
        callbacks.onRetryLoad();
        return;
      }

      const cardEl = event.target.closest('.product-card[data-product-id]');
      if (cardEl && typeof callbacks.onSelectProduct === 'function') {
        callbacks.onSelectProduct(cardEl.dataset.productId);
      }
    });

    sectionEl.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') {
        return;
      }
      const cardEl = event.target.closest('.product-card[data-product-id]');
      if (cardEl && typeof callbacks.onSelectProduct === 'function') {
        event.preventDefault();
        callbacks.onSelectProduct(cardEl.dataset.productId);
      }
    });
  }

  function renderCategoryStates() {
    if (!categoryListEl) {
      return;
    }
    const activeCategory = getApp().state.filters.category;
    const buttons = categoryListEl.querySelectorAll('[data-category]');
    buttons.forEach((btn) => {
      const isActive = btn.dataset.category === activeCategory;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  function buildProductCardHTML(item) {
    const { utils } = getApp();
    const statusMeta = utils.getStatusMeta(item.status);
    const id = utils.escapeHTML(item.id);
    const title = utils.escapeHTML(item.title);
    const location = utils.escapeHTML(item.location);
    const uploadTime = utils.escapeHTML(item.uploadTime);
    const image = utils.escapeHTML(item.image || 'assets/products/default-product.svg');
    const price = utils.escapeHTML(utils.formatPrice(item.price));
    const statusLabel = utils.escapeHTML(statusMeta.label);
    const statusClass = utils.escapeHTML(statusMeta.className);
    const sellerNickname = utils.escapeHTML(
      (item.seller && item.seller.nickname) || '감자이웃'
    );
    const soldClass = item.status === '거래완료' ? ' product-card--sold' : '';
    const ariaLabel = utils.escapeHTML(
      `${item.title}, ${statusMeta.label}, ${utils.formatPrice(item.price)}, ${item.location}, 작성자 ${
        (item.seller && item.seller.nickname) || '감자이웃'
      }`
    );

    return `
      <article
        class="product-card${soldClass}"
        role="button"
        tabindex="0"
        data-product-id="${id}"
        aria-label="${ariaLabel}"
      >
        <div class="product-card-media">
          <img
            class="product-card-image"
            src="${image}"
            alt="${title}"
          />
          <span class="status-badge ${statusClass} product-card-badge">${statusLabel}</span>
        </div>
        <div class="product-card-body">
          <h2 class="product-card-title">${title}</h2>
          <div class="product-card-meta">
            <span class="product-card-location">${location}</span>
            <span class="product-card-dot" aria-hidden="true">·</span>
            <span class="product-card-time">${uploadTime}</span>
          </div>
          <div class="product-card-footer">
            <p class="product-card-price">${price}</p>
            <span class="product-card-author" title="작성자 ${sellerNickname}">
              <svg
                class="product-card-author-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="8" r="4"></circle>
                <path d="M5 20a7 7 0 0 1 14 0"></path>
              </svg>
              <span class="product-card-author-name">${sellerNickname}</span>
            </span>
          </div>
        </div>
      </article>
    `;
  }

  function buildEmptyStateHTML() {
    return `
      <div class="list-empty" role="status">
        <div class="list-empty-icon" aria-hidden="true">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <circle cx="11" cy="11" r="7"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </div>
        <p class="list-empty-title">조건에 맞는 상품이 없어요</p>
        <p class="list-empty-desc">
          검색어나 카테고리를 변경하거나 필터를 초기화해 다른 중고 상품을 살펴보세요.
        </p>
        <button
          type="button"
          class="btn btn-soft btn-sm"
          data-role="reset-filters"
        >
          필터 초기화
        </button>
      </div>
    `;
  }

  function buildLoadingSkeletonHTML() {
    const cards = Array.from({ length: 6 })
      .map(
        () => `
        <div class="product-card product-card--skeleton" aria-hidden="true">
          <div class="product-card-media skeleton-box"></div>
          <div class="product-card-body">
            <div class="skeleton-line skeleton-line--title"></div>
            <div class="skeleton-line skeleton-line--meta"></div>
            <div class="skeleton-line skeleton-line--price"></div>
          </div>
        </div>
      `
      )
      .join('');
    return `<div class="product-grid" role="status" aria-label="상품 목록을 불러오는 중입니다">${cards}</div>`;
  }

  function buildErrorStateHTML(message) {
    const safeMsg = getApp().utils.escapeHTML(
      message || '잠시 후 다시 시도해 주세요.'
    );
    return `
      <div class="list-empty" role="alert">
        <div class="list-empty-icon" aria-hidden="true">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <circle cx="12" cy="12" r="9"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
        </div>
        <p class="list-empty-title">상품을 불러오지 못했어요</p>
        <p class="list-empty-desc">${safeMsg}</p>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          data-role="retry-load"
        >
          다시 불러오기
        </button>
      </div>
    `;
  }

  function renderListContent() {
    if (!countEl || !availableToggleEl || !gridContainerEl) {
      return;
    }

    const { state, utils } = getApp();
    availableToggleEl.setAttribute('aria-pressed', String(Boolean(state.filters.onlyAvailable)));

    if (state.isLoading) {
      countEl.textContent = '상품을 불러오는 중...';
      gridContainerEl.innerHTML = buildLoadingSkeletonHTML();
      return;
    }

    if (state.loadError) {
      countEl.textContent = '상품 0개';
      gridContainerEl.innerHTML = buildErrorStateHTML(state.loadError);
      return;
    }

    const filteredProducts = utils.getFilteredProducts();
    countEl.innerHTML = `상품 <strong>${filteredProducts.length}</strong>개`;

    if (filteredProducts.length === 0) {
      gridContainerEl.innerHTML = buildEmptyStateHTML();
      return;
    }

    const cardsHTML = filteredProducts.map(buildProductCardHTML).join('');
    gridContainerEl.innerHTML = `<div class="product-grid">${cardsHTML}</div>`;
  }

  function render() {
    syncSearchUI();
    renderAuthHeader();
    renderCategoryStates();
    renderListContent();
  }

  function init(options) {
    const opts = options || {};
    headerRootEl = opts.headerRoot || null;
    mainRootEl = opts.mainRoot || null;
    callbacks = {
      onSelectProduct: opts.onSelectProduct || null,
      onOpenWrite: opts.onOpenWrite || null,
      onClickLogin: opts.onClickLogin || null,
      onClickLogout: opts.onClickLogout || null,
      onRetryLoad: opts.onRetryLoad || null,
    };

    searchInputEl = null;
    searchClearBtnEl = null;
    loginBtnEl = null;
    userChipEl = null;
    userNicknameEl = null;
    logoutBtnEl = null;
    categoryListEl = null;
    countEl = null;
    availableToggleEl = null;
    gridContainerEl = null;

    renderHeaderShell();
    renderMainShell();
    render();
  }

  window.GamjA.listScreen = {
    init,
    render,
    renderAuthHeader,
  };
})();
