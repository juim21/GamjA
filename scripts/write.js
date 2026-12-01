/* ==========================================================================
   GamjA Screen 3: Product Write / Registration Module
   Registers window.GamjA.writeScreen = { init, open, reset }
   No bundler, no localStorage (in-memory via GamjA.utils.addProduct)
   ========================================================================== */

(function () {
  window.GamjA = window.GamjA || {};

  const DEFAULT_PRODUCT_IMAGE = 'assets/products/default-product.svg';

  const SAMPLE_IMAGES = [
    { src: 'assets/products/item-1.svg', label: '에어팟' },
    { src: 'assets/products/item-2.svg', label: '협탁' },
    { src: 'assets/products/item-3.svg', label: '자켓' },
    { src: 'assets/products/item-4.svg', label: '토스터' },
    { src: 'assets/products/item-5.svg', label: '도서' },
    { src: 'assets/products/item-6.svg', label: '랜턴' },
  ];

  const MAX_TITLE_LENGTH = 80;
  const MAX_DESC_LENGTH = 500;

  let rootEl = null;
  let onCancelCallback = null;
  let onSubmitSuccessCallback = null;
  let isInitialized = false;

  /* Local form state for selected image, edit mode & async submission */
  let selectedImageData = '';
  let selectedImageLabel = '';
  let selectedSampleSrc = '';
  let selectedImageFile = null;
  let editingProductId = null;
  let preservedImageUrl = '';
  let isSubmitting = false;

  /* Cached DOM elements */
  const els = {};

  function getEscapeHTML() {
    return (
      (window.GamjA && window.GamjA.utils && window.GamjA.utils.escapeHTML) ||
      function fallbackEscape(value) {
        return String(value ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }
    );
  }

  function getCategories() {
    if (
      window.GamjA &&
      window.GamjA.constants &&
      Array.isArray(window.GamjA.constants.PRODUCT_CATEGORIES)
    ) {
      return window.GamjA.constants.PRODUCT_CATEGORIES;
    }
    return ['디지털기기', '가구/인테리어', '의류', '생활가전', '도서/티켓', '반려동물 용품', '기타'];
  }

  function getStatuses() {
    if (
      window.GamjA &&
      window.GamjA.constants &&
      Array.isArray(window.GamjA.constants.STATUSES)
    ) {
      return window.GamjA.constants.STATUSES;
    }
    return ['판매중', '예약중', '거래완료'];
  }

  function getDefaultRegion() {
    return (
      (window.GamjA &&
        window.GamjA.constants &&
        window.GamjA.constants.DEFAULT_SELLER &&
        window.GamjA.constants.DEFAULT_SELLER.region) ||
      '서울 마포구 연남동'
    );
  }

  function buildTemplate() {
    const escapeHTML = getEscapeHTML();
    const categories = getCategories();
    const statuses = getStatuses();
    const defaultRegion = getDefaultRegion();

    const categoryOptionsHTML = categories
      .map(
        (cat) =>
          `<option value="${escapeHTML(cat)}">${escapeHTML(cat)}</option>`
      )
      .join('');

    const statusOptionsHTML = statuses
      .map((status, idx) => {
        const safeStatus = escapeHTML(status);
        const checkedAttr = idx === 0 ? 'checked' : '';
        return `
          <label class="write-status-option" data-status="${safeStatus}">
            <input
              type="radio"
              name="status"
              value="${safeStatus}"
              class="sr-only"
              ${checkedAttr}
            />
            <span class="write-status-chip">${safeStatus}</span>
          </label>
        `;
      })
      .join('');

    const sampleButtonsHTML = SAMPLE_IMAGES.map((sample) => {
      const safeSrc = escapeHTML(sample.src);
      const safeLabel = escapeHTML(sample.label);
      return `
        <button
          type="button"
          class="write-sample-btn"
          data-sample-src="${safeSrc}"
          data-sample-label="${safeLabel}"
          aria-pressed="false"
        >
          <img src="${safeSrc}" alt="${safeLabel} 샘플 이미지" class="write-sample-thumb" />
          <span class="write-sample-name">${safeLabel}</span>
        </button>
      `;
    }).join('');

    return `
      <section class="write-section" aria-labelledby="write-screen-heading">
        <div class="container">
          <div class="write-wrapper">
            <div class="write-topbar">
              <button type="button" class="btn btn-ghost btn-sm write-back-btn" id="write-back-btn">
                <svg class="write-back-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="19" y1="12" x2="5" y2="12"></line>
                  <polyline points="12 19 5 12 12 5"></polyline>
                </svg>
                <span>목록으로</span>
              </button>
              <h1 class="write-heading" id="write-screen-heading">내 물건 팔기</h1>
              <div class="write-topbar-spacer" aria-hidden="true"></div>
            </div>

            <div class="write-card">
              <div class="write-card-intro">
                <span class="write-card-intro-badge" aria-hidden="true">🥔</span>
                <span id="write-intro-text">우리 동네 이웃과 나눌 따뜻한 물건을 등록해보세요.</span>
              </div>

              <form class="write-form" id="write-product-form" novalidate>
                <!-- 1. 상품 이미지 -->
                <div class="write-field" data-field="image">
                  <div class="write-field-header">
                    <label class="write-label" for="write-image-input">
                      상품 이미지
                      <span class="write-optional-tag">(선택)</span>
                    </label>
                  </div>

                  <input
                    type="file"
                    id="write-image-input"
                    name="image"
                    accept="image/*"
                    class="sr-only"
                  />

                  <div class="write-upload-box" id="write-upload-box">
                    <div class="write-upload-placeholder" id="write-upload-placeholder">
                      <div class="write-upload-icon-wrap" aria-hidden="true">
                        <svg class="write-upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <rect x="3" y="5" width="18" height="14" rx="3"></rect>
                          <circle cx="9" cy="10.5" r="1.5"></circle>
                          <path d="M21 15l-4.5-4.5L8 19"></path>
                        </svg>
                      </div>
                      <p class="write-upload-title">상품 사진을 선택하거나 여기에 끌어다 놓으세요</p>
                      <p class="write-upload-sub">이미지를 선택하지 않으면 기본 감자 이미지로 등록돼요</p>
                      <button type="button" class="btn btn-soft btn-sm write-upload-trigger" id="write-upload-trigger">
                        사진 선택하기
                      </button>
                    </div>

                    <div class="write-preview-panel hidden" id="write-preview-panel">
                      <div class="write-preview-frame">
                        <img src="" alt="선택한 상품 이미지 미리보기" class="write-preview-img" id="write-preview-img" />
                      </div>
                      <div class="write-preview-meta">
                        <p class="write-preview-caption" id="write-preview-caption"></p>
                        <p class="write-preview-note">상품 목록과 상세 화면에 이 이미지가 표시돼요.</p>
                        <div class="write-preview-actions">
                          <button type="button" class="btn btn-secondary btn-sm" id="write-change-img-btn">
                            사진 변경
                          </button>
                          <button type="button" class="btn btn-ghost btn-sm write-remove-img-btn" id="write-remove-img-btn">
                            이미지 제거
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="write-sample-picker" aria-label="기본 제공 샘플 이미지 선택">
                    <span class="write-sample-label">빠른 테스트용 샘플 이미지</span>
                    <div class="write-sample-grid" id="write-sample-grid">
                      ${sampleButtonsHTML}
                    </div>
                  </div>

                  <p class="write-error-msg" id="write-error-image" role="alert"></p>
                </div>

                <!-- 2. 상품명 -->
                <div class="write-field" data-field="title">
                  <div class="write-field-header">
                    <label class="write-label" for="write-title-input">
                      상품명
                      <span class="write-required-mark" aria-hidden="true">*</span>
                    </label>
                    <span class="write-char-count" id="write-title-count">0 / ${MAX_TITLE_LENGTH}</span>
                  </div>
                  <input
                    type="text"
                    id="write-title-input"
                    name="title"
                    class="input-field"
                    maxlength="${MAX_TITLE_LENGTH}"
                    placeholder="예: 애플 에어팟 프로 2세대 풀박스"
                    autocomplete="off"
                    required
                    aria-describedby="write-error-title"
                  />
                  <p class="write-error-msg" id="write-error-title" role="alert"></p>
                </div>

                <!-- 3. 카테고리 & 4. 가격 -->
                <div class="write-row-2col">
                  <div class="write-field" data-field="category">
                    <div class="write-field-header">
                      <label class="write-label" for="write-category-select">
                        카테고리
                        <span class="write-required-mark" aria-hidden="true">*</span>
                      </label>
                    </div>
                    <select
                      id="write-category-select"
                      name="category"
                      class="select-field write-select is-placeholder"
                      required
                      aria-describedby="write-error-category"
                    >
                      <option value="">카테고리를 선택해주세요</option>
                      ${categoryOptionsHTML}
                    </select>
                    <p class="write-error-msg" id="write-error-category" role="alert"></p>
                  </div>

                  <div class="write-field" data-field="price">
                    <div class="write-field-header">
                      <label class="write-label" for="write-price-input">
                        가격
                        <span class="write-required-mark" aria-hidden="true">*</span>
                      </label>
                    </div>
                    <div class="write-price-wrap">
                      <input
                        type="number"
                        id="write-price-input"
                        name="price"
                        class="input-field write-price-input"
                        min="0"
                        step="100"
                        inputmode="numeric"
                        placeholder="0"
                        required
                        aria-describedby="write-price-hint write-error-price"
                      />
                      <span class="write-price-unit" aria-hidden="true">원</span>
                    </div>
                    <p class="write-hint" id="write-price-hint">0원은 무료나눔으로 표시돼요</p>
                    <p class="write-error-msg" id="write-error-price" role="alert"></p>
                  </div>
                </div>

                <!-- 5. 자세한 설명 -->
                <div class="write-field" data-field="description">
                  <div class="write-field-header">
                    <label class="write-label" for="write-description-input">
                      자세한 설명
                      <span class="write-required-mark" aria-hidden="true">*</span>
                    </label>
                    <span class="write-char-count" id="write-desc-count">0 / ${MAX_DESC_LENGTH}</span>
                  </div>
                  <textarea
                    id="write-description-input"
                    name="description"
                    class="textarea-field"
                    rows="5"
                    maxlength="${MAX_DESC_LENGTH}"
                    placeholder="구매 시기, 사용감, 하자 여부, 희망 직거래 장소 등을 자세히 적어주세요."
                    required
                    aria-describedby="write-error-description"
                  ></textarea>
                  <p class="write-error-msg" id="write-error-description" role="alert"></p>
                </div>

                <!-- 6. 거래 동네 -->
                <div class="write-field" data-field="location">
                  <div class="write-field-header">
                    <label class="write-label" for="write-location-input">
                      거래 동네
                      <span class="write-required-mark" aria-hidden="true">*</span>
                    </label>
                    <button
                      type="button"
                      class="write-quick-fill-btn"
                      id="write-quick-location-btn"
                      data-region="${escapeHTML(defaultRegion)}"
                    >
                      내 동네 입력
                    </button>
                  </div>
                  <input
                    type="text"
                    id="write-location-input"
                    name="location"
                    class="input-field"
                    maxlength="60"
                    placeholder="예: 서울 마포구 연남동"
                    autocomplete="off"
                    required
                    aria-describedby="write-error-location"
                  />
                  <p class="write-error-msg" id="write-error-location" role="alert"></p>
                </div>

                <!-- 7. 판매 상태 -->
                <div class="write-field" data-field="status">
                  <div class="write-field-header">
                    <span class="write-label" id="write-status-label">
                      판매 상태
                      <span class="write-required-mark" aria-hidden="true">*</span>
                    </span>
                  </div>
                  <div
                    class="write-status-group"
                    id="write-status-group"
                    role="radiogroup"
                    aria-labelledby="write-status-label"
                  >
                    ${statusOptionsHTML}
                  </div>
                  <p class="write-error-msg" id="write-error-status" role="alert"></p>
                </div>

                <!-- 맨 아래 제출 버튼 -->
                <div class="write-actions">
                  <button type="submit" class="btn btn-primary btn-lg write-submit-btn" id="write-submit-btn">
                    작성 완료
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function cacheElements() {
    if (!rootEl) return;

    els.backBtn = rootEl.querySelector('#write-back-btn');
    els.heading = rootEl.querySelector('#write-screen-heading');
    els.introText = rootEl.querySelector('#write-intro-text');
    els.form = rootEl.querySelector('#write-product-form');

    els.imageInput = rootEl.querySelector('#write-image-input');
    els.uploadBox = rootEl.querySelector('#write-upload-box');
    els.uploadPlaceholder = rootEl.querySelector('#write-upload-placeholder');
    els.uploadTrigger = rootEl.querySelector('#write-upload-trigger');
    els.previewPanel = rootEl.querySelector('#write-preview-panel');
    els.previewImg = rootEl.querySelector('#write-preview-img');
    els.previewCaption = rootEl.querySelector('#write-preview-caption');
    els.changeImgBtn = rootEl.querySelector('#write-change-img-btn');
    els.removeImgBtn = rootEl.querySelector('#write-remove-img-btn');
    els.sampleGrid = rootEl.querySelector('#write-sample-grid');

    els.titleInput = rootEl.querySelector('#write-title-input');
    els.titleCount = rootEl.querySelector('#write-title-count');

    els.categorySelect = rootEl.querySelector('#write-category-select');

    els.priceInput = rootEl.querySelector('#write-price-input');
    els.priceHint = rootEl.querySelector('#write-price-hint');

    els.descInput = rootEl.querySelector('#write-description-input');
    els.descCount = rootEl.querySelector('#write-desc-count');

    els.locationInput = rootEl.querySelector('#write-location-input');
    els.quickLocationBtn = rootEl.querySelector('#write-quick-location-btn');

    els.statusGroup = rootEl.querySelector('#write-status-group');
    els.submitBtn = rootEl.querySelector('#write-submit-btn');
  }

  function setFieldError(fieldName, message) {
    if (!rootEl) return;
    const fieldWrap = rootEl.querySelector(`.write-field[data-field="${fieldName}"]`);
    const errorEl = rootEl.querySelector(`#write-error-${fieldName}`);
    if (!fieldWrap || !errorEl) return;

    const control = fieldWrap.querySelector('input:not([type="radio"]):not([type="file"]), select, textarea');

    if (message) {
      fieldWrap.classList.add('is-invalid');
      errorEl.textContent = message;
      if (control) {
        control.setAttribute('aria-invalid', 'true');
      }
    } else {
      fieldWrap.classList.remove('is-invalid');
      errorEl.textContent = '';
      if (control) {
        control.removeAttribute('aria-invalid');
      }
    }
  }

  function clearAllErrors() {
    ['image', 'title', 'category', 'price', 'description', 'location', 'status'].forEach((name) => {
      setFieldError(name, '');
    });
  }

  function syncSampleSelectionUI() {
    if (!els.sampleGrid) return;
    const buttons = els.sampleGrid.querySelectorAll('.write-sample-btn');
    buttons.forEach((btn) => {
      const isSelected = Boolean(selectedSampleSrc) && btn.dataset.sampleSrc === selectedSampleSrc;
      btn.classList.toggle('is-selected', isSelected);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });
  }

  function renderImagePreview() {
    if (!els.uploadBox || !els.uploadPlaceholder || !els.previewPanel) return;

    if (selectedImageData) {
      els.uploadBox.classList.add('has-image');
      els.uploadPlaceholder.classList.add('hidden');
      els.previewPanel.classList.remove('hidden');
      els.previewImg.src = selectedImageData;
      els.previewCaption.textContent = selectedImageLabel || '선택한 상품 이미지';
    } else {
      els.uploadBox.classList.remove('has-image');
      els.uploadPlaceholder.classList.remove('hidden');
      els.previewPanel.classList.add('hidden');
      els.previewImg.removeAttribute('src');
      els.previewCaption.textContent = '';
    }

    syncSampleSelectionUI();
  }

  function clearSelectedImage() {
    selectedImageData = '';
    selectedImageLabel = '';
    selectedSampleSrc = '';
    selectedImageFile = null;
    preservedImageUrl = '';
    if (els.imageInput) {
      els.imageInput.value = '';
    }
    setFieldError('image', '');
    renderImagePreview();
  }

  function handleImageFile(file) {
    if (!file) return;

    if (!file.type || !file.type.startsWith('image/')) {
      setFieldError('image', '이미지 파일(JPG, PNG, WEBP, GIF 등)만 선택할 수 있어요.');
      if (els.imageInput) {
        els.imageInput.value = '';
      }
      return;
    }

    setFieldError('image', '');

    const reader = new FileReader();
    reader.onload = function (event) {
      const result = event.target && event.target.result;
      if (typeof result === 'string' && result) {
        selectedImageData = result;
        selectedImageLabel = file.name || '업로드한 이미지';
        selectedSampleSrc = '';
        selectedImageFile = file;
        renderImagePreview();
      }
    };
    reader.onerror = function () {
      setFieldError('image', '이미지를 불러오는 중 오류가 발생했어요. 다시 시도해주세요.');
    };
    reader.readAsDataURL(file);
  }

  function updateTitleCount() {
    if (!els.titleInput || !els.titleCount) return;
    els.titleCount.textContent = `${els.titleInput.value.length} / ${MAX_TITLE_LENGTH}`;
  }

  function updateDescCount() {
    if (!els.descInput || !els.descCount) return;
    els.descCount.textContent = `${els.descInput.value.length} / ${MAX_DESC_LENGTH}`;
  }

  function updateCategoryPlaceholderStyle() {
    if (!els.categorySelect) return;
    els.categorySelect.classList.toggle('is-placeholder', !els.categorySelect.value);
  }

  function updatePriceHint() {
    if (!els.priceInput || !els.priceHint) return;
    const raw = els.priceInput.value.trim();

    els.priceHint.classList.remove('is-free', 'is-priced');

    if (raw === '') {
      els.priceHint.textContent = '0원은 무료나눔으로 표시돼요';
      return;
    }

    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) {
      els.priceHint.textContent = '0원 이상의 숫자를 입력해주세요';
      return;
    }

    if (num === 0) {
      els.priceHint.textContent = '무료나눔으로 표시돼요';
      els.priceHint.classList.add('is-free');
      return;
    }

    const formatted =
      window.GamjA && window.GamjA.utils && window.GamjA.utils.formatPrice
        ? window.GamjA.utils.formatPrice(num)
        : `${num.toLocaleString('ko-KR')}원`;

    els.priceHint.textContent = `표시 가격: ${formatted} (0원은 무료나눔으로 표시돼요)`;
    els.priceHint.classList.add('is-priced');
  }

  function getSelectedStatus() {
    if (!els.form) return '판매중';
    const checked = els.form.querySelector('input[name="status"]:checked');
    return checked ? checked.value : '판매중';
  }

  function validateForm() {
    let firstInvalidEl = null;

    function recordError(fieldName, message, focusTarget) {
      setFieldError(fieldName, message);
      if (!firstInvalidEl && focusTarget) {
        firstInvalidEl = focusTarget;
      }
    }

    const title = els.titleInput ? els.titleInput.value.trim() : '';
    if (!title) {
      recordError('title', '상품명을 입력해주세요.', els.titleInput);
    } else {
      setFieldError('title', '');
    }

    const category = els.categorySelect ? els.categorySelect.value : '';
    const validCategories = getCategories();
    if (!category || !validCategories.includes(category)) {
      recordError('category', '카테고리를 선택해주세요.', els.categorySelect);
    } else {
      setFieldError('category', '');
    }

    const rawPrice = els.priceInput ? els.priceInput.value.trim() : '';
    const isBadPriceInput = Boolean(
      els.priceInput && els.priceInput.validity && els.priceInput.validity.badInput
    );
    const parsedPrice = rawPrice === '' ? NaN : Number(rawPrice);
    if (isBadPriceInput) {
      recordError('price', '0원 이상의 올바른 가격을 입력해주세요.', els.priceInput);
    } else if (rawPrice === '') {
      recordError('price', '가격을 입력해주세요. 무료나눔은 0을 입력하면 돼요.', els.priceInput);
    } else if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      recordError('price', '0원 이상의 올바른 가격을 입력해주세요.', els.priceInput);
    } else {
      setFieldError('price', '');
    }

    const description = els.descInput ? els.descInput.value.trim() : '';
    if (!description) {
      recordError('description', '상품에 대한 자세한 설명을 입력해주세요.', els.descInput);
    } else if (description.length > MAX_DESC_LENGTH) {
      recordError('description', `자세한 설명은 최대 ${MAX_DESC_LENGTH}자까지 입력할 수 있어요.`, els.descInput);
    } else {
      setFieldError('description', '');
    }

    const location = els.locationInput ? els.locationInput.value.trim() : '';
    if (!location) {
      recordError('location', '거래 동네를 입력해주세요.', els.locationInput);
    } else {
      setFieldError('location', '');
    }

    const status = getSelectedStatus();
    const validStatuses = getStatuses();
    if (!validStatuses.includes(status)) {
      const firstRadio = els.form && els.form.querySelector('input[name="status"]');
      recordError('status', '판매 상태를 선택해주세요.', firstRadio);
    } else {
      setFieldError('status', '');
    }

    if (firstInvalidEl) {
      firstInvalidEl.focus();
      if (typeof firstInvalidEl.scrollIntoView === 'function') {
        firstInvalidEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return null;
    }

    return {
      image: selectedSampleSrc || preservedImageUrl || DEFAULT_PRODUCT_IMAGE,
      imageFile: selectedImageFile,
      title,
      category,
      price: Math.floor(parsedPrice),
      description,
      location,
      status,
    };
  }

  function bindEvents() {
    if (!rootEl || !els.form) return;

    /* Back button */
    if (els.backBtn) {
      els.backBtn.addEventListener('click', function () {
        if (typeof onCancelCallback === 'function') {
          onCancelCallback();
        }
      });
    }

    /* File picker triggers */
    const openFileDialog = function () {
      if (els.imageInput) {
        els.imageInput.click();
      }
    };

    if (els.uploadTrigger) {
      els.uploadTrigger.addEventListener('click', function (event) {
        event.stopPropagation();
        openFileDialog();
      });
    }

    if (els.changeImgBtn) {
      els.changeImgBtn.addEventListener('click', function (event) {
        event.stopPropagation();
        openFileDialog();
      });
    }

    if (els.uploadBox) {
      els.uploadBox.addEventListener('click', function () {
        if (!selectedImageData) {
          openFileDialog();
        }
      });

      /* Drag & drop support */
      els.uploadBox.addEventListener('dragover', function (event) {
        event.preventDefault();
        els.uploadBox.classList.add('is-dragover');
      });

      els.uploadBox.addEventListener('dragleave', function (event) {
        if (!els.uploadBox.contains(event.relatedTarget)) {
          els.uploadBox.classList.remove('is-dragover');
        }
      });

      els.uploadBox.addEventListener('drop', function (event) {
        event.preventDefault();
        els.uploadBox.classList.remove('is-dragover');
        const files = event.dataTransfer && event.dataTransfer.files;
        if (files && files[0]) {
          handleImageFile(files[0]);
        }
      });
    }

    if (els.imageInput) {
      els.imageInput.addEventListener('change', function () {
        const file = els.imageInput.files && els.imageInput.files[0];
        if (file) {
          handleImageFile(file);
        }
      });
    }

    if (els.removeImgBtn) {
      els.removeImgBtn.addEventListener('click', function (event) {
        event.stopPropagation();
        clearSelectedImage();
      });
    }

    /* Quick sample thumbnail selection */
    if (els.sampleGrid) {
      els.sampleGrid.addEventListener('click', function (event) {
        const btn = event.target.closest('.write-sample-btn');
        if (!btn) return;

        const sampleSrc = btn.dataset.sampleSrc || '';
        const sampleLabel = btn.dataset.sampleLabel || '샘플 이미지';

        if (selectedSampleSrc === sampleSrc) {
          clearSelectedImage();
          return;
        }

        if (els.imageInput) {
          els.imageInput.value = '';
        }
        selectedImageData = sampleSrc;
        selectedImageLabel = `샘플 이미지 · ${sampleLabel}`;
        selectedSampleSrc = sampleSrc;
        selectedImageFile = null;
        preservedImageUrl = '';
        setFieldError('image', '');
        renderImagePreview();
      });
    }

    /* Title input */
    if (els.titleInput) {
      els.titleInput.addEventListener('input', function () {
        updateTitleCount();
        if (els.titleInput.value.trim()) {
          setFieldError('title', '');
        }
      });
    }

    /* Category select */
    if (els.categorySelect) {
      els.categorySelect.addEventListener('change', function () {
        updateCategoryPlaceholderStyle();
        if (els.categorySelect.value) {
          setFieldError('category', '');
        }
      });
    }

    /* Price input */
    if (els.priceInput) {
      els.priceInput.addEventListener('input', function () {
        updatePriceHint();
        const raw = els.priceInput.value.trim();
        const num = Number(raw);
        if (raw !== '' && Number.isFinite(num) && num >= 0) {
          setFieldError('price', '');
        }
      });
    }

    /* Description textarea */
    if (els.descInput) {
      els.descInput.addEventListener('input', function () {
        updateDescCount();
        if (els.descInput.value.trim()) {
          setFieldError('description', '');
        }
      });
    }

    /* Location input + quick fill */
    if (els.locationInput) {
      els.locationInput.addEventListener('input', function () {
        if (els.locationInput.value.trim()) {
          setFieldError('location', '');
        }
      });
    }

    if (els.quickLocationBtn) {
      els.quickLocationBtn.addEventListener('click', function () {
        if (!els.locationInput) return;
        const region = els.quickLocationBtn.dataset.region || getDefaultRegion();
        els.locationInput.value = region;
        setFieldError('location', '');
        els.locationInput.focus();
      });
    }

    /* Status radio change */
    if (els.statusGroup) {
      els.statusGroup.addEventListener('change', function () {
        setFieldError('status', '');
      });
    }

    /* Form submission (async Supabase DB & Storage create or update) */
    els.form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (isSubmitting) return;

      const payload = validateForm();
      if (!payload) return;

      const isEditMode = Boolean(editingProductId);
      const targetEditId = editingProductId;

      isSubmitting = true;
      if (els.submitBtn) {
        els.submitBtn.disabled = true;
        els.submitBtn.textContent = payload.imageFile
          ? isEditMode
            ? '사진 업로드 및 수정 중...'
            : '사진 업로드 및 등록 중...'
          : isEditMode
            ? '수정 중...'
            : '등록 중...';
      }

      try {
        let savedProduct = null;
        if (isEditMode) {
          if (window.GamjA && window.GamjA.api && typeof window.GamjA.api.updateProduct === 'function') {
            savedProduct = await window.GamjA.api.updateProduct(targetEditId, payload);
            if (window.GamjA.utils && typeof window.GamjA.utils.replaceProduct === 'function') {
              window.GamjA.utils.replaceProduct(savedProduct);
            }
          }
        } else if (window.GamjA && window.GamjA.api && typeof window.GamjA.api.createProduct === 'function') {
          savedProduct = await window.GamjA.api.createProduct(payload);
          if (window.GamjA.utils && typeof window.GamjA.utils.prependProduct === 'function') {
            window.GamjA.utils.prependProduct(savedProduct);
          }
        } else if (window.GamjA && window.GamjA.utils && typeof window.GamjA.utils.addProduct === 'function') {
          savedProduct = window.GamjA.utils.addProduct({
            ...payload,
            image: selectedImageData || DEFAULT_PRODUCT_IMAGE,
          });
        }

        if (!savedProduct) {
          throw new Error(isEditMode ? '상품을 수정하지 못했어요.' : '상품을 저장하지 못했어요.');
        }

        reset();
        if (typeof onSubmitSuccessCallback === 'function') {
          onSubmitSuccessCallback(savedProduct, { mode: isEditMode ? 'edit' : 'create' });
        }
      } catch (error) {
        const message =
          (error && error.message) ||
          (isEditMode
            ? '상품 수정 중 오류가 발생했어요. 다시 시도해 주세요.'
            : '상품 등록 중 오류가 발생했어요. 다시 시도해 주세요.');
        if (window.GamjA && window.GamjA.utils && typeof window.GamjA.utils.showToast === 'function') {
          window.GamjA.utils.showToast(message);
        }
      } finally {
        isSubmitting = false;
        if (els.submitBtn) {
          els.submitBtn.disabled = false;
          els.submitBtn.textContent = editingProductId ? '수정 완료' : '작성 완료';
        }
      }
    });
  }

  function reset() {
    if (!isInitialized || !els.form) return;

    editingProductId = null;
    preservedImageUrl = '';
    els.form.reset();
    clearSelectedImage();
    clearAllErrors();

    /* Ensure default status is 판매중 */
    const defaultStatusRadio = els.form.querySelector('input[name="status"][value="판매중"]');
    if (defaultStatusRadio) {
      defaultStatusRadio.checked = true;
    }

    if (els.heading) {
      els.heading.textContent = '내 물건 팔기';
    }
    if (els.submitBtn) {
      els.submitBtn.textContent = '작성 완료';
    }

    updateTitleCount();
    updateDescCount();
    updateCategoryPlaceholderStyle();
    updatePriceHint();
  }

  function syncAuthorContext(isEditMode) {
    const app = window.GamjA;
    const nickname =
      app && app.utils && typeof app.utils.getCurrentNickname === 'function'
        ? app.utils.getCurrentNickname()
        : '';
    const region =
      (app && app.state && app.state.auth && app.state.auth.profile && app.state.auth.profile.region) ||
      getDefaultRegion();

    if (els.introText) {
      if (isEditMode) {
        els.introText.textContent = nickname
          ? `${nickname} 님이 등록한 상품 정보를 수정하고 있어요.`
          : '등록한 상품 정보를 수정하고 있어요.';
      } else {
        els.introText.textContent = nickname
          ? `${nickname} 님으로 우리 동네 이웃과 나눌 따뜻한 물건을 등록해보세요.`
          : '우리 동네 이웃과 나눌 따뜻한 물건을 등록해보세요.';
      }
    }
    if (els.quickLocationBtn) {
      els.quickLocationBtn.dataset.region = region;
    }
  }

  function open() {
    if (!isInitialized) return;

    reset();
    syncAuthorContext(false);

    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function openForEdit(product) {
    if (!isInitialized || !product) return;

    reset();
    editingProductId = product.id;

    if (els.heading) {
      els.heading.textContent = '내 물건 수정하기';
    }
    if (els.submitBtn) {
      els.submitBtn.textContent = '수정 완료';
    }

    const existingImage = product.image || '';
    const matchedSample = SAMPLE_IMAGES.find((item) => item.src === existingImage);
    if (matchedSample) {
      selectedImageData = matchedSample.src;
      selectedImageLabel = `샘플 이미지 · ${matchedSample.label}`;
      selectedSampleSrc = matchedSample.src;
      preservedImageUrl = matchedSample.src;
      renderImagePreview();
    } else if (existingImage && existingImage !== DEFAULT_PRODUCT_IMAGE) {
      selectedImageData = existingImage;
      selectedImageLabel = '현재 등록된 상품 이미지';
      selectedSampleSrc = '';
      preservedImageUrl = existingImage;
      renderImagePreview();
    }

    if (els.titleInput) {
      els.titleInput.value = product.title || '';
    }
    if (els.categorySelect) {
      els.categorySelect.value = product.category || '';
    }
    if (els.priceInput) {
      els.priceInput.value = String(Number(product.price) || 0);
    }
    if (els.descInput) {
      els.descInput.value = product.description || '';
    }
    if (els.locationInput) {
      els.locationInput.value = product.location || '';
    }

    const statusRadio = els.form.querySelector(
      `input[name="status"][value="${product.status || '판매중'}"]`
    );
    if (statusRadio) {
      statusRadio.checked = true;
    }

    updateTitleCount();
    updateDescCount();
    updateCategoryPlaceholderStyle();
    updatePriceHint();
    syncAuthorContext(true);

    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function init(options) {
    const config = options || {};
    if (!config.writeRoot) {
      return;
    }

    rootEl = config.writeRoot;
    onCancelCallback = typeof config.onCancel === 'function' ? config.onCancel : null;
    onSubmitSuccessCallback =
      typeof config.onSubmitSuccess === 'function' ? config.onSubmitSuccess : null;

    rootEl.innerHTML = buildTemplate();
    cacheElements();
    bindEvents();

    isInitialized = true;
    reset();
  }

  window.GamjA.writeScreen = {
    init,
    open,
    openForEdit,
    reset,
  };
})();
