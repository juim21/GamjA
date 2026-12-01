/* ==========================================================================
   GamjA Supabase Client, Auth & Data/Storage API
   Uses ONLY public Project URL + Publishable Key (never service_role/secret key)
   ========================================================================== */

(function () {
  window.GamjA = window.GamjA || {};

  const SUPABASE_CONFIG = {
    url: 'https://uhhidhsaorfufcteibbt.supabase.co',
    publishableKey: 'sb_publishable_WaMdrXmvFZo43lF-iC_vhg_egbb3qUp',
    defaultAvatar: 'assets/avatars/seller-me.svg',
    defaultRegion: '서울 마포구 연남동',
    storageBucket: 'product-images',
  };

  const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'];
  const MIME_TO_EXT = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
  };

  const PRODUCT_SELECT =
    'id, seller_id, title, category, price, description, location, status, image_url, created_at, updated_at, seller:profiles(id, nickname, avatar_url, region)';

  let supabaseClient = null;

  function getClient() {
    if (supabaseClient) {
      return supabaseClient;
    }
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      supabaseClient = window.supabase.createClient(
        SUPABASE_CONFIG.url,
        SUPABASE_CONFIG.publishableKey,
        {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        }
      );
      return supabaseClient;
    }
    return null;
  }

  function translateAuthError(error, fallback) {
    const raw = (error && (error.message || error.error_description || '')) || '';
    const msg = raw.toLowerCase();

    if (msg.includes('invalid login credentials')) {
      return '이메일 또는 비밀번호가 올바르지 않아요.';
    }
    if (msg.includes('email not confirmed')) {
      return '이메일 인증을 먼저 완료해 주세요. 받은 편지함을 확인해 주세요.';
    }
    if (msg.includes('user already registered') || msg.includes('already been registered')) {
      return '이미 가입된 이메일이에요. 로그인 탭에서 로그인해 주세요.';
    }
    if (msg.includes('password should be at least') || msg.includes('weak password')) {
      return '비밀번호는 6자 이상으로 입력해 주세요.';
    }
    if (msg.includes('unable to validate email') || msg.includes('invalid email')) {
      return '올바른 이메일 주소를 입력해 주세요.';
    }
    if (msg.includes('rate limit') || msg.includes('too many requests')) {
      return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.';
    }
    if (msg.includes('signup is disabled')) {
      return '현재 회원가입이 비활성화되어 있어요.';
    }
    return raw || fallback || '인증 처리 중 오류가 발생했어요.';
  }

  function formatRelativeTime(isoString) {
    if (!isoString) return '방금 전';
    const created = new Date(isoString);
    if (Number.isNaN(created.getTime())) return '방금 전';

    const diffMs = Date.now() - created.getTime();
    if (diffMs < 60 * 1000) {
      return '방금 전';
    }
    const diffMinutes = Math.floor(diffMs / (60 * 1000));
    if (diffMinutes < 60) {
      return `${diffMinutes}분 전`;
    }
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) {
      return `${diffHours}시간 전`;
    }
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) {
      return '어제';
    }
    if (diffDays < 7) {
      return `${diffDays}일 전`;
    }
    const yyyy = created.getFullYear();
    const mm = String(created.getMonth() + 1).padStart(2, '0');
    const dd = String(created.getDate()).padStart(2, '0');
    return `${yyyy}.${mm}.${dd}`;
  }

  function mapProfileRow(row, fallbackUser) {
    const metaNick =
      fallbackUser &&
      fallbackUser.user_metadata &&
      typeof fallbackUser.user_metadata.nickname === 'string'
        ? fallbackUser.user_metadata.nickname.trim()
        : '';

    return {
      id: (row && row.id) || (fallbackUser && fallbackUser.id) || null,
      nickname: (row && row.nickname) || metaNick || '감자이웃',
      avatar: (row && row.avatar_url) || SUPABASE_CONFIG.defaultAvatar,
      region: (row && row.region) || SUPABASE_CONFIG.defaultRegion,
    };
  }

  function mapProductRow(row) {
    const rawSeller = Array.isArray(row.seller) ? row.seller[0] : row.seller;
    const seller = rawSeller || {};

    return {
      id: row.id,
      sellerId: row.seller_id,
      title: row.title,
      category: row.category,
      price: Number(row.price) || 0,
      location: row.location,
      createdAt: row.created_at,
      uploadTime: formatRelativeTime(row.created_at),
      status: row.status,
      image: row.image_url || 'assets/products/default-product.svg',
      description: row.description,
      seller: {
        id: seller.id || row.seller_id,
        nickname: seller.nickname || '감자이웃',
        avatar: seller.avatar_url || SUPABASE_CONFIG.defaultAvatar,
        region: seller.region || row.location || SUPABASE_CONFIG.defaultRegion,
      },
    };
  }

  function resolveImageExtension(file) {
    const fromName =
      file && typeof file.name === 'string' && file.name.includes('.')
        ? file.name.split('.').pop().toLowerCase()
        : '';
    if (ALLOWED_IMAGE_EXTENSIONS.includes(fromName)) {
      return fromName;
    }
    const fromMime = file && file.type ? MIME_TO_EXT[file.type.toLowerCase()] : '';
    if (fromMime && ALLOWED_IMAGE_EXTENSIONS.includes(fromMime)) {
      return fromMime;
    }
    return '';
  }

  function buildRandomPath(ext) {
    const randomPart =
      window.crypto && typeof window.crypto.randomUUID === 'function'
        ? window.crypto.randomUUID().slice(0, 12)
        : Math.random().toString(36).slice(2, 12);
    return `uploads/${Date.now()}-${randomPart}.${ext}`;
  }

  /* --------------------------------------------------------------------------
     Authentication & Profile Helpers
     -------------------------------------------------------------------------- */

  async function fetchProfile(userId) {
    const client = getClient();
    if (!client || !userId) return null;

    const { data, error } = await client
      .from('profiles')
      .select('id, nickname, avatar_url, region')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      return null;
    }
    return data || null;
  }

  async function ensureProfile(user, preferredNickname) {
    if (!user || !user.id) return null;
    const client = getClient();
    const desiredNickname = String(
      preferredNickname ||
        (user.user_metadata && user.user_metadata.nickname) ||
        ''
    )
      .trim()
      .slice(0, 30);

    const existing = await fetchProfile(user.id);
    if (existing) {
      if (
        desiredNickname &&
        existing.nickname === '감자이웃' &&
        desiredNickname !== existing.nickname &&
        client
      ) {
        const { data: updated } = await client
          .from('profiles')
          .update({ nickname: desiredNickname })
          .eq('id', user.id)
          .select('id, nickname, avatar_url, region')
          .maybeSingle();
        if (updated) {
          return mapProfileRow(updated, user);
        }
      }
      return mapProfileRow(existing, user);
    }

    if (client) {
      const insertRow = {
        id: user.id,
        nickname: desiredNickname || '감자이웃',
        avatar_url: SUPABASE_CONFIG.defaultAvatar,
        region: SUPABASE_CONFIG.defaultRegion,
      };
      const { data: created } = await client
        .from('profiles')
        .upsert(insertRow, { onConflict: 'id' })
        .select('id, nickname, avatar_url, region')
        .maybeSingle();

      if (created) {
        return mapProfileRow(created, user);
      }
    }

    return mapProfileRow(
      {
        id: user.id,
        nickname: desiredNickname || '감자이웃',
        avatar_url: SUPABASE_CONFIG.defaultAvatar,
        region: SUPABASE_CONFIG.defaultRegion,
      },
      user
    );
  }

  async function getAuthState() {
    const client = getClient();
    if (!client) {
      return { user: null, profile: null };
    }
    const { data, error } = await client.auth.getSession();
    if (error || !data || !data.session || !data.session.user) {
      return { user: null, profile: null };
    }
    const user = data.session.user;
    const profile = await ensureProfile(user);
    return { user, profile };
  }

  async function signUp({ email, password, nickname }) {
    const client = getClient();
    if (!client) {
      throw new Error('Supabase 인증 모듈을 불러오지 못했어요. 새로고침 후 다시 시도해 주세요.');
    }

    const cleanEmail = String(email || '').trim();
    const cleanNickname = String(nickname || '').trim().slice(0, 30);

    if (!cleanNickname) {
      throw new Error('닉네임을 입력해 주세요.');
    }

    const { data, error } = await client.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          nickname: cleanNickname,
          avatar_url: SUPABASE_CONFIG.defaultAvatar,
          region: SUPABASE_CONFIG.defaultRegion,
        },
      },
    });

    if (error) {
      throw new Error(translateAuthError(error, '회원가입에 실패했어요.'));
    }

    /* Supabase returns an empty identities array if email is already registered when confirm is enabled */
    if (data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('이미 가입된 이메일이에요. 로그인 탭에서 로그인해 주세요.');
    }

    if (data && data.session && data.user) {
      const profile = await ensureProfile(data.user, cleanNickname);
      return {
        user: data.user,
        profile,
        needsEmailConfirmation: false,
      };
    }

    return {
      user: data ? data.user : null,
      profile: null,
      needsEmailConfirmation: true,
    };
  }

  async function signIn({ email, password }) {
    const client = getClient();
    if (!client) {
      throw new Error('Supabase 인증 모듈을 불러오지 못했어요. 새로고침 후 다시 시도해 주세요.');
    }

    const cleanEmail = String(email || '').trim();
    const { data, error } = await client.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      throw new Error(translateAuthError(error, '로그인에 실패했어요.'));
    }

    if (!data || !data.user) {
      throw new Error('로그인 정보를 확인할 수 없어요.');
    }

    const profile = await ensureProfile(data.user);
    return {
      user: data.user,
      profile,
    };
  }

  async function signOut() {
    const client = getClient();
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) {
      throw new Error(translateAuthError(error, '로그아웃에 실패했어요.'));
    }
  }

  function onAuthStateChange(callback) {
    const client = getClient();
    if (!client || typeof callback !== 'function') {
      return null;
    }
    const { data } = client.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
    return data && data.subscription ? data.subscription : null;
  }

  /* --------------------------------------------------------------------------
     Products & Storage API
     -------------------------------------------------------------------------- */

  async function restRequest(path, options) {
    const opts = options || {};
    const headers = Object.assign(
      {
        apikey: SUPABASE_CONFIG.publishableKey,
      },
      opts.headers || {}
    );
    const response = await fetch(`${SUPABASE_CONFIG.url}${path}`, {
      method: opts.method || 'GET',
      headers,
      body: opts.body,
    });

    if (!response.ok) {
      let detail = '';
      try {
        const errJson = await response.json();
        detail = errJson.message || errJson.error || '';
      } catch (_) {
        detail = response.statusText;
      }
      throw new Error(detail || `요청 실패 (${response.status})`);
    }

    if (opts.raw) {
      return response;
    }
    return response.json();
  }

  async function fetchProducts() {
    const client = getClient();
    if (client) {
      const { data, error } = await client
        .from('products')
        .select(PRODUCT_SELECT)
        .order('created_at', { ascending: false });

      if (error) {
        throw new Error(error.message || '상품 목록을 불러오지 못했습니다.');
      }
      return (data || []).map(mapProductRow);
    }

    const encodedSelect = encodeURIComponent(PRODUCT_SELECT);
    const rows = await restRequest(
      `/rest/v1/products?select=${encodedSelect}&order=created_at.desc`
    );
    return (rows || []).map(mapProductRow);
  }

  async function uploadProductImage(file) {
    const ext = resolveImageExtension(file);
    if (!ext) {
      throw new Error('JPG, PNG, WEBP, GIF, SVG 형식의 이미지만 업로드할 수 있어요.');
    }

    const filePath = buildRandomPath(ext);
    const contentType = file.type || `image/${ext === 'jpg' ? 'jpeg' : ext}`;
    const client = getClient();

    if (!client) {
      throw new Error('이미지 업로드를 위해 Supabase 클라이언트가 필요해요.');
    }

    const { error } = await client.storage
      .from(SUPABASE_CONFIG.storageBucket)
      .upload(filePath, file, {
        cacheControl: '3600',
        contentType,
        upsert: false,
      });

    if (error) {
      throw new Error(error.message || '이미지 업로드에 실패했습니다.');
    }

    const { data } = client.storage
      .from(SUPABASE_CONFIG.storageBucket)
      .getPublicUrl(filePath);

    if (!data || !data.publicUrl) {
      throw new Error('업로드된 이미지 주소를 가져오지 못했습니다.');
    }
    return data.publicUrl;
  }

  async function createProduct(input) {
    const client = getClient();
    if (!client) {
      throw new Error('Supabase 연결을 확인할 수 없어요.');
    }

    const { data: sessionData } = await client.auth.getSession();
    const user = sessionData && sessionData.session ? sessionData.session.user : null;
    if (!user) {
      throw new Error('상품을 등록하려면 먼저 로그인해 주세요.');
    }

    await ensureProfile(user);

    let finalImageUrl = input.image || 'assets/products/default-product.svg';
    if (input.imageFile instanceof File) {
      finalImageUrl = await uploadProductImage(input.imageFile);
    }

    const insertRow = {
      seller_id: user.id,
      title: String(input.title || '').trim(),
      category: input.category,
      price: Math.max(0, Math.floor(Number(input.price) || 0)),
      description: String(input.description || '').trim(),
      location: String(input.location || '').trim(),
      status: input.status || '판매중',
      image_url: finalImageUrl,
    };

    const { data, error } = await client
      .from('products')
      .insert(insertRow)
      .select(PRODUCT_SELECT)
      .single();

    if (error) {
      throw new Error(error.message || '상품 등록에 실패했습니다.');
    }

    return mapProductRow(data);
  }

  async function updateProduct(productId, input) {
    const client = getClient();
    if (!client) {
      throw new Error('Supabase 연결을 확인할 수 없어요.');
    }

    const { data: sessionData } = await client.auth.getSession();
    const user = sessionData && sessionData.session ? sessionData.session.user : null;
    if (!user) {
      throw new Error('상품을 수정하려면 먼저 로그인해 주세요.');
    }

    let finalImageUrl = input.image || 'assets/products/default-product.svg';
    if (input.imageFile instanceof File) {
      finalImageUrl = await uploadProductImage(input.imageFile);
    }

    const updateRow = {
      title: String(input.title || '').trim(),
      category: input.category,
      price: Math.max(0, Math.floor(Number(input.price) || 0)),
      description: String(input.description || '').trim(),
      location: String(input.location || '').trim(),
      status: input.status || '판매중',
      image_url: finalImageUrl,
    };

    const { data, error } = await client
      .from('products')
      .update(updateRow)
      .eq('id', productId)
      .eq('seller_id', user.id)
      .select(PRODUCT_SELECT)
      .single();

    if (error) {
      throw new Error(error.message || '상품 수정에 실패했습니다.');
    }

    return mapProductRow(data);
  }

  async function updateProductStatus(productId, nextStatus) {
    const client = getClient();
    if (!client) {
      throw new Error('Supabase 연결을 확인할 수 없어요.');
    }

    const { data: sessionData } = await client.auth.getSession();
    const user = sessionData && sessionData.session ? sessionData.session.user : null;
    if (!user) {
      throw new Error('상태를 변경하려면 먼저 로그인해 주세요.');
    }

    const { data, error } = await client
      .from('products')
      .update({ status: nextStatus })
      .eq('id', productId)
      .eq('seller_id', user.id)
      .select(PRODUCT_SELECT)
      .single();

    if (error) {
      throw new Error(error.message || '판매 상태 변경에 실패했습니다.');
    }

    return mapProductRow(data);
  }

  async function deleteProduct(productId) {
    const client = getClient();
    if (!client) {
      throw new Error('Supabase 연결을 확인할 수 없어요.');
    }

    const { data: sessionData } = await client.auth.getSession();
    const user = sessionData && sessionData.session ? sessionData.session.user : null;
    if (!user) {
      throw new Error('상품을 삭제하려면 먼저 로그인해 주세요.');
    }

    const { data, error } = await client
      .from('products')
      .delete()
      .eq('id', productId)
      .eq('seller_id', user.id)
      .select('id')
      .single();

    if (error || !data) {
      throw new Error((error && error.message) || '상품 삭제에 실패했습니다.');
    }

    return data.id;
  }

  window.GamjA.supabaseConfig = SUPABASE_CONFIG;
  window.GamjA.auth = {
    getAuthState,
    ensureProfile,
    signUp,
    signIn,
    signOut,
    onAuthStateChange,
  };
  window.GamjA.api = {
    getClient,
    fetchProducts,
    uploadProductImage,
    createProduct,
    updateProduct,
    updateProductStatus,
    deleteProduct,
    formatRelativeTime,
  };
})();
