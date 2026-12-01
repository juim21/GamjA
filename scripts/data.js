/* ==========================================================================
   GamjA Shared Data, Constants, App State & Helpers
   Backed by Supabase (public.products + public.profiles + product-images)
   ========================================================================== */

(function () {
  window.GamjA = window.GamjA || {};

  const CATEGORIES = [
    '전체',
    '디지털기기',
    '가구/인테리어',
    '의류',
    '생활가전',
    '도서/티켓',
    '반려동물 용품',
    '기타',
  ];

  const PRODUCT_CATEGORIES = CATEGORIES.filter((c) => c !== '전체');

  const STATUSES = ['판매중', '예약중', '거래완료'];

  const STATUS_META = {
    판매중: { label: '판매중', className: 'status-badge--sale' },
    예약중: { label: '예약중', className: 'status-badge--reserved' },
    거래완료: { label: '거래완료', className: 'status-badge--sold' },
  };

  const DEFAULT_SELLER = {
    id: '11111111-1111-4111-8111-111111111107',
    nickname: '포근한감자',
    avatar: 'assets/avatars/seller-me.svg',
    region: '서울 마포구 연남동',
  };

  /* Application state (hydrated from Supabase on boot) */
  const state = {
    products: [],
    isLoading: true,
    loadError: null,
    auth: {
      user: null,
      profile: null,
      isReady: false,
    },
    filters: {
      query: '',
      category: '전체',
      onlyAvailable: false,
    },
    activeView: 'list', // 'list' | 'write'
    selectedProductId: null,
  };

  /* Helpers */
  function formatPrice(price) {
    const num = Number(price);
    if (!Number.isFinite(num) || num <= 0) {
      return '무료나눔';
    }
    return `${num.toLocaleString('ko-KR')}원`;
  }

  function getStatusMeta(status) {
    return STATUS_META[status] || STATUS_META['판매중'];
  }

  function escapeHTML(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getFilteredProducts() {
    const query = state.filters.query.trim().toLowerCase();
    const { category, onlyAvailable } = state.filters;

    return state.products.filter((product) => {
      if (category !== '전체' && product.category !== category) {
        return false;
      }
      if (onlyAvailable && product.status !== '판매중') {
        return false;
      }
      if (query) {
        const haystack = [
          product.title,
          product.category,
          product.location,
          product.description,
          product.seller && product.seller.nickname,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }

  function getProductById(id) {
    return state.products.find((item) => item.id === id) || null;
  }

  function setProducts(products) {
    state.products = Array.isArray(products) ? products : [];
  }

  function setAuth(authPayload) {
    const payload = authPayload || {};
    state.auth.user = payload.user || null;
    state.auth.profile = payload.profile || null;
    state.auth.isReady = true;
  }

  function isLoggedIn() {
    return Boolean(state.auth && state.auth.user);
  }

  function getCurrentNickname() {
    if (state.auth && state.auth.profile && state.auth.profile.nickname) {
      return state.auth.profile.nickname;
    }
    if (
      state.auth &&
      state.auth.user &&
      state.auth.user.user_metadata &&
      state.auth.user.user_metadata.nickname
    ) {
      return state.auth.user.user_metadata.nickname;
    }
    return '';
  }

  function prependProduct(product) {
    if (!product) return null;
    state.products = [
      product,
      ...state.products.filter((item) => item.id !== product.id),
    ];
    return product;
  }

  function replaceProduct(product) {
    if (!product) return null;
    const exists = state.products.some((item) => item.id === product.id);
    if (!exists) {
      return prependProduct(product);
    }
    state.products = state.products.map((item) =>
      item.id === product.id ? product : item
    );
    return product;
  }

  function removeProduct(productId) {
    state.products = state.products.filter((item) => item.id !== productId);
  }

  function isOwnProduct(product) {
    if (!product || !state.auth || !state.auth.user || !state.auth.user.id) {
      return false;
    }
    const ownerId =
      product.sellerId || (product.seller && product.seller.id) || null;
    return Boolean(ownerId && ownerId === state.auth.user.id);
  }

  function addProduct(input) {
    const newProduct = {
      id: `item-${Date.now()}`,
      title: input.title.trim(),
      category: input.category,
      price: Math.max(0, Number(input.price) || 0),
      location: input.location.trim(),
      uploadTime: '방금 전',
      status: STATUS_META[input.status] ? input.status : '판매중',
      image: input.image || 'assets/products/default-product.svg',
      description: input.description.trim(),
      seller: {
        id: DEFAULT_SELLER.id,
        nickname: DEFAULT_SELLER.nickname,
        avatar: DEFAULT_SELLER.avatar,
        region: input.location.trim() || DEFAULT_SELLER.region,
      },
    };
    return prependProduct(newProduct);
  }

  /* Toast utility shared by all 3 screens */
  function showToast(message) {
    let container = document.getElementById('gamja-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'gamja-toast-container';
      container.className = 'gamja-toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'gamja-toast';
    toast.textContent = message;
    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('is-visible');
    });

    setTimeout(() => {
      toast.classList.remove('is-visible');
      setTimeout(() => toast.remove(), 260);
    }, 2600);
  }

  window.GamjA.constants = {
    CATEGORIES,
    PRODUCT_CATEGORIES,
    STATUSES,
    STATUS_META,
    DEFAULT_SELLER,
  };
  window.GamjA.state = state;
  window.GamjA.utils = {
    formatPrice,
    getStatusMeta,
    escapeHTML,
    getFilteredProducts,
    getProductById,
    setProducts,
    setAuth,
    isLoggedIn,
    getCurrentNickname,
    isOwnProduct,
    prependProduct,
    replaceProduct,
    removeProduct,
    addProduct,
    showToast,
  };
})();
