/* ============================================================
   팩폭사주 무료 맛보기 — 화면 로직 (2026 리뉴얼)
   · 저장 여부 확인 모달 → 4주 컬러 카드 → 5단 해설 → 2027 월운
   ============================================================ */
(function () {
  'use strict';

  /* 실제 발송본 PDF를 캡처한 이미지. 이름·생년월일시는 이미지 자체에서 가림 처리되어 있습니다. */
  var PREVIEW_IMAGES = {
    0: 'assets/preview-1.jpg?v=20261218k',
    1: 'assets/preview-2.jpg?v=20261218k',
    2: 'assets/preview-3.jpg?v=20261218k'
  };
  var PREVIEW_SIZE = { 0: [900, 1275], 1: [900, 1275], 2: [900, 845] };
  var PREVIEW_CAPS = {
    0: '실제 분석지 94쪽 · 재물 파트 p.36',
    1: '실제 분석지 94쪽 · 월별 운세 p.60',
    2: '자미두수 정밀 분석지 45쪽 · 명반 p.5'
  };

  var ORDER = {
    newyear: 'https://app.sajufactory.com/b/pakpok/order?p=newyear',
    premium: 'https://app.sajufactory.com/b/pakpok/order?p=premium',
    wealth: 'https://app.sajufactory.com/b/pakpok/order?p=wealth',
    ziwei: 'https://app.sajufactory.com/b/pakpok/order?p=ziwei',
    compatibility: 'https://app.sajufactory.com/b/pakpok/order?p=compatibility',
    qna: 'https://app.sajufactory.com/b/pakpok/order?p=qna',
    all: 'https://app.sajufactory.com/b/pakpok'
  };

  var LANDING_URL = 'https://somahwang-ux.github.io/pakpoksaju/';
  var STORE_KEY = 'pakpok.birth.v1';

  /* 넣기 전에 예시 먼저 보기 — 가상의 예시(양력 1992-05-14, 사시) */
  var EXAMPLE_INPUT = { name: '', gender: '', cal: 'solar', y: 1992, m: 5, d: 14, time: 5 };

  var S = window.Saju, C = window.CONTENT, R = window.READING;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  var ELEM_CLASS = ['mok', 'hwa', 'to', 'geum', 'su'];
  var ELEM_YINYANG = ['양목(陽木)', '음목(陰木)', '양화(陽火)', '음화(陰火)', '양토(陽土)',
    '음토(陰土)', '양금(陽金)', '음금(陰金)', '양수(陽水)', '음수(陰水)'];

  var form = $('#teaser');
  var errEl = $('#form-error');
  var resultEl = $('#result');
  var sticky = $('#sticky');
  var stickyTxt = $('#sticky-txt');
  var stickyBtn = $('#sticky-btn');
  var yEl = $('#f-year');
  var mEl = $('#f-month');
  var dEl = $('#f-day');
  var dateGroup = $('#f-date-group');
  var dateEls = [yEl, mEl, dEl];
  var dateLabel = $('#f-date-label');
  var dateHint = $('#f-date-hint');

  var savedBar = $('#saved-bar');
  var savedSummary = $('#saved-summary');
  var savedView = $('#saved-view');
  var savedEdit = $('#saved-edit');
  var savedClear = $('#saved-clear');
  var btnExample = $('#btn-example');

  var modal = $('#save-modal');
  var modalWho = $('#sm-who');
  var modalSave = $('#sm-save');
  var modalNoSave = $('#sm-nosave');
  var pendingInput = null;

  var lastView = null;

  /* 받침에 맞춰 조사를 고릅니다: 화 → 를, 목 → 을 */
  function jpart(word, kind) {
    var w = String(word || '');
    var code = w.charCodeAt(w.length - 1);
    var final = (code - 0xAC00) % 28 !== 0;
    if (kind === 'eul') return final ? '을' : '를';
    if (kind === 'i') return final ? '이' : '가';
    if (kind === 'eun') return final ? '은' : '는';
    return final ? '과' : '와';
  }

  /* 한국 표준시 기준 오늘 */
  function kstToday() {
    var parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date()).split('-');
    return { y: +parts[0], m: +parts[1], d: +parts[2] };
  }

  var today = kstToday();
  var todayIljin = S.todayIljin(today);

  /* ───────── 생년월일 기준(양력·음력·음력 윤달) ───────── */
  var CAL_LABEL = {
    solar: '양력 생년월일',
    lunar: '음력 생년월일',
    'lunar-leap': '음력 생년월일 (윤달)'
  };
  var CAL_HINT = {
    solar: '음력 생일이면 위에서 음력을 고르면 양력으로 바꿔 계산합니다.',
    lunar: '1900~2050년 음력을 지원합니다. 윤달이 낀 해는 음력(윤달)을 골라 주세요.',
    'lunar-leap': '그 해에 그 달의 윤달이 없으면 안내해 드립니다.'
  };

  function calValue() {
    var el = form.querySelector('input[name="cal"]:checked');
    return el ? el.value : 'solar';
  }

  /* ───────── 출생 정보 로컬 저장(localStorage) ───────── */
  function normalizeSaved(o) {
    if (!o || typeof o !== 'object') return null;
    var y = +o.y, m = +o.m, d = +o.d, t = +o.time;
    if (!(y >= 1900 && y <= 2040) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
    if (['solar', 'lunar', 'lunar-leap'].indexOf(o.cal) < 0) return null;
    if (!(t >= -1 && t <= 11)) t = -1;
    return {
      name: String(o.name || '').slice(0, 20),
      gender: (o.gender === 'f' || o.gender === 'm') ? o.gender : '',
      cal: o.cal, y: y, m: m, d: d, time: t
    };
  }

  function loadSaved() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      return normalizeSaved(JSON.parse(raw));
    } catch (err) { return null; }
  }
  function saveRecord(inp) {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(normalizeSaved(inp))); } catch (err) {}
  }
  function clearSaved() {
    try { window.localStorage.removeItem(STORE_KEY); } catch (err) {}
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function formatSavedSummary(inp) {
    var calTxt = inp.cal === 'lunar' ? '음력 ' : (inp.cal === 'lunar-leap' ? '음력(윤달) ' : '양력 ');
    var s = calTxt + inp.y + '.' + pad2(inp.m) + '.' + pad2(inp.d);
    if (inp.time >= 0) s += ' · ' + S.BRANCHES[inp.time] + '시';
    return s;
  }

  function sameInput(a, b) {
    return a && b && +a.y === +b.y && +a.m === +b.m && +a.d === +b.d
      && +a.time === +b.time && a.cal === b.cal && (a.name || '') === (b.name || '');
  }

  function refreshSavedBar() {
    var saved = loadSaved();
    if (!saved) { savedBar.hidden = true; return; }
    savedSummary.textContent = formatSavedSummary(saved);
    savedBar.hidden = false;
  }

  function applyInputToForm(inp) {
    $('#f-name').value = inp.name || '';
    Array.prototype.forEach.call(form.querySelectorAll('input[name="gender"]'), function (r) {
      r.checked = (r.value === inp.gender);
    });
    Array.prototype.forEach.call(form.querySelectorAll('input[name="cal"]'), function (r) {
      r.checked = (r.value === inp.cal);
    });
    yEl.value = String(inp.y);
    mEl.value = pad2(inp.m);
    dEl.value = pad2(inp.d);
    $('#f-time').value = String(inp.time);
    syncDateUI();
  }

  function resetForm() {
    $('#f-name').value = '';
    Array.prototype.forEach.call(form.querySelectorAll('input[name="gender"]'), function (r) { r.checked = false; });
    Array.prototype.forEach.call(form.querySelectorAll('input[name="cal"]'), function (r) { r.checked = (r.value === 'solar'); });
    yEl.value = '';
    mEl.value = '';
    dEl.value = '';
    $('#f-time').value = '-1';
    errEl.hidden = true;
    syncDateUI();
  }

  function resetSticky() {
    stickyTxt.textContent = '30초면 무료로 보여 드립니다';
    stickyBtn.textContent = '무료 맛보기';
    stickyBtn.href = '#top';
    stickyBtn.removeAttribute('target');
    stickyBtn.removeAttribute('rel');
  }

  savedView.addEventListener('click', function () {
    var saved = loadSaved();
    if (!saved) { refreshSavedBar(); return; }
    applyInputToForm(saved);
    runInput(saved, { example: false, save: false, scroll: true });
  });

  savedEdit.addEventListener('click', function () {
    yEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(function () { focusField(yEl); try { yEl.select(); } catch (err) {} }, 260);
  });

  savedClear.addEventListener('click', function () {
    clearSaved();
    resetForm();
    refreshSavedBar();
    resultEl.hidden = true;
    resultEl.innerHTML = '';
    lastView = null;
    resetSticky();
    sticky.classList.remove('show');
  });

  /* ───────── 생년월일 — 연 · 월 · 일 세 칸 직접 입력 ───────── */
  function num(el) { return String(el.value || '').replace(/[^0-9]/g, ''); }

  function focusField(el) {
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    try { var L = el.value.length; el.setSelectionRange(L, L); } catch (e) {}
  }

  function readDate() {
    var y = num(yEl), m = num(mEl), d = num(dEl);
    if (y.length !== 4 || !m || !d) return null;
    return { y: +y, m: +m, d: +d };
  }

  function validYmd(dt) {
    var chk = new Date(Date.UTC(dt.y, dt.m - 1, dt.d));
    return chk.getUTCFullYear() === dt.y && chk.getUTCMonth() === dt.m - 1 && chk.getUTCDate() === dt.d;
  }

  function dateProblem(dt, cal) {
    if (dt.y < 1900 || dt.y > 2040) return '1900년부터 2040년 사이로 넣어 주세요.';
    if (dt.m < 1 || dt.m > 12) return '달은 1~12 사이 숫자로 넣어 주세요.';
    if (dt.d < 1) return '날은 1부터 넣어 주세요.';
    if (cal === 'solar') {
      if (dt.d > 31) return '날은 31일까지만 있습니다.';
      if (!validYmd(dt)) return '그 달에 없는 날짜입니다. 생년월일을 다시 확인해 주세요.';
    } else if (dt.d > 30) {
      return '음력은 그 달의 29일이나 30일까지만 있습니다.';
    }
    return '';
  }

  function missingMsg(raw) {
    if (raw.y.length !== 4) { focusField(yEl); return '태어난 해를 네 자리 숫자로 넣어 주세요. (예: 1974)'; }
    if (!raw.m) { focusField(mEl); return '태어난 달을 넣어 주세요.'; }
    focusField(dEl);
    return '태어난 날을 넣어 주세요.';
  }

  function autoAdvance(el, v) {
    if (el === yEl) { if (v.length === 4) focusField(mEl); return; }
    if (el === mEl) { if (v.length === 2 || (v.length === 1 && +v >= 2)) focusField(dEl); }
  }

  function distribute(text) {
    var dg = String(text || '').replace(/[^0-9]/g, '');
    if (dg.length < 8) return false;
    yEl.value = dg.slice(0, 4);
    mEl.value = dg.slice(4, 6);
    dEl.value = dg.slice(6, 8);
    return true;
  }

  dateEls.forEach(function (el, i) {
    el.addEventListener('input', function () {
      var max = el === yEl ? 4 : 2;
      var v = num(el);
      if (v.length > max) v = v.slice(0, max);
      if (v !== el.value) el.value = v;
      syncDateUI();
      autoAdvance(el, v);
    });
    el.addEventListener('change', syncDateUI);
    el.addEventListener('focus', function () { try { el.select(); } catch (err) {} });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Backspace' && el.value === '' && i > 0) {
        e.preventDefault();
        var prev = dateEls[i - 1];
        prev.focus();
        try { var L = prev.value.length; prev.setSelectionRange(L, L); } catch (err) {}
        syncDateUI();
      }
    });
  });

  dateGroup.addEventListener('paste', function (e) {
    var cd = e.clipboardData || window.clipboardData;
    if (!cd) return;
    if (distribute(cd.getData('text'))) {
      e.preventDefault();
      focusField(dEl);
      syncDateUI();
    }
  });

  function isoDate(o) { return o.y + '-' + pad2(o.m) + '-' + pad2(o.d); }

  function solarFrom(dt, cal) {
    if (cal === 'solar') return { ok: true, y: dt.y, m: dt.m, d: dt.d };
    if (!window.Lunar) return { ok: false, error: 'nofile' };
    return window.Lunar.toSolar(dt.y, dt.m, dt.d, cal === 'lunar-leap');
  }

  function calError(r, dt, cal) {
    if (r.error === 'noLeap') {
      return dt.y + '년에는 윤' + (cal === 'lunar-leap' ? dt.m : '') + '월이 없습니다. '
        + (r.leapMonth ? '이 해의 윤달은 윤' + r.leapMonth + '월입니다. ' : '')
        + '평달로 다시 넣어 주세요.';
    }
    if (r.error === 'noDay') return '음력 ' + dt.y + '년 ' + dt.m + '월은 ' + r.days + '일까지입니다. 날짜를 다시 확인해 주세요.';
    if (r.error === 'range') return '음력 변환은 1900년부터 2050년까지 지원합니다. 생년월일을 확인해 주세요.';
    if (r.error === 'nofile') return '음력 변환을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.';
    return '음력 날짜를 다시 확인해 주세요.';
  }

  function syncDateUI() {
    var cal = calValue();
    if (errEl && !errEl.hidden) errEl.hidden = true;
    dateLabel.textContent = CAL_LABEL[cal] || CAL_LABEL.solar;
    var text = CAL_HINT[cal] || CAL_HINT.solar;
    var bad = false;
    var dt = readDate();
    if (dt) {
      var prob = dateProblem(dt, cal);
      if (prob) { text = prob; bad = true; }
      else if (cal !== 'solar') {
        var r = solarFrom(dt, cal);
        if (!r.ok) { text = calError(r, dt, cal); bad = true; }
        else if (r.y > 2040) {
          text = '음력 ' + isoDate(dt) + (cal === 'lunar-leap' ? '(윤달)' : '') + ' → 양력 ' + isoDate(r)
            + '년이라 지금은 계산할 수 없습니다. 2040년까지의 생일만 지원합니다.';
          bad = true;
        } else {
          text = '음력 ' + isoDate(dt) + (cal === 'lunar-leap' ? '(윤달)' : '') + ' → 양력 ' + isoDate(r) + '로 계산합니다.';
        }
      }
    }
    if (dateHint.textContent !== text) dateHint.textContent = text;
    dateGroup.classList.toggle('is-bad', bad);
  }

  Array.prototype.forEach.call(form.querySelectorAll('input[name="cal"]'), function (el) {
    el.addEventListener('change', syncDateUI);
  });
  syncDateUI();

  /* ───────── 입력값 계산 ───────── */
  function validateInput(raw) {
    var ys = String(raw.y == null ? '' : raw.y).replace(/[^0-9]/g, '');
    var ms = String(raw.m == null ? '' : raw.m).replace(/[^0-9]/g, '');
    var ds = String(raw.d == null ? '' : raw.d).replace(/[^0-9]/g, '');
    if (ys.length !== 4) return { ok: false, msg: '태어난 해를 네 자리 숫자로 넣어 주세요. (예: 1974)', focus: yEl };
    if (!ms) return { ok: false, msg: '태어난 달을 넣어 주세요.', focus: mEl };
    if (!ds) return { ok: false, msg: '태어난 날을 넣어 주세요.', focus: dEl };

    var y = +ys, m = +ms, d = +ds;
    var cal = raw.cal || 'solar';
    if (y < 1900 || y > 2040) return { ok: false, msg: '1900년부터 2040년 사이의 생년월일을 넣어 주세요.', focus: yEl };
    if (m < 1 || m > 12) return { ok: false, msg: '달은 1~12 사이 숫자로 넣어 주세요.', focus: mEl };
    if (d < 1 || d > 31) return { ok: false, msg: '날은 1~31 사이 숫자로 넣어 주세요.', focus: dEl };
    if (cal === 'solar') {
      if (!validYmd({ y: y, m: m, d: d })) return { ok: false, msg: '없는 날짜입니다. 생년월일을 다시 확인해 주세요.', focus: dEl };
    } else if (d > 30) {
      return { ok: false, msg: '음력은 그 달의 29일이나 30일까지만 있습니다. 날짜를 다시 확인해 주세요.', focus: dEl };
    }

    var conv = null, yy = y, mm = m, dd = d;
    if (cal !== 'solar') {
      var r = solarFrom({ y: y, m: m, d: d }, cal);
      if (!r.ok) return { ok: false, msg: calError(r, { y: y, m: m, d: d }, cal), focus: dEl };
      if (r.y > 2040) {
        return { ok: false, msg: '음력 ' + isoDate({ y: y, m: m, d: d }) + '는 양력 ' + r.y + '년이라 지금은 계산할 수 없습니다. 2040년까지의 생일만 지원합니다.', focus: dEl };
      }
      conv = { lunar: { y: y, m: m, d: d, isLeap: cal === 'lunar-leap' }, solar: { y: r.y, m: r.m, d: r.d } };
      yy = r.y; mm = r.m; dd = r.d;
    }

    var siIndex = parseInt(raw.time, 10);
    if (isNaN(siIndex) || siIndex < -1 || siIndex > 11) siIndex = -1;

    var saju;
    try { saju = S.compute(yy, mm, dd, siIndex); }
    catch (err) { return { ok: false, msg: '계산 중 문제가 생겼습니다. 날짜를 다시 확인해 주세요.', focus: null }; }
    return { ok: true, saju: saju, conv: conv };
  }

  function scrollToResult() {
    resultEl.hidden = false;
    var head = document.querySelector('.top');
    var gap = (head ? head.offsetHeight : 0) + 10;
    var top = resultEl.getBoundingClientRect().top + window.pageYOffset - gap;
    window.scrollTo({ top: top, behavior: 'smooth' });
  }

  function afterResult() {
    stickyTxt.textContent = '여기까지가 무료 맛보기입니다';
    stickyBtn.textContent = '100쪽 전체 보기';
    stickyBtn.href = ORDER.premium;
    stickyBtn.target = '_blank';
    stickyBtn.rel = 'noopener';
  }

  function runInput(inp, opts) {
    opts = opts || {};
    var res = validateInput(inp);
    if (!res.ok) {
      if (!opts.example) fail(res.msg, res.focus);
      return false;
    }
    if (!opts.example) errEl.hidden = true;

    var isEx = !!opts.example;
    var name = isEx ? '' : String(inp.name || '').trim().slice(0, 20);
    var gender = isEx ? '' : (inp.gender || '');

    lastView = { sj: res.saju, name: name, gender: gender, example: isEx, conv: res.conv };
    render(res.saju, name, gender, res.conv, { example: isEx });

    resultEl.hidden = false;
    if (opts.scroll !== false) scrollToResult();
    afterResult();

    if (!isEx && opts.save !== false) {
      saveRecord({ name: name, gender: gender, cal: inp.cal || 'solar', y: +inp.y, m: +inp.m, d: +inp.d, time: +inp.time });
      refreshSavedBar();
    }
    return true;
  }

  function fail(msg, focusEl) {
    errEl.textContent = msg;
    errEl.hidden = false;
    if (focusEl) focusField(focusEl);
    return false;
  }

  /* ───────── 저장 확인 모달 ───────── */
  function openModal(input) {
    pendingInput = input;
    var nm = (input.name || '').trim() || '이름 없음';
    modalWho.textContent = nm + ' 님 · ' + formatSavedSummary({
      cal: input.cal, y: +input.y, m: +input.m, d: +input.d, time: +input.time
    });
    modal.hidden = false;
    document.body.classList.add('modal-open');
    setTimeout(function () { try { modalSave.focus(); } catch (e) {} }, 30);
  }
  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove('modal-open');
    pendingInput = null;
  }

  modalSave.addEventListener('click', function () {
    var input = pendingInput;
    closeModal();
    if (input) runInput(input, { example: false, save: true, scroll: true });
  });
  modalNoSave.addEventListener('click', function () {
    var input = pendingInput;
    closeModal();
    if (input) runInput(input, { example: false, save: false, scroll: true });
  });
  modal.addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) { closeModal(); return; }
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', function (e) {
    if (!modal.hidden && e.key === 'Escape') closeModal();
  });

  /* ───────── 폼 제출 ───────── */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errEl.hidden = true;

    var raw = { y: num(yEl), m: num(mEl), d: num(dEl) };
    if (raw.y.length !== 4 || !raw.m || !raw.d) return fail(missingMsg(raw), null);

    var genderInput = form.querySelector('input[name="gender"]:checked');
    var input = {
      name: ($('#f-name').value || '').trim().slice(0, 20),
      gender: genderInput ? genderInput.value : '',
      cal: calValue(),
      y: raw.y, m: raw.m, d: raw.d,
      time: $('#f-time').value
    };

    var res = validateInput(input);
    if (!res.ok) return fail(res.msg, res.focus);

    var saved = loadSaved();
    if (saved && sameInput(saved, { name: input.name, cal: input.cal, y: +input.y, m: +input.m, d: +input.d, time: +input.time })) {
      runInput(input, { example: false, save: true, scroll: true });
      return;
    }
    openModal(input);
  });

  /* ───────── 예시로 먼저 보기 ───────── */
  btnExample.addEventListener('click', function () {
    errEl.hidden = true;
    runInput(EXAMPLE_INPUT, { example: true, save: false, scroll: true });
  });

  function switchToMine() {
    var saved = loadSaved();
    if (saved) {
      applyInputToForm(saved);
      runInput(saved, { example: false, save: false, scroll: true });
      return;
    }
    document.getElementById('top').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(function () { focusField(yEl); try { yEl.select(); } catch (err) {} }, 480);
  }

  /* ───────── 그림 — 일간 물상 SVG ───────── */
  var ART = {
    0: '<path d="M46 94V50"/><path d="M46 62c1-15 12-25 26-25-3 15-13 25-26 25Z"/><path d="M46 70c-1-14-11-23-23-23 2 14 11 23 23 23Z"/><path d="M46 48c1-11 9-19 20-19-2 12-9 19-20 19Z"/><path d="M28 96h36"/>',
    1: '<path d="M34 94c14-2 24-10 24-22 0-9-7-13-13-10"/><path d="M58 72c8-2 14 3 14 10 0 6-5 10-11 10"/><path d="M44 54c0-8 6-14 14-14"/><path d="M40 34c-4 6-4 12 0 18"/>',
    2: '<circle cx="46" cy="52" r="17"/><path d="M46 24v-8M46 96v-8M74 52h8M10 52h8M66 32l6-6M20 78l6-6M66 72l6 6M20 26l6 6"/>',
    3: '<path d="M46 22c8 10 12 17 12 24a12 12 0 0 1-24 0c0-7 4-14 12-24Z"/><path d="M38 66h16v20H38z"/><path d="M30 92h32"/>',
    4: '<path d="M14 90 40 42l14 22 8-12 16 38Z"/><path d="M40 42l-6 12h12Z"/><path d="M66 26h16"/>',
    5: '<path d="M14 72h64"/><path d="M22 82c8-6 16-6 24 0s16 6 24 0"/><path d="M46 72V54"/><path d="M46 58c0-7 5-12 12-12-1 7-5 12-12 12Z"/><path d="M46 64c0-7-5-12-12-12 1 7 5 12 12 12Z"/>',
    6: '<path d="M30 34h32l-6 26H36Z"/><path d="M46 60v22"/><path d="M34 88h24"/><path d="M22 40l8 6M70 40l-8 6"/>',
    7: '<path d="M46 26l20 20-20 30-20-30Z"/><path d="M26 46h40M46 26v50"/><path d="M30 82h32"/>',
    8: '<path d="M14 60c8-6 16-6 24 0s16 6 24 0 14-6 18-2"/><path d="M14 74c8-6 16-6 24 0s16 6 24 0 14-6 18-2"/><path d="M62 26a8 8 0 1 1-1 15"/>',
    9: '<path d="M26 38h32a8 8 0 0 1 0 16H30a8 8 0 0 0 0 16h30"/><path d="M34 84h24"/><path d="M38 78v6M46 78v6M54 78v6"/>'
  };

  function stemArt(stem) {
    return '<svg class="dm-svg" viewBox="0 0 92 104" role="img" aria-label="' + C.stems[stem].image
      + ' 그림" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
      + (ART[stem] || '') + '</svg>';
  }

  /* ───────── 렌더 ───────── */
  function render(sj, name, gender, conv, opts) {
    opts = opts || {};
    var st = C.stems[sj.dayStem];
    var mo = C.months[sj.monthBranch];
    var cb = C.combo[sj.dayStem][sj.monthBranch];
    var p = sj.pillars;
    var y = sj.yong;
    var el = S.ELEMS;
    var han = S.ELEM_HANJA;
    var tg = sj.tg;

    var dayPillar = S.STEMS[p.day.stem] + S.BRANCHES[p.day.branch];
    var dayHanja = S.ST_HANJA[p.day.stem] + S.BR_HANJA[p.day.branch];

    /* 날짜 문구 */
    var dateTxt;
    if (conv) {
      dateTxt = '음력 ' + isoDate(conv.lunar) + (conv.lunar.isLeap ? '(윤달)' : '') + ' → 양력 ' + isoDate(conv.solar);
    } else {
      dateTxt = '양력 ' + sj.input.y + '.' + pad2(sj.input.m) + '.' + pad2(sj.input.d);
    }
    var wd = new Date(Date.UTC(sj.input.y, sj.input.m - 1, sj.input.d)).getUTCDay();
    dateTxt += ' (' + WEEK[wd] + ') · ' + (p.hour ? S.BRANCHES[p.hour.branch] + '시' : '태어난 시 모름');

    var h = '';

    /* 예시 안내 */
    if (opts.example) {
      h += '<div class="example-banner" role="status">'
        + '<span class="eb-tag">예시</span>'
        + '<span class="eb-txt">예시 풀이 보는 중 · 저장되지 않습니다</span>'
        + '<button type="button" class="eb-btn" id="example-switch">내 생년월일로 보기</button>'
        + '</div>';
    }

    h += '<article class="paper">';

    /* ── 머리말 ── */
    h += '<header class="paper-head">';
    h += '<p class="ph-kicker">기본 사주 풀이</p>';
    h += '<h2 class="ph-title">' + st.name + st.elem + '<span class="ph-han">('
      + st.hanja + S.ELEM_HANJA[['목', '화', '토', '금', '수'].indexOf(st.elem)] + ')</span> 일간</h2>';
    h += '<p class="ph-who">' + (name ? esc(name) + ' 님' : (opts.example ? '예시 사주' : '이름 없이 본 사주')) + ' <span class="ph-dot">·</span> ' + dateTxt + '</p>';
    h += '<p class="ph-src">' + today.y + '.' + today.m + '.' + today.d + ' ' + todayIljin + '일 기준 · '
      + sj.monthTerm + ' 절입 이후 ' + mo.name + '월(' + mo.season + ')</p>';
    h += '</header>';

    /* ── 4주 카드 ── */
    h += '<div class="saju-cards">';
    if (p.hour) {
      h += pillarCard('시주', p.hour.stem, p.hour.branch, tg.hour, false);
    } else {
      h += '<div class="sc is-unknown"><div class="sc-top"><span class="sc-lbl">시주</span></div>'
        + '<div class="sc-boxes"><div class="hbox is-empty"><span class="hbox-han">?</span></div>'
        + '<div class="hbox is-empty"><span class="hbox-han">?</span></div></div>'
        + '<p class="sc-note">시간 모름</p></div>';
    }
    h += pillarCard('일주', p.day.stem, p.day.branch, tg.day, true);
    h += pillarCard('월주', p.month.stem, p.month.branch, tg.month, false);
    h += pillarCard('년주', p.year.stem, p.year.branch, tg.year, false);
    h += '</div>';

    /* 카드 아래 한 줄 해석 */
    h += '<ul class="sc-legend">'
      + '<li><b>일주 ' + dayPillar + '</b> — 나와 배우자궁. 이 사주의 주인입니다.</li>'
      + '<li><b>월주 ' + S.STEMS[p.month.stem] + S.BRANCHES[p.month.branch] + '</b> — 사회궁. 일과 역할이 여기서 나옵니다.</li>'
      + '<li><b>연주 ' + S.STEMS[p.year.stem] + S.BRANCHES[p.year.branch] + '</b> — 조상·환경. 초년의 바탕입니다.</li>'
      + '</ul>';

    /* ── 계산 기준 ── */
    h += '<div class="calcbox">'
      + '<p class="cb-line"><span class="cb-check" aria-hidden="true">✓</span>'
      + '24절기·입춘 기준 세수 · KARI 음양력 테이블 · 한국 표준시 기준</p>'
      + '<button type="button" class="cb-toggle" id="cb-toggle" aria-expanded="false" aria-controls="cb-body">'
      + '내 만세력만 왜 다를까? 계산 기준 보기<span class="cb-caret" aria-hidden="true">▾</span></button>'
      + '<div class="cb-body" id="cb-body" hidden>';
    R.calc.items.forEach(function (it) {
      h += '<details class="cb-item"><summary>' + it.q + '</summary><p>' + it.a + '</p></details>';
    });
    h += '</div></div>';

    /* ── ① 일간 ── */
    var dm = R.dayMaster[sj.dayStem];
    h += '<section class="sec">';
    h += '<p class="sec-kicker">① 나의 일간</p>';
    h += '<div class="dm-card el-' + ELEM_CLASS[sj.dayElem] + '">';
    h += '<div class="dm-art">' + stemArt(sj.dayStem)
      + '<span class="dm-tag">물상 · ' + st.image + '</span>'
      + '<span class="dm-glyph">' + st.hanja + '</span></div>';
    h += '<div class="dm-body"><h3 class="dm-title">' + dm.title + '</h3>';
    h += '<p class="dm-meta">' + st.image + ' · ' + sj.strength + ' (일간 세력 ' + Math.round(sj.ratio * 100)
      + '%) · ' + mo.name + '월(' + mo.season + ') · 월령 ' + sj.monthState + '</p>';
    h += '<p class="dm-lead">' + dm.lead + '</p></div></div>';
    h += '<div class="prose">'
      + '<div class="para"><h4>타고난 힘</h4><p>' + st.strength + '</p></div>'
      + '<div class="para"><h4>발목을 잡는 맹점</h4><p>' + st.weakness + '</p></div>'
      + '</div>';
    h += '</section>';

    /* ── ② 일주 ── */
    h += '<section class="sec">';
    h += '<p class="sec-kicker">② 내 일주</p>';
    h += '<h3 class="sec-title">내 일주는 <em>' + dayPillar + '</em></h3>';
    h += '<p class="sec-lead">' + dayHanja + '. 일주는 원국에서 나를 가장 세게 누르는 한 글자입니다. 성격·배우자·몸의 결이 여기서 갈립니다.</p>';
    h += '<blockquote class="quote">' + R.ilju[sj.dayIdx] + '</blockquote>';
    var itg = R.iljiTg[tg.day.branch];
    h += '<div class="tg-box"><p class="tg-kicker">일지의 십성 · ' + tg.day.branch + '</p>'
      + '<h4 class="tg-title">' + itg.nick + '</h4><p>' + itg.body + '</p></div>';
    h += '</section>';

    /* ── ③ 월주 ── */
    h += '<section class="sec">';
    h += '<p class="sec-kicker">③ 월주로 읽는 일과 역할</p>';
    h += '<h3 class="sec-title">' + mo.name + '월(' + mo.hanja + ')에 태어난 사주 — ' + mo.season + '</h3>';
    h += '<p class="sec-lead">' + mo.scene + '입니다. 월주는 사회궁이라, 어떤 방식으로 일하고 어떤 역할을 맡는지가 여기서 나옵니다.</p>';
    h += '<div class="work-grid">'
      + '<div class="work-card"><p class="wk-lbl">일하는 방식 · 월간 ' + tg.month.stem + '</p><p>' + R.monthStem[tg.month.stem] + '</p></div>'
      + '<div class="work-card"><p class="wk-lbl">사회에서의 역할 · 월지 ' + tg.month.branch + '</p><p>' + R.monthBranch[tg.month.branch] + '</p></div>'
      + '</div>';
    h += '<div class="fact-box"><p class="fb-kicker">이 계절에 막히는 지점</p><p class="fb-v">' + cb.v + '</p>'
      + '<p class="fb-a"><b>지금 바꿀 행동 1가지</b> ' + cb.a + '</p></div>';
    h += '</section>';

    /* ── ④ 오행 분포 ── */
    var total = sj.counts.reduce(function (a, b) { return a + b; }, 0);
    var maxCnt = Math.max.apply(null, sj.counts);
    var strong = [], empty = [];
    for (var j = 0; j < 5; j++) {
      if (maxCnt > 0 && sj.counts[j] === maxCnt) strong.push(j);
      if (sj.counts[j] === 0) empty.push(j);
    }
    h += '<section class="sec">';
    h += '<p class="sec-kicker">④ 내 오행 분포</p>';
    h += '<h3 class="sec-title">' + el[strong[0]] + '이 ' + sj.counts[strong[0]] + '개로 가장 강합니다</h3>';
    h += '<p class="sec-lead">천간·지지 본기 기준 ' + total + '글자입니다. 개수는 세력이 아니라 자리이고, 세력은 계절(월령)이 정합니다.</p>';
    h += '<div class="elem-circles">';
    for (var c1 = 0; c1 < 5; c1++) {
      h += '<div class="ec el-' + ELEM_CLASS[c1] + (sj.counts[c1] === 0 ? ' is-zero' : '') + '">'
        + '<span class="ec-han">' + han[c1] + '</span>'
        + '<span class="ec-num">' + sj.counts[c1] + '</span>'
        + '<span class="ec-nm">' + el[c1] + '</span></div>';
    }
    h += '</div>';
    h += '<div class="elem-bar" role="img" aria-label="오행 비율 ' + el.map(function (n, k) {
      return n + ' ' + (total ? Math.round(sj.counts[k] / total * 100) : 0) + '%';
    }).join(', ') + '">';
    for (var c2 = 0; c2 < 5; c2++) {
      if (!sj.counts[c2] || !total) continue;
      h += '<span class="eb el-' + ELEM_CLASS[c2] + '" style="width:' + (sj.counts[c2] / total * 100).toFixed(1) + '%"></span>';
    }
    h += '</div>';
    h += '<div class="elem-rows">';
    for (var c3 = 0; c3 < 5; c3++) {
      var pct = total ? Math.round(sj.counts[c3] / total * 100) : 0;
      h += '<div class="erow"><span class="enm el-' + ELEM_CLASS[c3] + '">' + el[c3] + '</span>'
        + '<span class="etrack"><i class="efill el-' + ELEM_CLASS[c3] + '" style="width:' + Math.max(pct, sj.counts[c3] ? 5 : 0) + '%"></i></span>'
        + '<span class="epct">' + pct + '%</span><span class="ecnt">' + sj.counts[c3] + '개</span></div>';
    }
    h += '</div>';
    h += '<div class="elem-notes">';
    strong.forEach(function (k) { h += '<p class="enote is-strong"><b>' + el[k] + ' 과다</b> ' + R.elemState[k].over + '</p>'; });
    empty.forEach(function (k) { h += '<p class="enote is-empty"><b>' + el[k] + ' 없음</b> ' + R.elemState[k].under + '</p>'; });
    if (!empty.length) h += '<p class="enote">다섯 오행이 모두 들어 있습니다. 어느 하나가 끊기지 않은 사주입니다.</p>';
    h += '</div>';
    h += '</section>';

    /* ── ⑤ 그릇과 필요한 기운 ── */
    var yongName = el[y.yong], heeName = el[y.hee], giName = el[y.gi];
    h += '<section class="sec sec-vessel">';
    h += '<p class="sec-kicker">⑤ 사주의 그릇과 나에게 필요한 기운</p>';
    h += '<h3 class="sec-title">' + sj.gyeok.name + ' · ' + sj.strength + '</h3>';
    h += '<div class="vessel-grid">';
    h += '<div class="vcard"><p class="vc-lbl">격국 · 월지 ' + S.BRANCHES[sj.gyeok.branch] + '(' + S.BR_HANJA[sj.gyeok.branch]
      + ') 본기 ' + S.STEMS[sj.gyeok.mainStem] + '(' + S.ST_HANJA[sj.gyeok.mainStem] + ')</p>'
      + '<p class="vc-big">' + sj.gyeok.name + '</p><p class="vc-txt">' + R.gyeok[sj.gyeok.name] + '</p></div>';
    h += '<div class="vcard"><p class="vc-lbl">강약 · 일간 세력 ' + Math.round(sj.ratio * 100) + '%</p>'
      + '<p class="vc-big">' + sj.strength + '</p><p class="vc-txt">' + C.strengthNote[sj.strength] + '</p></div>';
    h += '</div>';

    h += '<div class="yong-row">';
    h += '<div class="ychip is-yong el-' + ELEM_CLASS[y.yong] + '"><span class="yc-lbl">용신</span>'
      + '<span class="yc-han">' + han[y.yong] + '</span><span class="yc-nm">' + yongName + '</span>'
      + '<span class="yc-use">' + yongRoleText(y, sj) + '</span></div>';
    h += '<div class="ychip is-hee el-' + ELEM_CLASS[y.hee] + '"><span class="yc-lbl">희신</span>'
      + '<span class="yc-han">' + han[y.hee] + '</span><span class="yc-nm">' + heeName + '</span>'
      + '<span class="yc-use">' + yongName + jpart(yongName, 'eul') + ' 받쳐 주는 기운</span></div>';
    h += '<div class="ychip is-gi el-' + ELEM_CLASS[y.gi] + '"><span class="yc-lbl">기신</span>'
      + '<span class="yc-han">' + han[y.gi] + '</span><span class="yc-nm">' + giName + '</span>'
      + '<span class="yc-use">' + yongName + jpart(yongName, 'eul') + ' 꺾는 기운</span></div>';
    h += '</div>';

    h += '<p class="johu">' + R.johu[y.season] + ' 이 사주는 ' + sj.season + '에 태어나 조후로 <b>'
      + el[y.johu] + '(' + han[y.johu] + ')</b>' + jpart(el[y.johu], 'i') + ' 필요하고, 억부로는 <b>' + yongName + '</b>'
      + jpart(yongName, 'eul') + ' 씁니다.</p>';

    var go = R.elemGo[yongName];
    h += '<div class="go-card"><p class="go-kicker">' + yongName + ' 기운을 채우는 개운법</p>'
      + '<div class="go-grid">'
      + '<div class="go-item"><span class="go-l">색</span><span class="go-v">' + go.color + '</span></div>'
      + '<div class="go-item"><span class="go-l">방향</span><span class="go-v">' + go.dir + '</span></div>'
      + '<div class="go-item"><span class="go-l">숫자</span><span class="go-v">' + go.num + '</span></div>'
      + '</div>'
      + '<p class="go-hab"><b>습관</b> ' + go.hab + '</p>'
      + '<p class="go-why">' + go.why + ' 지금 이 사주에 가장 부족한 것이 ' + yongName + '입니다.</p></div>';

    /* 빈 십성 */
    var zeros = [];
    ['비겁', '식상', '재성', '관성', '인성'].forEach(function (k) { if (sj.groups[k] === 0) zeros.push(k); });
    if (zeros.length) {
      h += '<div class="zeros">' + zeros.map(function (k) {
        return '<p><b>' + k + ' 없음</b> ' + C.zero[k] + '</p>';
      }).join('') + '</div>';
    }
    if (!p.hour) {
      h += '<p class="note-line">태어난 시각을 몰라 시주를 비우고 계산했습니다. 시주가 들어가면 노년운과 자녀·관계의 결이 더 또렷해집니다.</p>';
    }
    if (sj.nearTerm) {
      h += '<p class="note-line">태어난 시각이 ' + sj.nearTerm.name + ' 절입과 12시간 안쪽입니다. 절입 경계에 걸리는 사주라 분석지에서는 태어난 시각까지 확인해 다시 계산합니다.</p>';
    }

    h += '<details class="basis"><summary>풀이 근거 보기</summary><div class="basis-body">'
      + '<p><b>격국</b> 월지 ' + S.BRANCHES[sj.monthBranch] + '(' + S.BR_HANJA[sj.monthBranch] + ') 본기 '
      + S.STEMS[S.BRANCH_MAIN[sj.monthBranch]] + ' — 일간 ' + S.STEMS[sj.dayStem] + ' 기준 ' + sj.gyeok.tg + ' → ' + sj.gyeok.name + '</p>'
      + '<p><b>강약</b> 일간을 돕는 세력(비겁+인성) ' + Math.round(sj.ratio * 100) + '% · 월령 ' + sj.monthState
      + ' 가중(월지 3 · 일지 1.5 · 나머지 1)</p>'
      + '<p><b>오행 세력</b> ' + el.map(function (n, k) { return n + ' ' + sj.elemScore[k]; }).join(' · ')
      + ' <span class="basis-dim">(월령 왕상휴사 반영)</span></p>'
      + '<p><b>조후</b> ' + sj.season + ' · ' + S.BRANCHES[sj.monthBranch] + '월 → ' + el[y.johu] + ' 필요</p>'
      + '<p><b>용신</b> ' + (y.weak ? '신약이라 인성·비겁을 먼저 봅니다' : '신강이라 식상·재성·관성으로 설기·제어합니다')
      + ' → ' + yongName + ' (억부 점수 ' + y.basis.score + ') · 희신 ' + heeName + ' · 기신 ' + giName
      + (y.gu >= 0 ? ' · 구신 ' + el[y.gu] : '') + '</p>'
      + '<p><b>일주</b> ' + dayPillar + ' (60갑자 ' + (sj.dayIdx + 1) + '번째) · 일지 ' + tg.day.branch + '</p>'
      + '</div></details>';
    h += '</section>';

    /* ── 심층 전환 배너 ── */
    h += '<aside class="deep-banner">'
      + '<p class="db-kicker">여기까지가 무료 풀이입니다</p>'
      + '<h3 class="db-title">내 사주 100쪽 정밀 분석지로 보기</h3>'
      + '<p class="db-desc">대운·세운·월운과 격국·용신을 함께 놓고 재물·인연·건강·직업의 시기와 순위를 뽑습니다. 지금 본 무료 풀이의 다음 단계입니다.</p>'
      + '<div class="db-acts">'
      + '<a class="btn btn-gold" href="' + ORDER.premium + '" target="_blank" rel="noopener">100쪽 정밀 분석지 <b>29,000원</b></a>'
      + '<a class="btn btn-ghost" href="' + ORDER.newyear + '" target="_blank" rel="noopener">2027 신년운세 전체 받기 <b>19,900원</b></a>'
      + '</div></aside>';

    /* ── 2027 신년운세 ── */
    var y27 = sj.year2027;
    var yc = R.y2027[sj.dayStem];
    h += '<section class="sec sec-2027">';
    h += '<p class="sec-kicker">무료 맛보기 · 2027 신년운세</p>';
    h += '<h3 class="sec-title">2027 정미(丁未)년<br /><em>나에게는 ' + y27.stemTg + '의 해</em></h3>';
    h += '<p class="sec-lead">세운의 천간 <b>정(丁)</b>은 나에게 <b>' + y27.stemTg + '</b>, 세운의 지지 <b>미(未)</b>는 <b>'
      + y27.branchTg + '</b>입니다. ' + C.year2027[sj.dayStem] + '</p>';
    h += '<div class="y27-grid">'
      + card27('재물', yc.money, 'el-to')
      + card27('애정', yc.love, 'el-hwa')
      + card27('일', yc.work, 'el-geum')
      + card27('건강', yc.health, 'el-su')
      + '</div>';
    h += '<h4 class="m27-title">달마다 오는 2027년</h4>';
    h += '<p class="m27-sub">절기 기준 월건입니다. 1월 = 입춘~경칩, 12월 = 소한~입춘.</p>';
    h += '<ol class="m27">';
    sj.months2027.forEach(function (mm) {
      var toneTxt = mm.tone === 'good' ? '좋음' : (mm.tone === 'careful' ? '조심' : '무난');
      var adv = R.m2027[mm.stemTg][mm.tone] || R.m2027[mm.stemTg].flat;
      h += '<li class="m-row tone-' + mm.tone + '">'
        + '<div class="m-head"><span class="m-num">' + mm.m + '월</span>'
        + '<span class="m-gz">' + mm.ganji + ' <i>' + mm.hanja + '</i></span>'
        + '<span class="m-period">' + mm.period + '</span>'
        + '<span class="m-badge">' + toneTxt + '</span></div>'
        + '<p class="m-tg">' + mm.stemTg + ' · ' + mm.branchTg + '</p>'
        + '<p class="m-txt">' + adv + '</p>'
        + '</li>';
    });
    h += '</ol>';
    h += '<p class="m27-foot">월운은 <b>' + yongName + '</b>' + jpart(yongName, 'eul') + ' 기준으로 길흉을 갈랐습니다. 같은 달도 무슨 일을 하느냐에 따라 다르게 작동합니다.</p>';
    h += '</section>';

    /* ── 요약 복사 ── */
    h += '<div class="share-row">'
      + '<button type="button" class="btn btn-share" id="share-btn">'
      + '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path></svg>'
      + '<span id="share-label">내 사주 요약 복사하기</span></button>'
      + '<p class="share-hint">일주·격국·용신·2027 한 줄과 랜딩 링크가 함께 복사됩니다.</p>'
      + '<div class="share-fallback" id="share-fallback" hidden><textarea id="share-text" readonly rows="6" aria-label="복사할 사주 요약"></textarea></div>'
      + '</div>';

    h += '<p class="calc-badge"><span class="cb-mark" aria-hidden="true">✓</span>24절기·입춘 기준 세수 · 한국천문연구원(KARI) 음양력 테이블 적용 · 한국 표준시 기준</p>';
    h += '</article>';

    resultEl.innerHTML = h;
    bindResultEvents();
  }

  function yongRoleText(y, sj) {
    var map = {
      '식상': '내 것을 밖으로 내는 힘',
      '재성': '돈과 결과로 바꾸는 힘',
      '관성': '규칙과 자리로 세우는 힘',
      '인성': '배우고 채우는 힘',
      '비겁': '내 힘으로 버티는 힘'
    };
    var grp = S.tenGodOfElem(sj.dayStem, y.yong);
    return map[grp] || '지금 필요한 기운';
  }

  function card27(label, body, cls) {
    return '<div class="c27 ' + cls + '"><p class="c27-l">' + label + '</p><p class="c27-b">' + body + '</p></div>';
  }

  function pillarCard(kor, stem, branch, tg, isMe) {
    var se = S.STEM_ELEM[stem], be = S.BRANCH_ELEM[branch];
    var h = '<div class="sc' + (isMe ? ' is-me' : '') + '">';
    h += '<div class="sc-top"><span class="sc-lbl">' + kor + '</span>'
      + (isMe ? '<span class="sc-me">나</span>' : '') + '</div>';
    h += '<div class="sc-boxes">';
    h += '<div class="hbox el-' + ELEM_CLASS[se] + '"><span class="hbox-han">' + S.ST_HANJA[stem] + '</span>'
      + '<span class="hbox-kr">' + S.STEMS[stem] + '</span><span class="hbox-el">' + ELEM_YINYANG[stem] + '</span></div>';
    h += '<div class="hbox el-' + ELEM_CLASS[be] + '"><span class="hbox-han">' + S.BR_HANJA[branch] + '</span>'
      + '<span class="hbox-kr">' + S.BRANCHES[branch] + '</span><span class="hbox-el">' + branchYinYang(branch) + '</span></div>';
    h += '</div>';
    h += '<p class="sc-tg">' + (isMe ? '일간' : tg.stem) + ' · ' + tg.branch + '</p>';
    h += '</div>';
    return h;
  }

  function branchYinYang(b) {
    var el = S.BRANCH_ELEM[b];
    var yang = b % 2 === 0;
    return (yang ? '양' : '음') + S.ELEMS[el];
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ───────── 결과 안 이벤트 ───────── */
  function bindResultEvents() {
    var toggle = $('#cb-toggle');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var body = $('#cb-body');
        var open = toggle.getAttribute('aria-expanded') === 'true';
        toggle.setAttribute('aria-expanded', open ? 'false' : 'true');
        body.hidden = open;
      });
    }
    var sw = $('#example-switch');
    if (sw) sw.addEventListener('click', switchToMine);
    var sb = $('#share-btn');
    if (sb) sb.addEventListener('click', doShare);
  }

  /* ───────── 요약 복사 ───────── */
  function buildShareText(v) {
    var sj = v.sj;
    var st = C.stems[sj.dayStem];
    var p = sj.pillars;
    var dayPillar = S.STEMS[p.day.stem] + S.BRANCHES[p.day.branch];
    var gz = S.STEMS[p.year.stem] + S.BRANCHES[p.year.branch] + '년 '
      + S.STEMS[p.month.stem] + S.BRANCHES[p.month.branch] + '월 '
      + dayPillar + '일'
      + (p.hour ? ' ' + S.STEMS[p.hour.stem] + S.BRANCHES[p.hour.branch] + '시' : '');
    var el = S.ELEMS.map(function (n, i) { return n + ' ' + sj.counts[i]; }).join(' · ');
    var y = sj.yong;
    var lines = [];
    lines.push('[팩폭사주 무료 풀이] ' + (v.example ? '예시 사주' : (v.name ? v.name + '님의 사주' : '내 사주')));
    lines.push(gz + ' · 일주 ' + dayPillar + '(' + st.image + ')');
    lines.push('오행: ' + el + ' · ' + sj.strength);
    lines.push('격국: ' + sj.gyeok.name + ' · 용신 ' + S.ELEMS[y.yong] + ' · 희신 ' + S.ELEMS[y.hee] + ' · 기신 ' + S.ELEMS[y.gi]);
    lines.push('2027 정미년: ' + sj.year2027.stemTg + '의 해 — ' + R.y2027[sj.dayStem].money);
    lines.push('내 사주도 30초 무료로 보기 → ' + LANDING_URL);
    return lines.join('\n');
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      try { ta.focus(); ta.select(); ta.setSelectionRange(0, text.length); } catch (err) {}
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      document.body.removeChild(ta);
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  var shareTimer = null;
  function doShare() {
    if (!lastView) return;
    var text = buildShareText(lastView);
    var btn = $('#share-btn');
    var label = $('#share-label');
    var fb = $('#share-fallback');
    copyText(text).then(function () {
      if (btn) btn.classList.add('is-done');
      if (label) label.textContent = '복사됐어요! 카톡·스레드에 붙여 보세요';
      if (fb) fb.hidden = true;
      clearTimeout(shareTimer);
      shareTimer = setTimeout(function () {
        if (label) label.textContent = '내 사주 요약 복사하기';
        if (btn) btn.classList.remove('is-done');
      }, 2600);
    }).catch(function () {
      if (fb) {
        fb.hidden = false;
        var ta = $('#share-text');
        if (ta) { ta.value = text; ta.focus(); ta.select(); }
      }
    });
  }

  /* ───────── 미리보기 탭 · 스와이프 ───────── */
  var slidesEl = $('#slides');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  var current = 0;

  function fitSlides() {
    var sl = slidesEl.children[current];
    if (!sl) return;
    var hh = sl.getBoundingClientRect().height;
    if (hh > 40) slidesEl.style.height = hh + 'px';
  }
  window.addEventListener('resize', fitSlides);

  function setTab(i) {
    current = i;
    tabs.forEach(function (t, k) {
      t.classList.toggle('is-on', k === i);
      t.setAttribute('aria-selected', k === i ? 'true' : 'false');
    });
    fitSlides();
  }
  tabs.forEach(function (t, k) {
    t.addEventListener('click', function () {
      slidesEl.scrollTo({ left: k * slidesEl.clientWidth, behavior: 'smooth' });
      setTab(k);
    });
  });
  var scrollTimer = null;
  slidesEl.addEventListener('scroll', function () {
    if (scrollTimer) clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () {
      var i = Math.round(slidesEl.scrollLeft / Math.max(slidesEl.clientWidth, 1));
      if (i >= 0 && i < 3) setTab(i);
    }, 90);
  });

  Array.prototype.forEach.call(document.querySelectorAll('.slide'), function (sl) {
    var i = +sl.dataset.slot;
    var src = PREVIEW_IMAGES[i];
    if (!src) return;
    var cap = PREVIEW_CAPS[i] || '';
    var dim = PREVIEW_SIZE[i] || [900, 1275];
    sl.innerHTML = '<img src="' + src + '" width="' + dim[0] + '" height="' + dim[1]
      + '" alt="팩폭사주 실제 분석지 미리보기 ' + (i + 1) + ' — ' + cap + '" loading="lazy" />'
      + (cap ? '<p class="slide-cap">' + cap + '</p>' : '');
  });
  fitSlides();
  window.addEventListener('load', fitSlides);

  /* ───────── 하단 고정 CTA ───────── */
  function onScroll() {
    var yy = window.pageYOffset;
    if (yy > 420) sticky.classList.add('show');
    else sticky.classList.remove('show');
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  stickyBtn.addEventListener('click', function (e) {
    if (!resultEl.hidden) return;
    e.preventDefault();
    document.getElementById('top').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(function () { focusField(yEl); }, 500);
  });

  /* ───────── 첫 화면 ───────── */
  (function initSaved() {
    var saved = loadSaved();
    if (!saved) { savedBar.hidden = true; return; }
    applyInputToForm(saved);
    refreshSavedBar();
  })();

  /* ───────── Phase 1(회원·보관함·오늘의 운세)에서 쓰는 공개 핸들 ───────── */
  window.PakpokApp = {
    runInput: runInput,
    applyInputToForm: applyInputToForm,
    loadSaved: loadSaved,
    normalizeSaved: normalizeSaved,
    formatSavedSummary: formatSavedSummary,
    refreshSavedBar: refreshSavedBar,
    validateInput: validateInput,
    kstToday: kstToday,
    todayIljin: function () { return todayIljin; },
    scrollToResult: scrollToResult
  };
})();
