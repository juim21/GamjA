/* ==========================================================================
   GamjA Application Coordinator
   Connects Screen 1 (Product List), Screen 2 (Detail Modal), Screen 3 (Write),
   and Auth Modal with live Supabase Auth, Database & Storage
   ========================================================================== */

(function () {
  function boot() {
    const app = window.GamjA;
    if (!app || !app.state || !app.utils) {
      return;
    }

    const headerRoot = document.getElementById('app-header');
    const listRoot = document.getElementById('list-screen-root');
    const writeRoot = document.getElementById('write-screen-root');
    const modalRoot = document.getElementById('detail-modal-root');
    const authModalRoot = document.getElementById('auth-modal-root');

    let pendingOpenWrite = false;

    async function hydrateAuth() {
      if (!app.auth || typeof app.auth.getAuthState !== 'function') {
        app.utils.setAuth({ user: null, profile: null });
        if (app.listScreen && typeof app.listScreen.renderAuthHeader === 'function') {
          app.listScreen.renderAuthHeader();
        }
        return;
      }

      try {
        const authState = await app.auth.getAuthState();
        app.utils.setAuth(authState);
      } catch (_) {
        app.utils.setAuth({ user: null, profile: null });
      }

      if (app.listScreen && typeof app.listScreen.renderAuthHeader === 'function') {
        app.listScreen.renderAuthHeader();
      }
    }

    async function loadProducts() {
      if (!app.api || typeof app.api.fetchProducts !== 'function') {
        app.state.isLoading = false;
        app.state.loadError = 'Supabase 연결 모듈을 찾을 수 없어요.';
        if (app.listScreen && typeof app.listScreen.render === 'function') {
          app.listScreen.render();
        }
        return;
      }

      app.state.isLoading = true;
      app.state.loadError = null;
      if (app.listScreen && typeof app.listScreen.render === 'function') {
        app.listScreen.render();
      }

      try {
        const products = await app.api.fetchProducts();
        app.utils.setProducts(products);
        app.state.isLoading = false;
        app.state.loadError = null;
      } catch (error) {
        app.state.isLoading = false;
        app.state.loadError =
          (error && error.message) || '네트워크 상태를 확인한 뒤 다시 시도해 주세요.';
        app.utils.showToast('상품 목록을 불러오지 못했어요.');
      }

      if (app.listScreen && typeof app.listScreen.render === 'function') {
        app.listScreen.render();
      }
    }

    function setActiveView(viewName, options) {
      const opts = options || {};
      const nextView = viewName === 'write' ? 'write' : 'list';
      app.state.activeView = nextView;

      const isWrite = nextView === 'write';
      listRoot.classList.toggle('hidden', isWrite);
      listRoot.setAttribute('aria-hidden', String(isWrite));

      writeRoot.classList.toggle('hidden', !isWrite);
      writeRoot.setAttribute('aria-hidden', String(!isWrite));

      if (isWrite) {
        if (app.detailModal && typeof app.detailModal.close === 'function') {
          app.detailModal.close();
        }
        if (
          opts.editProduct &&
          app.writeScreen &&
          typeof app.writeScreen.openForEdit === 'function'
        ) {
          app.writeScreen.openForEdit(opts.editProduct);
        } else if (app.writeScreen && typeof app.writeScreen.open === 'function') {
          app.writeScreen.open();
        }
      } else {
        if (app.listScreen && typeof app.listScreen.render === 'function') {
          app.listScreen.render();
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    /* Initialize Auth Modal (Login / Sign Up) */
    if (app.authModal && typeof app.authModal.init === 'function') {
      app.authModal.init({
        modalRoot: authModalRoot,
        onAuthSuccess({ mode, user, profile }) {
          app.utils.setAuth({ user, profile });
          if (app.listScreen && typeof app.listScreen.renderAuthHeader === 'function') {
            app.listScreen.renderAuthHeader();
          }

          const nickname = app.utils.getCurrentNickname() || '감자이웃';
          app.utils.showToast(
            mode === 'signup'
              ? `${nickname} 님, GamjA 가입을 환영해요!`
              : `${nickname} 님, 환영해요!`
          );

          if (pendingOpenWrite) {
            pendingOpenWrite = false;
            setActiveView('write');
          }
        },
        onClose() {
          pendingOpenWrite = false;
        },
      });
    }

    /* Initialize Screen 2: Detail Modal */
    if (app.detailModal && typeof app.detailModal.init === 'function') {
      app.detailModal.init({
        modalRoot,
        onEditProduct(product) {
          if (!app.utils.isLoggedIn()) return;
          setActiveView('write', { editProduct: product });
        },
        onStatusUpdated() {
          if (app.listScreen && typeof app.listScreen.render === 'function') {
            app.listScreen.render();
          }
        },
        onProductDeleted() {
          if (app.listScreen && typeof app.listScreen.render === 'function') {
            app.listScreen.render();
          }
        },
      });
    }

    /* Initialize Screen 1: Header & Product List */
    if (app.listScreen && typeof app.listScreen.init === 'function') {
      app.listScreen.init({
        headerRoot,
        mainRoot: listRoot,
        onSelectProduct(productId) {
          if (app.detailModal && typeof app.detailModal.open === 'function') {
            app.detailModal.open(productId);
          }
        },
        onOpenWrite() {
          if (!app.utils.isLoggedIn()) {
            pendingOpenWrite = true;
            if (app.authModal && typeof app.authModal.open === 'function') {
              app.authModal.open({
                mode: 'login',
                notice: '글을 작성하려면 먼저 로그인해 주세요.',
              });
            }
            return;
          }

          if (app.state.activeView === 'write') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
          }
          setActiveView('write');
        },
        onClickLogin() {
          pendingOpenWrite = false;
          if (app.authModal && typeof app.authModal.open === 'function') {
            app.authModal.open({ mode: 'login' });
          }
        },
        async onClickLogout() {
          try {
            if (app.auth && typeof app.auth.signOut === 'function') {
              await app.auth.signOut();
            }
            pendingOpenWrite = false;
            app.utils.setAuth({ user: null, profile: null });
            if (app.listScreen && typeof app.listScreen.renderAuthHeader === 'function') {
              app.listScreen.renderAuthHeader();
            }
            if (app.state.activeView === 'write') {
              setActiveView('list');
            }
            app.utils.showToast('로그아웃되었어요.');
          } catch (error) {
            app.utils.showToast(
              (error && error.message) || '로그아웃 중 오류가 발생했어요.'
            );
          }
        },
        onRetryLoad() {
          loadProducts();
        },
      });
    }

    /* Initialize Screen 3: Write Post */
    if (app.writeScreen && typeof app.writeScreen.init === 'function') {
      app.writeScreen.init({
        writeRoot,
        onCancel() {
          setActiveView('list');
        },
        onSubmitSuccess(savedProduct, meta) {
          const isEdit = Boolean(meta && meta.mode === 'edit');
          if (!isEdit) {
            /* Reset filters so the newly registered product is immediately visible at top */
            app.state.filters.query = '';
            app.state.filters.category = '전체';
            app.state.filters.onlyAvailable = false;
          }

          setActiveView('list');
          app.utils.showToast(
            isEdit
              ? `"${savedProduct.title}" 상품이 수정되었어요!`
              : `"${savedProduct.title}" 상품이 등록되었어요!`
          );
        },
      });
    }

    /* Seamless header navigation when currently on Write screen */
    if (headerRoot) {
      headerRoot.addEventListener('click', (event) => {
        if (event.target.closest('[data-role="brand-home"]') && app.state.activeView !== 'list') {
          setActiveView('list');
        }
      });

      headerRoot.addEventListener('input', (event) => {
        if (event.target.closest('[data-role="search-input"]') && app.state.activeView !== 'list') {
          setActiveView('list');
        }
      });
    }

    /* Keep auth UI in sync on session changes */
    if (app.auth && typeof app.auth.onAuthStateChange === 'function') {
      app.auth.onAuthStateChange(async (event, session) => {
        if (event === 'SIGNED_OUT' || !session || !session.user) {
          app.utils.setAuth({ user: null, profile: null });
          if (app.listScreen && typeof app.listScreen.renderAuthHeader === 'function') {
            app.listScreen.renderAuthHeader();
          }
          return;
        }
        const profile = await app.auth.ensureProfile(session.user);
        app.utils.setAuth({ user: session.user, profile });
        if (app.listScreen && typeof app.listScreen.renderAuthHeader === 'function') {
          app.listScreen.renderAuthHeader();
        }
      });
    }

    /* Default view: Product List, hydrate Auth session & load products */
    setActiveView('list');
    hydrateAuth();
    loadProducts();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
