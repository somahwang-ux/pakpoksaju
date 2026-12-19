/* ============================================================
   팩폭사주 Phase 1 — 회원(이메일 로그인) · 클라우드 보관함 · 오늘의 운세
   · 기존 만세력·무료 풀이(app.js)는 그대로 두고 위에 얹습니다.
   · 클라우드: Supabase(pakpok-saju-qa) public.pakpok_profiles + RLS
   ============================================================ */
(function () {
  'use strict';

  var S = window.Saju, C = window.CONTENT, TF = window.TodayFortune, APP = window.PakpokApp;
  if (!S || !TF || !APP) return;

  var CFG = window.PAKPOK_SUPABASE || {};
  var TBL = CFG.table || 'pakpok_profiles';
  var ACTIVE_KEY = 'pakpok.active.v1';
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  var RELS = ['본인', '배우자', '자녀', '지인'];
  var ELEM_CLASS = ['mok', 'hwa', 'to', 'geum', 'su'];

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function jpart(word, kind) {
    var w = String(word || '');
    var final = (w.charCodeAt(w.length - 1) - 0xAC00) % 28 !== 0;
    if (kind === 'eul') return final ? '을' : '를';
    if (kind === 'i') return final ? '이' : '가';
    if (kind === 'eun') return final ? '은' : '는';
    if (kind === 'wa') return final ? '과' : '와';
    return final ? '과' : '와';
  }

  /* ───────── 상태 ───────── */
  var state = {
    db: null,
    session: null,
    profiles: [],
    loaded: false,
    loading: false,
    error: null,
    active: null,
    authMode: 'login',
    pendingProfile: null,
    view: 'saju'
  };

  /* ───────── Supabase ───────── */
  function initDb() {
    if (state.db) return state.db;
    if (!window.supabase || !CFG.url) return null;
    try {
      state.db = window.supabase.createClient(CFG.url, CFG.anonKey, {
        auth: {
          flowType: 'implicit',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: 'pakpok.auth.v1'
        }
      });
    } catch (err) {
      state.db = null;
    }
    return state.db;
  }

  function friendlyAuthError(err) {
    var m = String((err && (err.message || err.error_description)) || '');
    var code = String((err && (err.code || err.error)) || '');
    if (/Invalid login credentials/i.test(m)) return '이메일 또는 비밀번호가 맞지 않습니다.';
    if (/Email not confirmed/i.test(m)) return '이메일 인증이 아직 끝나지 않았습니다. 받은 편지함의 인증 링크를 눌러 주세요.';
    if (/User already registered/i.test(m)) return '이미 가입된 이메일입니다. 「로그인」으로 들어와 주세요.';
    if (/Password should be at least/i.test(m)) return '비밀번호는 6자 이상으로 넣어 주세요.';
    if (/Unable to validate email|invalid format|invalid email/i.test(m)) return '이메일 형식이 올바르지 않습니다.';
    if (/signups? not allowed|Signups not allowed/i.test(m)) return '지금은 새 회원가입을 받지 않고 있습니다.';
    if (/rate limit|too many requests|over_email_send_rate_limit/i.test(m) || code === 'over_email_send_rate_limit') {
      return '요청이 너무 잦습니다. 잠시(1~2분) 뒤에 다시 시도해 주세요.';
    }
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return '서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.';
    if (/Database error saving new user/i.test(m)) return '가입 처리 중 서버 오류가 났습니다. 잠시 뒤 다시 시도해 주세요.';
    return m || '처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
  }

  function friendlyDbError(err) {
    var m = String((err && err.message) || '');
    var code = String((err && err.code) || '');
    if (code === '42501' || /permission denied/i.test(m)) {
      return '보관함 권한(GRANT)에 문제가 있습니다. 운영자에게 알려 주세요. (42501)';
    }
    if (code === '42P01' || /does not exist/i.test(m)) return '보관함 테이블을 찾지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
    if (/JWT expired|invalid JWT/i.test(m)) return '로그인 시간이 지났습니다. 다시 로그인해 주세요.';
    if (/Failed to fetch|NetworkError/i.test(m)) return '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.';
    return m || '보관함을 불러오지 못했습니다.';
  }

  /* ───────── 뷰 전환 ───────── */
  var VIEWS = ['saju', 'today', 'vault', 'deep'];
  function setView(v, opts) {
    opts = opts || {};
    if (VIEWS.indexOf(v) < 0) v = 'saju';
    state.view = v;
    document.body.setAttribute('data-view', v);
    VIEWS.forEach(function (name) {
      var el = document.getElementById('view-' + name);
      if (el) el.hidden = (name !== v);
    });
    $$('.nav-tab').forEach(function (b) {
      var on = b.getAttribute('data-view') === v;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (v === 'today') renderToday();
    if (v === 'vault') renderVault();
    if (!opts.keepScroll) {
      try { window.scrollTo({ top: 0, behavior: opts.smooth ? 'smooth' : 'auto' }); } catch (e) { window.scrollTo(0, 0); }
    }
    if (!opts.noHash) {
      try {
        var h = '#' + v;
        if (location.hash !== h) history.replaceState(null, '', h);
      } catch (e) {}
    }
  }

  /* ───────── 프로필 형식 ───────── */
  function fmtBirth(p) {
    var cal = p.cal === 'lunar' ? '음력 ' : (p.cal === 'lunar-leap' ? '음력(윤달) ' : '양력 ');
    var s = cal + p.y + '.' + pad2(p.m) + '.' + pad2(p.d);
    if (p.time >= 0) s += ' · ' + S.BRANCHES[p.time] + '시';
    else s += ' · 태어난 시 모름';
    return s;
  }

  function pillarsText(p) {
    try {
      var sj = TF.computeFromProfile(p);
      var out = ['year', 'month', 'day', 'hour'].map(function (k) {
        if (!sj.pillars[k]) return null;
        return S.STEMS[sj.pillars[k].stem] + S.BRANCHES[sj.pillars[k].branch];
      }).filter(Boolean);
      return out.join(' ');
    } catch (e) { return ''; }
  }

  function dayPillarText(p) {
    try {
      var sj = TF.computeFromProfile(p);
      return S.STEMS[sj.pillars.day.stem] + S.BRANCHES[sj.pillars.day.branch];
    } catch (e) { return ''; }
  }

  function localToProfile(local) {
    if (!local) return null;
    return {
      id: null, source: 'local', name: local.name || '', gender: local.gender || '',
      cal: local.cal || 'solar', y: +local.y, m: +local.m, d: +local.d,
      time: (local.time == null ? -1 : +local.time), relationship: '본인', primary: false
    };
  }

  function rowToProfile(r) {
    return {
      id: r.id, source: 'cloud', name: r.name || '', gender: r.gender || '',
      cal: r.calendar_type || 'solar', y: +r.birth_year, m: +r.birth_month, d: +r.birth_day,
      time: (r.birth_hour == null ? -1 : Math.round(+r.birth_hour / 2)),
      relationship: r.relationship || '본인', primary: !!r.is_primary,
      created_at: r.created_at
    };
  }

  function profileToRow(p, uid) {
    return {
      user_id: uid,
      name: (p.name || '이름 없음').slice(0, 20),
      calendar_type: p.cal || 'solar',
      is_leap_month: p.cal === 'lunar-leap',
      birth_year: +p.y,
      birth_month: +p.m,
      birth_day: +p.d,
      birth_hour: p.time >= 0 ? p.time * 2 : null,
      si_ji: p.time >= 0 ? S.BRANCHES[p.time] : null,
      gender: p.gender || null,
      relationship: p.relationship || '본인',
      is_primary: !!p.primary
    };
  }

  function samePerson(a, b) {
    if (!a || !b) return false;
    return +a.y === +b.y && +a.m === +b.m && +a.d === +b.d
      && (a.cal || 'solar') === (b.cal || 'solar')
      && (+a.time === +b.time)
      && (a.name || '') === (b.name || '');
  }
  function sameBirth(a, b) {
    if (!a || !b) return false;
    return +a.y === +b.y && +a.m === +b.m && +a.d === +b.d
      && (a.cal || 'solar') === (b.cal || 'solar') && (+a.time === +b.time);
  }

  function localProfile() { return localToProfile(APP.loadSaved()); }

  function storeActive(p) {
    try {
      if (!p) { localStorage.removeItem(ACTIVE_KEY); return; }
      localStorage.setItem(ACTIVE_KEY, JSON.stringify({
        id: p.id || null, name: p.name || '', cal: p.cal, y: +p.y, m: +p.m, d: +p.d, time: +p.time
      }));
    } catch (e) {}
  }
  function savedActive() {
    try {
      var raw = localStorage.getItem(ACTIVE_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o) return null;
      return o;
    } catch (e) { return null; }
  }

  function pickActive() {
    var want = savedActive();
    if (want && want.id) {
      for (var i = 0; i < state.profiles.length; i++) {
        if (state.profiles[i].id === want.id) return state.profiles[i];
      }
    }
    var prim = null, first = null;
    state.profiles.forEach(function (p) {
      if (!first) first = p;
      if (p.primary && !prim) prim = p;
    });
    if (prim) return prim;
    if (first) return first;
    var loc = localProfile();
    return loc;
  }

  /* ───────── Supabase 데이터 ───────── */
  function currentUser() {
    return state.session && state.session.user ? state.session.user : null;
  }

  function sessionInvalid(err) {
    var m = String((err && (err.message || err.error)) || '');
    var code = String((err && err.code) || '');
    return code === 'PGRST301' || code === '401' || /JWT|jwt|invalid claim|expired|User from sub claim|not authenticated/i.test(m);
  }

  function dropSession() {
    state.session = null;
    state.profiles = [];
    state.active = localProfile();
    if (state.db) { try { state.db.auth.signOut(); } catch (e) {} }
    updateAuthUI();
    syncSaveBar();
  }

  function loadProfiles() {
    var user = currentUser();
    if (!state.db || !user) {
      state.profiles = [];
      state.loaded = true;
      state.loading = false;
      return Promise.resolve([]);
    }
    state.loading = true;
    state.error = null;
    return state.db.from(TBL).select('*')
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true })
      .then(function (res) {
        state.loading = false;
        state.loaded = true;
        if (res.error) {
          if (sessionInvalid(res.error)) { dropSession(); state.error = null; return []; }
          state.error = friendlyDbError(res.error);
          state.profiles = [];
          return [];
        }
        state.profiles = (res.data || []).map(rowToProfile);
        return state.profiles;
      }, function (err) {
        state.loading = false;
        state.loaded = true;
        if (sessionInvalid(err)) { dropSession(); state.error = null; return []; }
        state.error = friendlyDbError(err);
        state.profiles = [];
        return [];
      });
  }

  function insertProfile(p) {
    var user = currentUser();
    if (!user) return Promise.reject(new Error('로그인이 필요합니다.'));
    return state.db.from(TBL).insert(profileToRow(p, user.id)).select().then(function (res) {
      if (res.error) throw new Error(friendlyDbError(res.error));
      return res.data && res.data[0] ? rowToProfile(res.data[0]) : null;
    });
  }

  function updateProfile(id, p) {
    return state.db.from(TBL).update(profileToRow(p, currentUser().id)).eq('id', id).select().then(function (res) {
      if (res.error) throw new Error(friendlyDbError(res.error));
      return res.data && res.data[0] ? rowToProfile(res.data[0]) : null;
    });
  }

  function deleteProfile(id) {
    return state.db.from(TBL).delete().eq('id', id).then(function (res) {
      if (res.error) throw new Error(friendlyDbError(res.error));
      return true;
    });
  }

  function setPrimary(id) {
    var user = currentUser();
    if (!user) return Promise.resolve();
    return state.db.from(TBL).update({ is_primary: false })
      .eq('user_id', user.id).neq('id', id)
      .then(function () {
        return state.db.from(TBL).update({ is_primary: true }).eq('id', id);
      })
      .then(function (res) {
        if (res && res.error) throw new Error(friendlyDbError(res.error));
        return true;
      });
  }

  function clearAllPrimary() {
    var user = currentUser();
    if (!user || !state.db) return Promise.resolve();
    return state.db.from(TBL).update({ is_primary: false })
      .eq('user_id', user.id).eq('is_primary', true)
      .then(function () { return null; }, function () { return null; });
  }

  function saveProfileToVault(p) {
    var user = currentUser();
    if (!user) return Promise.reject(new Error('로그인이 필요합니다.'));
    var rec = {
      name: (p.name || '이름 없음').slice(0, 20),
      cal: p.cal || 'solar', y: +p.y, m: +p.m, d: +p.d, time: (p.time == null ? -1 : +p.time),
      gender: p.gender || '', relationship: p.relationship || '본인',
      primary: state.profiles.length === 0 ? true : !!p.primary
    };
    var chain = rec.primary ? clearAllPrimary() : Promise.resolve();
    return chain.then(function () { return insertProfile(rec); }).then(function (row) {
      return loadProfiles().then(function () {
        var found = null;
        if (row) state.profiles.forEach(function (x) { if (x.id === row.id) found = x; });
        storeActive(found || rec);
        if (found) state.active = found;
        return found || rec;
      });
    });
  }

  /* ───────── 인증 UI ───────── */
  var authModal = $('#auth-modal');
  var authForm = $('#auth-form');
  var authErr = $('#auth-error');
  var authNote = $('#auth-note');
  var authSubmit = $('#auth-submit');
  var authEmailIn = $('#auth-email');
  var authPwIn = $('#auth-password');
  var authPw2In = $('#auth-password2');
  var authPw2Field = $('#auth-pw2-field');
  var authTitle = $('#auth-title');
  var authSub = $('#auth-sub');

  function setAuthMode(mode) {
    state.authMode = mode;
    $$('.auth-tab').forEach(function (b) {
      var on = b.getAttribute('data-mode') === mode;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var signup = mode === 'signup';
    authTitle.textContent = signup ? '회원가입' : '회원 로그인';
    authSub.textContent = signup
      ? '이메일과 비밀번호만 있으면 됩니다. 가입 즉시 내 보관함이 열리고, 다른 기기에서도 같은 명식을 꺼내 볼 수 있습니다.'
      : '이메일과 비밀번호로 로그인하면 내 보관함이 기기 사이에 그대로 이어집니다.';
    authSubmit.textContent = signup ? '가입하고 시작하기' : '로그인';
    authPw2Field.hidden = !signup;
    authPwIn.setAttribute('autocomplete', signup ? 'new-password' : 'current-password');
    authErr.hidden = true;
    authNote.hidden = true;
  }

  function openAuth(mode) {
    setAuthMode(mode || 'login');
    authModal.hidden = false;
    document.body.classList.add('modal-open');
    setTimeout(function () { try { authEmailIn.focus(); } catch (e) {} }, 40);
  }
  function closeAuth() {
    authModal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  function showAuthError(msg) {
    authErr.textContent = msg;
    authErr.hidden = false;
    authNote.hidden = true;
  }
  function showAuthNote(msg) {
    authNote.textContent = msg;
    authNote.hidden = false;
    authErr.hidden = true;
  }

  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }

  authForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = (authEmailIn.value || '').trim();
    var pw = authPwIn.value || '';
    if (!email) return showAuthError('이메일을 넣어 주세요.');
    if (!validEmail(email)) return showAuthError('이메일 형식이 올바르지 않습니다. (예: name@example.com)');
    if (pw.length < 6) return showAuthError('비밀번호는 6자 이상으로 넣어 주세요.');
    if (state.authMode === 'signup' && pw !== authPw2In.value) return showAuthError('비밀번호 확인이 서로 다릅니다.');

    var db = initDb();
    if (!db) return showAuthError('로그인 서버를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.');

    authSubmit.disabled = true;
    authSubmit.textContent = state.authMode === 'signup' ? '가입 중…' : '로그인 중…';
    authErr.hidden = true;
    authNote.hidden = true;

    var p = state.authMode === 'signup'
      ? db.auth.signUp({ email: email, password: pw })
      : db.auth.signInWithPassword({ email: email, password: pw });

    p.then(function (res) {
      authSubmit.disabled = false;
      authSubmit.textContent = state.authMode === 'signup' ? '가입하고 시작하기' : '로그인';
      if (res.error) return showAuthError(friendlyAuthError(res.error));
      if (state.authMode === 'signup' && !res.data.session) {
        return showAuthNote('가입은 접수됐습니다. 이메일 인증 링크를 누른 뒤 로그인해 주세요.');
      }
      onSignedIn();
    }, function (err) {
      authSubmit.disabled = false;
      authSubmit.textContent = state.authMode === 'signup' ? '가입하고 시작하기' : '로그인';
      showAuthError(friendlyAuthError(err));
    });
  });

  $$('.auth-tab').forEach(function (b) {
    b.addEventListener('click', function () { setAuthMode(b.getAttribute('data-mode')); });
  });
  $$('[data-auth-close]').forEach(function (el) {
    el.addEventListener('click', function () { closeAuth(); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !authModal.hidden) closeAuth();
    if (e.key === 'Escape' && !pfModal.hidden) closePf();
  });

  function onSignedIn() {
    closeAuth();
    authPwIn.value = '';
    authPw2In.value = '';
    loadProfiles().then(function () {
      state.active = pickActive();
      storeActive(state.active);
      updateAuthUI();
      renderVault();
      if (state.view === 'today') renderToday();
      syncSaveBar();
    });
  }

  function updateAuthUI() {
    var user = currentUser();
    var openBtn = $('#auth-open');
    var badge = $('#auth-badge');
    var emailEl = $('#auth-badge-email');
    var outBtn = $('#auth-logout');
    if (user) {
      openBtn.hidden = true;
      badge.hidden = false;
      outBtn.hidden = false;
      emailEl.textContent = user.email || '회원';
      emailEl.title = user.email || '';
    } else {
      openBtn.hidden = false;
      badge.hidden = true;
      outBtn.hidden = true;
      emailEl.textContent = '—';
    }
  }

  $('#auth-open').addEventListener('click', function () { openAuth('login'); });
  $('#auth-logout').addEventListener('click', function () {
    if (!state.db) return;
    state.db.auth.signOut().then(function () {
      state.session = null;
      state.profiles = [];
      state.active = localProfile();
      updateAuthUI();
      renderVault();
      if (state.view === 'today') renderToday();
      syncSaveBar();
    });
  });

  /* ───────── 보관함 화면 ───────── */
  var vaultBody = $('#vault-body');

  function vaultCard(p) {
    var pl = pillarsText(p);
    return '<article class="pf-card" data-id="' + esc(p.id || '') + '">'
      + '<div class="pf-top">'
      + '<span class="pf-name">' + esc(p.name || '이름 없음') + '</span>'
      + '<span class="pf-rel">' + esc(p.relationship || '본인') + '</span>'
      + (p.primary ? '<span class="pf-prim">대표</span>' : '')
      + '</div>'
      + '<p class="pf-meta">' + esc(fmtBirth(p)) + '</p>'
      + (pl ? '<p class="pf-pillars">' + esc(pl) + '</p>' : '')
      + '<div class="pf-acts">'
      + '<button type="button" class="pf-btn pf-btn-main" data-act="saju">사주 풀이</button>'
      + '<button type="button" class="pf-btn" data-act="today">오늘 운세</button>'
      + (p.primary ? '' : '<button type="button" class="pf-btn" data-act="primary">대표로</button>')
      + '<button type="button" class="pf-btn" data-act="edit">수정</button>'
      + '<button type="button" class="pf-btn pf-btn-del" data-act="del">삭제</button>'
      + '</div></article>';
  }

  function renderVault() {
    if (!vaultBody) return;
    var user = currentUser();
    var h = '';

    if (!user) {
      h += '<div class="vault-login card">'
        + '<h2 class="vl-title">로그인하면 보관함이 열립니다</h2>'
        + '<p class="vl-desc">본인·가족·지인의 명식을 이름과 관계로 저장해 두고, 다른 기기에서도 클릭 한 번으로 꺼내 볼 수 있습니다. 로그인하지 않아도 아래 명식으로 무료 풀이와 오늘의 운세는 그대로 보실 수 있습니다.</p>'
        + '<div class="vl-acts">'
        + '<button type="button" class="btn btn-primary" id="vault-login-btn">이메일로 로그인 / 회원가입</button>'
        + '</div></div>';
    }

    if (state.error) {
      h += '<div class="vault-error card"><p>' + esc(state.error) + '</p>'
        + '<button type="button" class="pf-btn" id="vault-retry">다시 불러오기</button></div>';
    }

    var local = localProfile();
    if (user) {
      if (state.loading && !state.loaded) {
        h += '<p class="vault-loading">보관함을 불러오는 중…</p>';
      }
      var dup = local ? state.profiles.some(function (p) { return sameBirth(p, local); }) : false;
      if (local && !dup) {
        h += '<div class="vault-migrate">'
          + '<p class="vm-txt"><b>이 브라우저에 입력해 둔 명식이 있습니다.</b><br />'
          + esc((local.name || '이름 없음') + ' · ' + fmtBirth(local)) + '</p>'
          + '<button type="button" class="pf-btn pf-btn-main" id="vault-migrate-btn">보관함에 저장</button>'
          + '</div>';
      }

      h += '<div class="vault-toolbar">'
        + '<p class="vt-count">저장된 명식 <b>' + state.profiles.length + '</b>개</p>'
        + '<button type="button" class="btn btn-primary vt-add" id="vault-add">+ 명식 추가</button>'
        + '</div>';

      if (state.profiles.length) {
        h += '<div class="pf-list">' + state.profiles.map(vaultCard).join('') + '</div>';
        h += '<p class="vault-hint">명식은 내 계정에만 저장되고, 다른 사람은 볼 수 없습니다. 「대표」로 정한 명식이 오늘의 운세 기본값이 됩니다.</p>';
      } else if (state.loaded && !state.loading) {
        h += '<div class="vault-empty card"><p>아직 저장한 명식이 없습니다. 「+ 명식 추가」로 본인 명식부터 저장해 보세요.</p></div>';
      }
    } else if (local) {
      h += '<div class="vault-guest-local card">'
        + '<div class="pf-top"><span class="pf-name">' + esc(local.name || '이름 없음') + '</span>'
        + '<span class="pf-rel">이 브라우저</span></div>'
        + '<p class="pf-meta">' + esc(fmtBirth(local)) + '</p>'
        + '<p class="pf-pillars">' + esc(pillarsText(local)) + '</p>'
        + '<div class="pf-acts">'
        + '<button type="button" class="pf-btn pf-btn-main" id="guest-saju">사주 풀이</button>'
        + '<button type="button" class="pf-btn" id="guest-today">오늘 운세</button>'
        + '<button type="button" class="pf-btn" id="guest-save">보관함에 저장</button>'
        + '</div>'
        + '<p class="pf-foot">지금은 이 브라우저에만 저장되어 있습니다. 로그인하면 클라우드 보관함으로 옮겨 드립니다.</p>'
        + '</div>';
    } else {
      /* 비회원 + 저장 명식 없음: 위 로그인 안내 카드로 충분합니다 */
    }

    vaultBody.innerHTML = h;
    bindVaultEvents();
  }

  function bindVaultEvents() {
    var loginBtn = $('#vault-login-btn');
    if (loginBtn) loginBtn.addEventListener('click', function () { openAuth('login'); });
    var retry = $('#vault-retry');
    if (retry) retry.addEventListener('click', function () {
      loadProfiles().then(function () { state.active = pickActive(); renderVault(); });
    });
    var addBtn = $('#vault-add');
    if (addBtn) addBtn.addEventListener('click', function () { openPf(null); });
    var mig = $('#vault-migrate-btn');
    if (mig) mig.addEventListener('click', function () {
      var loc = localProfile();
      if (!loc) return;
      mig.disabled = true;
      mig.textContent = '저장 중…';
      saveProfileToVault(loc).then(function () {
        state.active = pickActive();
        renderVault();
        renderTodayIfShown();
        syncSaveBar();
      }, function (err) {
        mig.disabled = false;
        mig.textContent = '보관함에 저장';
        state.error = err.message || '저장하지 못했습니다.';
        renderVault();
      });
    });
    var gs = $('#guest-saju');
    if (gs) gs.addEventListener('click', function () {
      var loc = localProfile();
      if (loc) openProfileInSaju(loc);
    });
    var gt = $('#guest-today');
    if (gt) gt.addEventListener('click', function () {
      state.active = localProfile();
      storeActive(state.active);
      setView('today');
    });
    var gsv = $('#guest-save');
    if (gsv) gsv.addEventListener('click', function () { openAuth('signup'); });
    var goto = $('#vault-goto-saju');
    if (goto) goto.addEventListener('click', function () {
      setView('saju');
      var yEl = $('#f-year');
      if (yEl) { yEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function () { try { yEl.focus(); } catch (e) {} }, 280); }
    });

    $$('.pf-card').forEach(function (card) {
      var id = card.getAttribute('data-id');
      var p = null;
      state.profiles.forEach(function (x) { if (x.id === id) p = x; });
      if (!p) return;
      $$('.pf-btn', card).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var act = btn.getAttribute('data-act');
          if (act === 'saju') { openProfileInSaju(p); return; }
          if (act === 'today') {
            state.active = p; storeActive(p); setView('today'); return;
          }
          if (act === 'primary') {
            btn.disabled = true;
            setPrimary(p.id).then(function () {
              state.active = p;
              return loadProfiles();
            }).then(function () {
              storeActive(state.active || p);
              renderVault(); renderTodayIfShown();
            }, function (err) {
              btn.disabled = false;
              state.error = err.message || '대표 명식을 바꾸지 못했습니다.';
              renderVault();
            });
            return;
          }
          if (act === 'edit') { openPf(p); return; }
          if (act === 'del') {
            if (!window.confirm('「' + (p.name || '이름 없음') + '」 명식을 보관함에서 삭제할까요? 되돌릴 수 없습니다.')) return;
            btn.disabled = true;
            deleteProfile(p.id).then(function () {
              if (state.active && state.active.id === p.id) { state.active = null; }
              return loadProfiles();
            }).then(function () {
              state.active = pickActive();
              storeActive(state.active);
              renderVault(); renderTodayIfShown(); syncSaveBar();
            }, function (err) {
              btn.disabled = false;
              state.error = err.message || '삭제하지 못했습니다.';
              renderVault();
            });
          }
        });
      });
    });
  }

  function openProfileInSaju(p) {
    var inp = {
      name: p.name || '', gender: p.gender || '', cal: p.cal || 'solar',
      y: +p.y, m: +p.m, d: +p.d, time: (p.time == null ? -1 : +p.time)
    };
    state.active = p;
    storeActive(p);
    setView('saju', { noHash: false });
    APP.applyInputToForm(inp);
    APP.runInput(inp, { example: false, save: false, scroll: true });
    syncSaveBar();
  }

  function renderTodayIfShown() {
    if (state.view === 'today') renderToday();
  }

  /* ───────── 명식 추가 / 수정 모달 ───────── */
  var pfModal = $('#profile-modal');
  var pfForm = $('#profile-form');
  var pfErr = $('#pf-error');
  var pfTitle = $('#pf-title');
  var pfSubmit = $('#pf-submit');

  function openPf(p) {
    state.pendingProfile = p || null;
    pfErr.hidden = true;
    pfTitle.textContent = p ? '보관함 명식 수정' : '보관함에 명식 추가';
    pfSubmit.textContent = p ? '수정 저장' : '보관함에 저장';

    var base = p || localProfile() || { name: '', gender: '', cal: 'solar', y: '', m: '', d: '', time: -1 };
    $('#pf-name').value = base.name || '';
    $('#pf-rel').value = RELS.indexOf(base.relationship) >= 0 ? base.relationship : '본인';
    $$('input[name="pf-gender"]').forEach(function (r) { r.checked = (r.value === (base.gender || '')); });
    $$('input[name="pf-cal"]').forEach(function (r) { r.checked = (r.value === (base.cal || 'solar')); });
    $('#pf-year').value = base.y ? String(base.y) : '';
    $('#pf-month').value = base.m ? pad2(+base.m) : '';
    $('#pf-day').value = base.d ? pad2(+base.d) : '';
    $('#pf-time').value = String(base.time == null ? -1 : +base.time);

    pfModal.hidden = false;
    document.body.classList.add('modal-open');
    setTimeout(function () { try { $('#pf-name').focus(); } catch (e) {} }, 40);
  }
  function closePf() {
    pfModal.hidden = true;
    document.body.classList.remove('modal-open');
    state.pendingProfile = null;
  }

  $$('[data-profile-close]').forEach(function (el) {
    el.addEventListener('click', function () { closePf(); });
  });

  $$('input[name="pf-cal"]').forEach(function (r) {
    r.addEventListener('change', pfSyncHint);
  });
  function pfSyncHint() {
    var calEl = $('input[name="pf-cal"]:checked');
    var cal = calEl ? calEl.value : 'solar';
    var hint = $('#pf-date-group');
    if (hint) hint.classList.remove('is-bad');
  }

  pfForm.addEventListener('submit', function (e) {
    e.preventDefault();
    pfErr.hidden = true;
    var name = ($('#pf-name').value || '').trim();
    if (!name) { pfErr.textContent = '이름(또는 별명)을 넣어 주세요.'; pfErr.hidden = false; return; }
    var y = ($('#pf-year').value || '').replace(/[^0-9]/g, '');
    var m = ($('#pf-month').value || '').replace(/[^0-9]/g, '');
    var d = ($('#pf-day').value || '').replace(/[^0-9]/g, '');
    if (y.length !== 4 || !m || !d) {
      pfErr.textContent = '생년월일을 연·월·일 세 칸 모두 넣어 주세요.';
      pfErr.hidden = false;
      return;
    }
    var chk = APP.validateInput({ name: name, cal: ($('input[name="pf-cal"]:checked') || {}).value || 'solar', y: y, m: m, d: d, time: $('#pf-time').value });
    if (!chk.ok) { pfErr.textContent = chk.msg; pfErr.hidden = false; return; }
    var gEl = $('input[name="pf-gender"]:checked');
    var p = {
      name: name,
      gender: gEl ? gEl.value : '',
      cal: ($('input[name="pf-cal"]:checked') || {}).value || 'solar',
      y: +y, m: +m, d: +d, time: +($('#pf-time').value || -1),
      relationship: $('#pf-rel').value || '본인'
    };
    var editing = state.pendingProfile;
    pfSubmit.disabled = true;
    pfSubmit.textContent = '저장 중…';
    var job = editing
      ? updateProfile(editing.id, p)
      : saveProfileToVault(p).then(function () { return null; });
    job.then(function () {
      pfSubmit.disabled = false;
      pfSubmit.textContent = editing ? '수정 저장' : '보관함에 저장';
      closePf();
      return loadProfiles();
    }).then(function () {
      state.active = pickActive();
      storeActive(state.active);
      renderVault(); renderTodayIfShown(); syncSaveBar();
    }, function (err) {
      pfSubmit.disabled = false;
      pfSubmit.textContent = editing ? '수정 저장' : '보관함에 저장';
      pfErr.textContent = (err && err.message) || '저장하지 못했습니다.';
      pfErr.hidden = false;
    });
  });

  /* ───────── 오늘의 운세 ───────── */
  var todayBody = $('#today-body');

  function kstToday() {
    var parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date()).split('-');
    return { y: +parts[0], m: +parts[1], d: +parts[2] };
  }

  function dateLong(dt) {
    var wd = new Date(Date.UTC(dt.y, dt.m - 1, dt.d)).getUTCDay();
    return dt.y + '년 ' + dt.m + '월 ' + dt.d + '일 (' + WEEK[wd] + ')';
  }

  function ganjiBlock(t) {
    return '<div class="ganji">'
      + '<div class="gz-box el-' + t.stemElemClass + '">'
      + '<span class="gz-han">' + t.stemHanja + '</span>'
      + '<span class="gz-kr">' + t.stemKr + '</span>'
      + '<span class="gz-el">' + t.stemElemHanja + ' · ' + t.stemElemKr + '</span>'
      + '</div>'
      + '<div class="gz-box el-' + t.branchElemClass + '">'
      + '<span class="gz-han">' + t.branchHanja + '</span>'
      + '<span class="gz-kr">' + t.branchKr + '</span>'
      + '<span class="gz-el">' + t.branchElemHanja + ' · ' + t.branchElemKr + '</span>'
      + '</div>'
      + '<div class="gz-side">'
      + '<p class="gz-name">' + t.ganji + '(' + t.hanja + ')일</p>'
      + '<p class="gz-flow">' + esc(TF.elemFlow(t.stemElem, t.branchElem)) + '</p>'
      + '</div></div>';
  }

  function relChips(relList) {
    if (!relList.length) return '';
    return '<div class="rel-chips">' + relList.map(function (r) {
      var pal = TF.PALACE[r.palace] || { name: '', sub: '' };
      return '<span class="rel-chip ' + (r.good ? 'is-good' : 'is-bad') + '">'
        + '<b>' + esc(r.label) + '</b>'
        + '<i>' + esc(pal.name) + (r.groupName ? ' · ' + esc(r.groupName) : '') + '</i>'
        + '</span>';
    }).join('') + '</div>';
  }

  function whoSelect(active, list) {
    if (!list.length) return '';
    var opts = list.map(function (p, i) {
      var sel = active && ((p.id && p.id === active.id) || (!p.id && !active.id && sameBirth(p, active)));
      return '<option value="' + i + '"' + (sel ? ' selected' : '') + '>'
        + esc(p.name || '이름 없음') + ' · ' + esc(p.relationship || (p.source === 'local' ? '이 브라우저' : '본인')) + '</option>';
    }).join('');
    return '<label class="tf-picker"><span>기준 명식</span>'
      + '<select id="tf-who">' + opts + '</select></label>';
  }

  function candidates() {
    var list = state.profiles.slice();
    var loc = localProfile();
    if (loc && !list.some(function (p) { return sameBirth(p, loc); })) list.push(loc);
    return list;
  }

  function renderToday() {
    if (!todayBody) return;
    var today = kstToday();
    var t = TF.iljinOf(today);
    var list = candidates();
    var active = pickActive();
    if (active && active.id) {
      var found = null;
      state.profiles.forEach(function (p) { if (p.id === active.id) found = p; });
      active = found;
    }
    state.active = active;

    var h = '<article class="today-paper">';
    h += '<header class="tf-head">'
      + '<p class="tf-kicker">오늘의 기운 · 한국 표준시 기준</p>'
      + '<h2 class="tf-date">' + dateLong(today) + '</h2>'
      + '</header>';
    h += ganjiBlock(t);

    if (active) {
      var sj = TF.computeFromProfile(active);
      var a = TF.analyze(sj, t);
      var lvClass = 'lv-' + a.level;
      h += '<div class="tf-who-row">'
        + '<p class="tf-who"><b>' + esc(active.name || '이름 없음') + '</b> '
        + '<span class="tf-rel">' + esc(active.relationship || (active.source === 'local' ? '이 브라우저' : '본인')) + '</span>'
        + '<span class="tf-birth">' + esc(fmtBirth(active)) + '</span></p>'
        + whoSelect(active, list)
        + '</div>';

      h += '<div class="tf-summary ' + lvClass + '">'
        + '<span class="tfs-badge">' + a.levelLabel + '</span>'
        + '<p class="tfs-title">' + a.levelTitle + '</p>'
        + '<p class="tfs-tg">오늘 천간 <b>' + t.stemKr + '(' + t.stemHanja + ')</b>은 일간 '
        + S.STEMS[sj.dayStem] + '(' + S.ST_HANJA[sj.dayStem] + ')에게 <b>' + a.stemTg + '</b> — ' + a.stemTgGroup + '의 기운입니다.</p>'
        + '</div>';

      h += '<div class="tf-cards">'
        + tfCard('오늘의 총운', a.cards.summary, 'sum')
        + tfCard('재물 · 일', a.cards.work, 'work')
        + tfCard('대인관계', a.cards.people, 'people')
        + '</div>';
      h += '<div class="tf-action"><p class="tfa-kicker">오늘의 한 줄 행동</p><p class="tfa-text">' + a.cards.action + '</p></div>';

      h += '<section class="tf-sec"><p class="tf-sec-kicker">명식과 오늘 일진의 상호작용</p>';
      h += '<p class="tf-sec-lead">오늘 지지 <b>' + t.branchKr + '(' + t.branchHanja + ')</b>가 내 사주 네 자리와 어떻게 만나는지 봤습니다.</p>';
      var any = false;
      TF.PALACE_ORDER.forEach(function (pal) {
        var arr = a.relsByPalace[pal] || [];
        if (!arr.length) return;
        any = true;
        h += '<div class="rel-row"><p class="rr-pal">' + TF.PALACE[pal].name + ' '
          + '<span>' + TF.PALACE[pal].sub + '</span></p>' + relChips(arr) + '</div>';
      });
      if (!any) h += '<p class="tf-none">오늘 일진과 내 일지·월지·년지 사이에는 합·충·형·파·해가 없습니다. 잔잔하게 흐르는 하루입니다.</p>';
      h += '<p class="tf-yong">' + esc(a.yongLineText) + '</p>';
      h += '</section>';

      h += '<div class="tf-acts">'
        + '<button type="button" class="btn btn-primary" id="tf-open-saju">이 명식 사주 풀이 보기</button>'
        + '<button type="button" class="btn btn-example" id="tf-open-vault">내 보관함 보기</button>'
        + '</div>';
      h += '<p class="tf-foot">오늘의 운세는 만세력 계산과 명리 상호작용 규칙으로 만든 안내입니다. 미래를 확정하지 않고, 결정은 본인이 합니다.</p>';
    } else {
      var ov = TF.overview(t);
      h += '<div class="tf-empty card">'
        + '<h3 class="tfe-title">내 명식을 넣으면 오늘이 더 정확해집니다</h3>'
        + '<p class="tfe-desc">위 일진만으로도 오늘의 결은 보입니다. 생년월일을 넣으면 오늘 천간이 내 일간에 어떤 십성으로 닿는지, 오늘 지지가 내 일지·월지와 합·충으로 얽히는지까지 계산합니다.</p>'
        + '<div class="tf-acts">'
        + '<button type="button" class="btn btn-primary" id="tf-goto-form">내 생년월일로 보기</button>'
        + '<button type="button" class="btn btn-example" id="tf-login">로그인해서 보관함 만들기</button>'
        + '</div></div>';

      var exP = { name: '예시', cal: 'solar', y: 1992, m: 5, d: 14, time: 5, gender: '', relationship: '예시' };
      var exSj = TF.computeFromProfile(exP);
      var exA = TF.analyze(exSj, t);
      h += '<section class="tf-sec tf-example">'
        + '<p class="tf-sec-kicker">예시 명식으로 보면</p>'
        + '<p class="tf-sec-lead">양력 1992년 5월 14일 사시(예시) · 일주 '
        + S.STEMS[exSj.pillars.day.stem] + S.BRANCHES[exSj.pillars.day.branch] + '</p>'
        + '<div class="tf-cards">' + tfCard('오늘의 총운', exA.cards.summary, 'sum') + '</div>'
        + '<p class="tf-yong">' + esc(exA.yongLineText) + '</p>'
        + '</section>';
    }

    h += '<p class="tf-overview">' + esc(TF.overview(t).stemLine) + '</p>';
    h += '</article>';

    todayBody.innerHTML = h;
    bindTodayEvents(list, active);
  }

  function tfCard(title, body, kind) {
    return '<section class="tf-card tf-card-' + kind + '"><h3>' + title + '</h3><p>' + body + '</p></section>';
  }

  function bindTodayEvents(list, active) {
    var sel = $('#tf-who');
    if (sel) sel.addEventListener('change', function () {
      var p = list[+sel.value];
      if (!p) return;
      state.active = p;
      storeActive(p);
      renderToday();
    });
    var g = $('#tf-goto-form');
    if (g) g.addEventListener('click', function () { setView('saju'); });
    var lg = $('#tf-login');
    if (lg) lg.addEventListener('click', function () { openAuth('login'); });
    var os = $('#tf-open-saju');
    if (os) os.addEventListener('click', function () { if (active) openProfileInSaju(active); });
    var ov = $('#tf-open-vault');
    if (ov) ov.addEventListener('click', function () { setView('vault'); });
  }

  /* ───────── 사주 풀이 결과 위의 "보관함에 저장" 바 ───────── */
  var resultEl = $('#result');
  var formEl = $('#teaser');

  function currentFormInput() {
    if (!formEl) return null;
    var y = ($('#f-year').value || '').replace(/[^0-9]/g, '');
    var m = ($('#f-month').value || '').replace(/[^0-9]/g, '');
    var d = ($('#f-day').value || '').replace(/[^0-9]/g, '');
    if (y.length !== 4 || !m || !d) return null;
    var gEl = formEl.querySelector('input[name="gender"]:checked');
    var cEl = formEl.querySelector('input[name="cal"]:checked');
    return {
      name: ($('#f-name').value || '').trim().slice(0, 20),
      gender: gEl ? gEl.value : '',
      cal: cEl ? cEl.value : 'solar',
      y: +y, m: +m, d: +d,
      time: +($('#f-time').value || -1)
    };
  }

  function removeSaveBar() {
    var bar = document.getElementById('save-cloud');
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
  }

  var syncing = false;
  function syncSaveBar() {
    if (syncing) return;
    if (!resultEl || resultEl.hidden) { removeSaveBar(); return; }
    var user = currentUser();
    var inp = currentFormInput();
    if (!user || !inp) { removeSaveBar(); return; }
    var dup = state.profiles.some(function (p) { return samePerson(p, inp); });
    var bar = document.getElementById('save-cloud');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'save-cloud';
      bar.className = 'save-cloud';
      resultEl.insertBefore(bar, resultEl.firstChild);
    }
    if (bar.getAttribute('data-for') === JSON.stringify([inp]) + dup) return;
    bar.setAttribute('data-for', JSON.stringify([inp]) + dup);
    bar.innerHTML = '<span class="sc-txt"><b>' + esc(inp.name || '이름 없음') + '</b> · ' + esc(fmtBirth(inp))
      + ' — ' + (user.email || '내 계정') + '</span>'
      + (dup
        ? '<span class="sc-done">보관함에 있음</span>'
        : '<button type="button" class="pf-btn pf-btn-main" id="sc-save">내 보관함에 저장</button>');
    var btn = document.getElementById('sc-save');
    if (btn) btn.addEventListener('click', function () {
      btn.disabled = true;
      btn.textContent = '저장 중…';
      saveProfileToVault({ name: inp.name, gender: inp.gender, cal: inp.cal, y: inp.y, m: inp.m, d: inp.d, time: inp.time, relationship: '본인' })
        .then(function () {
          renderVault(); renderTodayIfShown();
          syncSaveBar();
        }, function (err) {
          btn.disabled = false;
          btn.textContent = '다시 저장';
          bar.setAttribute('data-for', '');
          var t = document.createElement('span');
          t.className = 'sc-err';
          t.textContent = (err && err.message) || '저장하지 못했습니다.';
          bar.appendChild(t);
        });
    });
  }

  /* 저장 확인 모달에서 「저장하고 보기」를 누르면, 로그인 상태일 때는 클라우드 보관함에도 함께 저장합니다 */
  function cloudSaveCurrentIfNew() {
    var user = currentUser();
    if (!user || !state.db) return;
    var inp = currentFormInput();
    if (!inp) return;
    if (state.profiles.some(function (p) { return samePerson(p, inp); })) return;
    saveProfileToVault({ name: inp.name, gender: inp.gender, cal: inp.cal, y: inp.y, m: inp.m, d: inp.d, time: inp.time, relationship: '본인' })
      .then(function () { renderVault(); renderTodayIfShown(); syncSaveBar(); },
        function () { /* 로컬 저장은 이미 끝났으므로 조용히 넘어갑니다 */ });
  }
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#sm-save') : null;
    if (t) setTimeout(cloudSaveCurrentIfNew, 260);
  }, true);

  if (resultEl && window.MutationObserver) {
    var mo = new MutationObserver(function (muts) {      if (syncing) return;
      syncing = true;
      setTimeout(function () {
        syncing = false;
        syncSaveBar();
      }, 30);
    });
    mo.observe(resultEl, { childList: true, attributes: true, attributeFilter: ['hidden'] });
  }

  /* ───────── 초기화 ───────── */
  function bindNav() {
    $$('.nav-tab').forEach(function (b) {
      b.addEventListener('click', function () { setView(b.getAttribute('data-view'), { smooth: true }); });
    });
    var brand = $('#brand-link');
    if (brand) brand.addEventListener('click', function (e) {
      e.preventDefault();
      setView('saju');
    });
  }

  function init() {
    bindNav();
    var hash = (location.hash || '').replace('#', '');
    if (VIEWS.indexOf(hash) >= 0) setView(hash, { noHash: true });

    var db = initDb();
    if (!db) {
      state.loaded = true;
      state.error = '로그인 서버를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.';
      updateAuthUI();
      renderVault();
      return;
    }
    db.auth.onAuthStateChange(function (event, session) {
      state.session = session || null;
      updateAuthUI();
      if (session) {
        loadProfiles().then(function () {
          state.active = pickActive();
          renderVault(); renderTodayIfShown(); syncSaveBar();
        });
      } else {
        state.profiles = [];
        state.active = localProfile();
        renderVault(); renderTodayIfShown(); syncSaveBar();
      }
    });
    db.auth.getSession().then(function (res) {
      state.session = (res && res.data && res.data.session) || null;
      if (!state.session) {
        updateAuthUI();
        state.active = localProfile();
        renderVault();
        return;
      }
      /* 저장된 세션이 실제로 유효한 계정인지 확인합니다(계정 삭제·차단·만료 대비) */
      return db.auth.getUser().then(function (u) {
        if (!u || u.error || !u.data || !u.data.user) {
          state.error = null;
          dropSession();
          renderVault();
          renderTodayIfShown();
          return;
        }
        state.session = { user: u.data.user };
        updateAuthUI();
        return loadProfiles().then(function () {
          state.active = pickActive();
          storeActive(state.active);
          renderVault(); renderTodayIfShown(); syncSaveBar();
        });
      }, function () {
        dropSession();
        renderVault();
      });
    }, function () {
      updateAuthUI();
      renderVault();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
