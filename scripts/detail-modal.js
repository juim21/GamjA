/* ==========================================================================
   GamjA Screen 2: Product Detail Modal Controller
   Exposes window.GamjA.detailModal = { init, open, close }
   Shows owner controls (status switch, edit, delete) for the author's own posts
   ========================================================================== */

(function () {
  window.GamjA = window.GamjA || {};

  const CLOSE_ANIMATION_MS = 220;
  const FALLBACK_PRODUCT_IMAGE = 'assets/products/default-product.svg';

  let rootEl = null;
  let backdropEl = null;
  let isOpen = false;
  let isInitialized = false;
  let isMutating = false;
  let isConfirmingDelete = false;
  let currentProductId = null;
  let closeTimer = null;
  let lastFocusedEl = null;

  let callbacks = {
    onEditProduct: null,
    onStatusUpdated: null,
    onProductDeleted: null,
  };

  function getUtils() {
    return window.GamjA && window.GamjA.utils ? window.GamjA.utils : null;
  }

  function getStatuses() {
    return (
      (window.GamjA &&
        window.GamjA.constants &&
        window.GamjA.constants.STATUSES) || ['판매중', '예약중', '거래완료']
    );
  }

  function getDefaultSeller() {
    return (
      (window.GamjA &&
        window.GamjA.constants &&
        window.GamjA.constants.DEFAULT_SELLER) || {
        nickname: '포근한감자',
        avatar: 'assets/avatars/seller-me.svg',
        region: '',
      }
    );
  }

  function buildOwnerFooterMarkup(product, escapeHTML) {
    const statuses = getStatuses();
    const statusButtonsHTML = statuses
      .map((status) => {
        const safeStatus = escapeHTML(status);
        const isCurrent = product.status === status;
        return `
          <button
            type="button"
            class="detail-modal__status-btn${isCurrent ? ' is-active' : ''}"
            data-owner-status="${safeStatus}"
            aria-pressed="${String(isCurrent)}"
            ${isMutating ? 'disabled' : ''}
          >
            ${safeStatus}
          </button>
        `;
      })
      .join('');

    const actionRowHTML = isConfirmingDelete
      ? `
        <div class="detail-modal__delete-confirm" role="alert">
          <span class="detail-modal__delete-confirm-text">이 게시글을 정말 삭제할까요?</span>
          <div class="detail-modal__delete-confirm-btns">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              data-modal-action="cancel-delete"
              ${isMutating ? 'disabled' : ''}
            >
              취소
            </button>
            <button
              type="button"
              class="btn btn-danger btn-sm"
              data-modal-action="confirm-delete"
              ${isMutating ? 'disabled' : ''}
            >
              ${isMutating ? '삭제 중...' : '삭제 확인'}
            </button>
          </div>
        </div>
      `
      : `
        <div class="detail-modal__owner-actions">
          <button
            type="button"
            class="btn btn-primary detail-modal__btn-edit"
            data-modal-action="edit"
            ${isMutating ? 'disabled' : ''}
          >
            <svg
              class="detail-modal__action-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M12 20h9"></path>
              <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"></path>
            </svg>
            <span>수정</span>
          </button>
          <button
            type="button"
            class="btn btn-danger-outline detail-modal__btn-delete"
            data-modal-action="delete"
            ${isMutating ? 'disabled' : ''}
          >
            <svg
              class="detail-modal__action-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
              <path d="M10 11v6"></path>
              <path d="M14 11v6"></path>
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
            </svg>
            <span>삭제</span>
          </button>
        </div>
      `;

    return `
      <div class="detail-modal__footer detail-modal__footer--owner">
        <div class="detail-modal__owner-status" role="group" aria-label="판매 상태 변경">
          <span class="detail-modal__owner-status-label">판매 상태</span>
          <div class="detail-modal__status-group">
            ${statusButtonsHTML}
          </div>
        </div>
        ${actionRowHTML}
      </div>
    `;
  }

  function buildVisitorFooterMarkup() {
    return `
      <div class="detail-modal__footer">
        <button
          type="button"
          class="btn btn-secondary detail-modal__btn-wish"
          data-modal-action="wish"
        >
          <svg
            class="detail-modal__action-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />
          </svg>
          <span>관심 추가</span>
        </button>

        <button
          type="button"
          class="btn btn-primary detail-modal__btn-chat"
          data-modal-action="chat"
        >
          <svg
            class="detail-modal__action-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
          </svg>
          <span>채팅 시작하기</span>
        </button>
      </div>
    `;
  }

  function buildModalMarkup(product) {
    const utils = getUtils();
    const escapeHTML = utils ? utils.escapeHTML : (v) => String(v ?? '');
    const formatPrice = utils
      ? utils.formatPrice
      : (v) => `${Number(v || 0).toLocaleString('ko-KR')}원`;
    const statusMeta = utils
      ? utils.getStatusMeta(product.status)
      : { label: product.status || '판매중', className: 'status-badge--sale' };

    const isOwner = Boolean(utils && utils.isOwnProduct && utils.isOwnProduct(product));

    const defaultSeller = getDefaultSeller();
    const seller = product.seller || defaultSeller;

    const imageSrc = escapeHTML(product.image || FALLBACK_PRODUCT_IMAGE);
    const titleText = escapeHTML(product.title);
    const statusLabel = escapeHTML(statusMeta.label);
    const statusClass = escapeHTML(statusMeta.className);
    const categoryText = escapeHTML(product.category);
    const locationText = escapeHTML(product.location);
    const uploadTimeText = escapeHTML(product.uploadTime);
    const priceText = escapeHTML(formatPrice(product.price));
    const descriptionText = escapeHTML(product.description);

    const sellerAvatar = escapeHTML(seller.avatar || defaultSeller.avatar);
    const sellerNickname = escapeHTML(seller.nickname || defaultSeller.nickname);
    const sellerRegion = escapeHTML(
      seller.region || product.location || defaultSeller.region
    );

    const footerMarkup = isOwner
      ? buildOwnerFooterMarkup(product, escapeHTML)
      : buildVisitorFooterMarkup();

    return `
      <div
        class="detail-modal${isOwner ? ' detail-modal--owner' : ''}"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
      >
        <div class="detail-modal__media">
          <img
            class="detail-modal__image"
            src="${imageSrc}"
            alt="${titleText} 상품 이미지"
          />
          <button
            type="button"
            class="detail-modal__close"
            data-modal-close
            aria-label="상세 팝업 닫기"
          >
            <svg
              class="detail-modal__close-icon"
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

        <div class="detail-modal__body">
          <div class="detail-modal__info">
            <div class="detail-modal__badges">
              <span class="status-badge ${statusClass}">${statusLabel}</span>
              <span class="detail-modal__category">${categoryText}</span>
            </div>

            <h2 id="detail-modal-title" class="detail-modal__title">${titleText}</h2>

            <div class="detail-modal__meta">
              <span class="detail-modal__location">
                <svg
                  class="detail-modal__meta-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z" />
                  <circle cx="12" cy="10" r="2.2" />
                </svg>
                <span>${locationText}</span>
              </span>
              <span class="detail-modal__meta-dot" aria-hidden="true">&middot;</span>
              <span class="detail-modal__time">${uploadTimeText}</span>
            </div>

            <p class="detail-modal__price">${priceText}</p>

            <p class="detail-modal__description">${descriptionText}</p>
          </div>

          <section class="detail-modal__seller" aria-label="판매자 정보">
            <img
              class="detail-modal__seller-avatar"
              src="${sellerAvatar}"
              alt="${sellerNickname} 프로필 이미지"
            />
            <div class="detail-modal__seller-meta">
              <span class="detail-modal__seller-label">${isOwner ? '내가 등록한 상품' : '판매자'}</span>
              <span class="detail-modal__seller-name">${sellerNickname}</span>
              <span class="detail-modal__seller-region">${sellerRegion}</span>
            </div>
          </section>
        </div>

        ${footerMarkup}
      </div>
    `;
  }

  function bindImageFallbacks() {
    if (!backdropEl) return;

    const productImg = backdropEl.querySelector('.detail-modal__image');
    if (productImg) {
      productImg.addEventListener('error', () => {
        if (productImg.dataset.fallbackApplied) return;
        productImg.dataset.fallbackApplied = 'true';
        productImg.src = FALLBACK_PRODUCT_IMAGE;
      });
    }

    const avatarImg = backdropEl.querySelector('.detail-modal__seller-avatar');
    if (avatarImg) {
      const defaultAvatar = getDefaultSeller().avatar;
      avatarImg.addEventListener('error', () => {
        if (avatarImg.dataset.fallbackApplied) return;
        avatarImg.dataset.fallbackApplied = 'true';
        avatarImg.src = defaultAvatar;
      });
    }
  }

  function rerenderCurrentProduct(preserveScroll) {
    if (!isOpen || !currentProductId || !backdropEl) return;
    const utils = getUtils();
    const product = utils && utils.getProductById ? utils.getProductById(currentProductId) : null;
    if (!product) {
      close();
      return;
    }

    const prevBody = backdropEl.querySelector('.detail-modal__body');
    const scrollTop = preserveScroll && prevBody ? prevBody.scrollTop : 0;

    backdropEl.innerHTML = buildModalMarkup(product);
    bindImageFallbacks();

    const nextBody = backdropEl.querySelector('.detail-modal__body');
    if (nextBody) {
      nextBody.scrollTop = scrollTop;
    }
  }

  async function handleStatusChange(nextStatus) {
    if (isMutating || !currentProductId) return;
    const utils = getUtils();
    const product = utils && utils.getProductById ? utils.getProductById(currentProductId) : null;
    if (!product || product.status === nextStatus) return;

    const api = window.GamjA && window.GamjA.api;
    if (!api || typeof api.updateProductStatus !== 'function') return;

    isMutating = true;
    isConfirmingDelete = false;
    rerenderCurrentProduct(true);

    try {
      const updated = await api.updateProductStatus(product.id, nextStatus);
      if (utils && typeof utils.replaceProduct === 'function') {
        utils.replaceProduct(updated);
      }
      isMutating = false;
      rerenderCurrentProduct(true);
      if (typeof callbacks.onStatusUpdated === 'function') {
        callbacks.onStatusUpdated(updated);
      }
      if (utils && typeof utils.showToast === 'function') {
        utils.showToast(`판매 상태를 "${updated.status}"(으)로 변경했어요.`);
      }
    } catch (error) {
      isMutating = false;
      rerenderCurrentProduct(true);
      if (utils && typeof utils.showToast === 'function') {
        utils.showToast((error && error.message) || '상태 변경 중 오류가 발생했어요.');
      }
    }
  }

  async function handleConfirmDelete() {
    if (isMutating || !currentProductId) return;
    const utils = getUtils();
    const api = window.GamjA && window.GamjA.api;
    if (!api || typeof api.deleteProduct !== 'function') return;

    const targetId = currentProductId;
    isMutating = true;
    rerenderCurrentProduct(true);

    try {
      await api.deleteProduct(targetId);
      if (utils && typeof utils.removeProduct === 'function') {
        utils.removeProduct(targetId);
      }
      isMutating = false;
      isConfirmingDelete = false;
      close();
      if (typeof callbacks.onProductDeleted === 'function') {
        callbacks.onProductDeleted(targetId);
      }
      if (utils && typeof utils.showToast === 'function') {
        utils.showToast('게시글이 삭제되었어요.');
      }
    } catch (error) {
      isMutating = false;
      isConfirmingDelete = false;
      rerenderCurrentProduct(true);
      if (utils && typeof utils.showToast === 'function') {
        utils.showToast((error && error.message) || '삭제 중 오류가 발생했어요.');
      }
    }
  }

  function handleBackdropClick(event) {
    if (event.target === backdropEl) {
      if (!isMutating) close();
      return;
    }

    const closeBtn = event.target.closest('[data-modal-close]');
    if (closeBtn) {
      if (!isMutating) close();
      return;
    }

    const statusBtn = event.target.closest('[data-owner-status]');
    if (statusBtn) {
      handleStatusChange(statusBtn.dataset.ownerStatus);
      return;
    }

    const actionBtn = event.target.closest('[data-modal-action]');
    if (!actionBtn) return;

    const utils = getUtils();
    const action = actionBtn.dataset.modalAction;

    if (action === 'wish') {
      if (utils && typeof utils.showToast === 'function') {
        utils.showToast('관심 추가 기능은 준비 중이에요.');
      }
    } else if (action === 'chat') {
      if (utils && typeof utils.showToast === 'function') {
        utils.showToast('채팅 기능은 준비 중이에요.');
      }
    } else if (action === 'edit') {
      if (isMutating || !currentProductId) return;
      const product = utils && utils.getProductById ? utils.getProductById(currentProductId) : null;
      if (!product) return;
      close();
      if (typeof callbacks.onEditProduct === 'function') {
        callbacks.onEditProduct(product);
      }
    } else if (action === 'delete') {
      if (isMutating) return;
      isConfirmingDelete = true;
      rerenderCurrentProduct(true);
    } else if (action === 'cancel-delete') {
      if (isMutating) return;
      isConfirmingDelete = false;
      rerenderCurrentProduct(true);
    } else if (action === 'confirm-delete') {
      handleConfirmDelete();
    }
  }

  function handleKeyDown(event) {
    if (!isOpen || isMutating) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      if (isConfirmingDelete) {
        isConfirmingDelete = false;
        rerenderCurrentProduct(true);
        return;
      }
      close();
    }
  }

  function ensureBackdrop() {
    if (!rootEl) {
      rootEl = document.createElement('div');
      rootEl.id = 'detail-modal-root';
      document.body.appendChild(rootEl);
    }

    if (!backdropEl || !rootEl.contains(backdropEl)) {
      backdropEl = document.createElement('div');
      backdropEl.className = 'detail-modal-backdrop';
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
    callbacks = {
      onEditProduct: typeof config.onEditProduct === 'function' ? config.onEditProduct : null,
      onStatusUpdated:
        typeof config.onStatusUpdated === 'function' ? config.onStatusUpdated : null,
      onProductDeleted:
        typeof config.onProductDeleted === 'function' ? config.onProductDeleted : null,
    };

    ensureBackdrop();

    if (!isInitialized) {
      document.addEventListener('keydown', handleKeyDown);
      isInitialized = true;
    }
  }

  function open(productId) {
    const utils = getUtils();
    if (!utils || typeof utils.getProductById !== 'function') {
      return;
    }

    const product = utils.getProductById(productId);
    if (!product) {
      return;
    }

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

    currentProductId = product.id;
    isMutating = false;
    isConfirmingDelete = false;

    backdropEl.innerHTML = buildModalMarkup(product);
    bindImageFallbacks();

    const bodyEl = backdropEl.querySelector('.detail-modal__body');
    if (bodyEl) {
      bodyEl.scrollTop = 0;
    }

    backdropEl.hidden = false;
    backdropEl.setAttribute('aria-hidden', 'false');

    document.body.classList.add('modal-open');
    if (window.GamjA.state) {
      window.GamjA.state.selectedProductId = product.id;
    }

    isOpen = true;

    requestAnimationFrame(() => {
      if (backdropEl && isOpen) {
        backdropEl.classList.add('is-open');
        const closeBtn = backdropEl.querySelector('[data-modal-close]');
        if (closeBtn) {
          closeBtn.focus({ preventScroll: true });
        }
      }
    });
  }

  function close() {
    if (!backdropEl) return;

    isOpen = false;
    isConfirmingDelete = false;
    isMutating = false;
    currentProductId = null;

    backdropEl.classList.remove('is-open');
    backdropEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');

    if (window.GamjA.state) {
      window.GamjA.state.selectedProductId = null;
    }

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
  }

  window.GamjA.detailModal = {
    init,
    open,
    close,
  };
})();
