/* ============================================================
   팩폭사주 무료 맛보기 — 화면 로직
   ============================================================ */
(function () {
  'use strict';

  /* 실제 발송본 PDF를 캡처한 이미지. 값이 있으면 목업 대신 그 이미지가 그 자리에 표시됩니다.
     이름·생년월일시는 이미지 자체에서 가림 처리되어 있습니다. */
  var PREVIEW_IMAGES = {
    0: 'assets/preview-1.jpg?v=20261218e',
    1: 'assets/preview-2.jpg?v=20261218e',
    2: 'assets/preview-3.jpg?v=20261218e'
  };

  /* 이미지 원본 크기 — 비율을 미리 잡아 두어 로딩 전에도 자리가 흔들리지 않게 합니다 */
  var PREVIEW_SIZE = {
    0: [900, 1275],
    1: [900, 1275],
    2: [900, 845]
  };

  /* 이미지 아래 한 줄 설명 */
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

  var S = window.Saju, C = window.CONTENT;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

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

  /* 출생 정보 로컬 저장 + 상단 컨텍스트 바 */
  var savedBar = $('#saved-bar');
  var savedSummary = $('#saved-summary');
  var savedView = $('#saved-view');
  var savedEdit = $('#saved-edit');
  var savedClear = $('#saved-clear');
  var btnExample = $('#btn-example');

  var lastView = null; // 지금 결과 화면에 그려진 풀이 (공유·복사용)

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
    } catch (err) {
      return null;
    }
  }

  function saveRecord(inp) {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(normalizeSaved(inp)));
    } catch (err) {}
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

  function refreshSavedBar() {
    var saved = loadSaved();
    if (!saved) {
      savedBar.hidden = true;
      return;
    }
    savedSummary.textContent = formatSavedSummary(saved);
    savedBar.hidden = false;
  }

  /* 저장해 둔 출생 정보를 입력칸에 채워 둡니다 — 다시 타이핑할 필요가 없습니다. */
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
    Array.prototype.forEach.call(form.querySelectorAll('input[name="gender"]'), function (r) {
      r.checked = false;
    });
    Array.prototype.forEach.call(form.querySelectorAll('input[name="cal"]'), function (r) {
      r.checked = (r.value === 'solar');
    });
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
    runInput(saved, { example: false, scroll: true });
  });

  savedEdit.addEventListener('click', function () {
    yEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(function () {
      focusField(yEl);
      try { yEl.select(); } catch (err) {}
    }, 260);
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

  /* 세 칸이 모두 채워졌을 때만 날짜로 읽습니다 (연 4자리 · 월 1자리 이상 · 일 1자리 이상) */
  function readDate() {
    var y = num(yEl), m = num(mEl), d = num(dEl);
    if (y.length !== 4 || !m || !d) return null;
    return { y: +y, m: +m, d: +d };
  }

  function validYmd(dt) {
    var chk = new Date(Date.UTC(dt.y, dt.m - 1, dt.d));
    return chk.getUTCFullYear() === dt.y && chk.getUTCMonth() === dt.m - 1 && chk.getUTCDate() === dt.d;
  }

  /* 실시간 안내용 검사. 문제가 없으면 빈 문자열. */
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
    if (raw.y.length !== 4) {
      focusField(yEl);
      return '태어난 해를 네 자리 숫자로 넣어 주세요. (예: 1974)';
    }
    if (!raw.m) {
      focusField(mEl);
      return '태어난 달을 넣어 주세요.';
    }
    focusField(dEl);
    return '태어난 날을 넣어 주세요.';
  }

  /* 네 자리를 다 치면 달 칸으로, 달·날은 한 자리로 확정되는 경우 바로 다음 칸으로 넘깁니다
     — 달은 2~9, 날은 4~9가 한 자리로 확정됩니다(20~31, 30~31은 두 자리를 기다립니다) */
  function autoAdvance(el, v) {
    if (el === yEl) {
      if (v.length === 4) focusField(mEl);
      return;
    }
    if (el === mEl) {
      if (v.length === 2 || (v.length === 1 && +v >= 2)) focusField(dEl);
      return;
    }
  }

  /* 붙여넣기: 19741129 · 1974-11-29 · 1974.11.29 처럼 통째로 들어오면 세 칸에 나눠 넣습니다 */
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
    /* 칸을 다시 눌렀을 때는 기존 숫자를 골라 둡니다 — 바로 다시 치면 덮어써집니다 */
    el.addEventListener('focus', function () { try { el.select(); } catch (err) {} });
    /* 빈 칸에서 지우기를 누르면 앞 칸으로 돌아가 이어서 지웁니다 */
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

  /* 음력 → 양력. 실패하면 error 코드가 들어 있는 객체를 돌려줍니다. */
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
    if (r.error === 'noDay') {
      return '음력 ' + dt.y + '년 ' + dt.m + '월은 ' + r.days + '일까지입니다. 날짜를 다시 확인해 주세요.';
    }
    if (r.error === 'range') return '음력 변환은 1900년부터 2050년까지 지원합니다. 생년월일을 확인해 주세요.';
    if (r.error === 'nofile') return '음력 변환을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.';
    return '음력 날짜를 다시 확인해 주세요.';
  }

  function syncDateUI() {
    var cal = calValue();
    /* 날짜를 고치기 시작했으면 지난번 제출 안내는 지웁니다 */
    if (errEl && !errEl.hidden) errEl.hidden = true;
    dateLabel.textContent = CAL_LABEL[cal] || CAL_LABEL.solar;
    var text = CAL_HINT[cal] || CAL_HINT.solar;
    var bad = false;
    var dt = readDate();
    if (dt) {
      var prob = dateProblem(dt, cal);
      if (prob) {
        text = prob;
        bad = true;
      } else if (cal !== 'solar') {
        var r = solarFrom(dt, cal);
        if (!r.ok) {
          text = calError(r, dt, cal);
          bad = true;
        } else if (r.y > 2040) {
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

  /* ───────── 입력값 계산 (폼 제출 · 저장 정보 · 예시 공용) ───────── */
  function validateInput(raw) {
    var ys = String(raw.y == null ? '' : raw.y).replace(/[^0-9]/g, '');
    var ms = String(raw.m == null ? '' : raw.m).replace(/[^0-9]/g, '');
    var ds = String(raw.d == null ? '' : raw.d).replace(/[^0-9]/g, '');
    if (ys.length !== 4) return { ok: false, msg: '태어난 해를 네 자리 숫자로 넣어 주세요. (예: 1974)', focus: yEl };
    if (!ms) return { ok: false, msg: '태어난 달을 넣어 주세요.', focus: mEl };
    if (!ds) return { ok: false, msg: '태어난 날을 넣어 주세요.', focus: dEl };

    var y = +ys, m = +ms, d = +ds;
    var cal = raw.cal || 'solar';
    if (y < 1900 || y > 2040) {
      return { ok: false, msg: '1900년부터 2040년 사이의 생년월일을 넣어 주세요.', focus: yEl };
    }
    if (m < 1 || m > 12) {
      return { ok: false, msg: '달은 1~12 사이 숫자로 넣어 주세요.', focus: mEl };
    }
    if (d < 1 || d > 31) {
      return { ok: false, msg: '날은 1~31 사이 숫자로 넣어 주세요.', focus: dEl };
    }
    if (cal === 'solar') {
      if (!validYmd({ y: y, m: m, d: d })) {
        return { ok: false, msg: '없는 날짜입니다. 생년월일을 다시 확인해 주세요.', focus: dEl };
      }
    } else if (d > 30) {
      return { ok: false, msg: '음력은 그 달의 29일이나 30일까지만 있습니다. 날짜를 다시 확인해 주세요.', focus: dEl };
    }

    /* 음력이면 양력으로 바꿔 계산하고, 결과 카드에 두 날짜를 함께 남깁니다. */
    var conv = null, yy = y, mm = m, dd = d;
    if (cal !== 'solar') {
      var r = solarFrom({ y: y, m: m, d: d }, cal);
      if (!r.ok) return { ok: false, msg: calError(r, { y: y, m: m, d: d }, cal), focus: dEl };
      if (r.y > 2040) {
        return {
          ok: false,
          msg: '음력 ' + isoDate({ y: y, m: m, d: d }) + '는 양력 ' + r.y + '년이라 지금은 계산할 수 없습니다. 2040년까지의 생일만 지원합니다.',
          focus: dEl
        };
      }
      conv = { lunar: { y: y, m: m, d: d, isLeap: cal === 'lunar-leap' }, solar: { y: r.y, m: r.m, d: r.d } };
      yy = r.y; mm = r.m; dd = r.d;
    }

    var siIndex = parseInt(raw.time, 10);
    if (isNaN(siIndex) || siIndex < -1 || siIndex > 11) siIndex = -1;

    var saju;
    try {
      saju = S.compute(yy, mm, dd, siIndex);
    } catch (err) {
      return { ok: false, msg: '계산 중 문제가 생겼습니다. 날짜를 다시 확인해 주세요.', focus: null };
    }
    return { ok: true, saju: saju, conv: conv };
  }

  function scrollToResult() {
    resultEl.hidden = false;
    var top = resultEl.getBoundingClientRect().top + window.pageYOffset - 16;
    window.scrollTo({ top: top, behavior: 'smooth' });
  }

  function afterResult() {
    stickyTxt.textContent = '여기까지가 무료 맛보기입니다';
    stickyBtn.textContent = '100쪽 전체 보기';
    stickyBtn.href = ORDER.premium;
    stickyBtn.target = '_blank';
    stickyBtn.rel = 'noopener';
  }

  /* 한 가지 입력값으로 풀이를 그리고 화면에 반영합니다.
     opts.example=true 이면 저장(localStorage)을 건드리지 않습니다. */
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

    if (!isEx) {
      saveRecord({
        name: name, gender: gender, cal: inp.cal || 'solar',
        y: +inp.y, m: +inp.m, d: +inp.d, time: +inp.time
      });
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

  /* ───────── 폼 제출 ───────── */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errEl.hidden = true;

    var raw = { y: num(yEl), m: num(mEl), d: num(dEl) };
    if (raw.y.length !== 4 || !raw.m || !raw.d) {
      return fail(missingMsg(raw), null);
    }
    var genderInput = form.querySelector('input[name="gender"]:checked');
    runInput({
      name: ($('#f-name').value || '').trim().slice(0, 20),
      gender: genderInput ? genderInput.value : '',
      cal: calValue(),
      y: raw.y, m: raw.m, d: raw.d,
      time: $('#f-time').value
    }, { example: false, scroll: true });
  });

  /* ───────── 예시로 먼저 보기 ───────── */
  btnExample.addEventListener('click', function () {
    errEl.hidden = true;
    runInput(EXAMPLE_INPUT, { example: true, scroll: true });
  });

  function switchToMine() {
    var saved = loadSaved();
    if (saved) {
      applyInputToForm(saved);
      runInput(saved, { example: false, scroll: true });
      return;
    }
    document.getElementById('top').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(function () {
      focusField(yEl);
      try { yEl.select(); } catch (err) {}
    }, 480);
  }

  /* ───────── 렌더 ───────── */
  function render(sj, name, gender, conv, opts) {
    opts = opts || {};
    var st = C.stems[sj.dayStem];
    var mo = C.months[sj.monthBranch];
    var cb = C.combo[sj.dayStem][sj.monthBranch];
    var p = sj.pillars;
    var len = p.hour ? 8 : 6;

    var html = '';

    /* 예시 풀이 안내 배너 */
    if (opts.example) {
      html += '<div class="example-banner" role="status">'
        + '<span class="eb-tag">예시</span>'
        + '<span class="eb-txt">예시 풀이 보는 중</span>'
        + '<span class="eb-sep" aria-hidden="true">·</span>'
        + '<button type="button" class="eb-btn" id="example-switch">내 생년월일로 바꾸기</button>'
        + '</div>';
    }

    /* 머리말 */
    html += '<div class="result-head">';
    html += '<h2>' + (name ? esc(name) + '님의 ' : '') + (opts.example ? '예시 사주 원국' : '사주 원국') + '</h2>';
    html += '<p class="result-meta">';
    if (opts.example) html += '<span class="meta-ex">예시</span> ';
    if (conv) {
      html += '음력 ' + isoDate(conv.lunar) + (conv.lunar.isLeap ? '(윤달)' : '') + ' → 양력 ' + isoDate(conv.solar) + ' 기준';
    } else {
      html += '양력 ' + sj.input.y + '년 ' + sj.input.m + '월 ' + sj.input.d + '일';
    }
    var wd = new Date(Date.UTC(sj.input.y, sj.input.m - 1, sj.input.d)).getUTCDay();
    html += ' (' + WEEK[wd] + ')';
    html += ' · ' + (p.hour ? S.BRANCHES[p.hour.branch] + '시' : '태어난 시 모름');
    html += '<br />' + today.y + '년 ' + today.m + '월 ' + today.d + '일 ' + todayIljin + '일 기준 · '
      + sj.monthTerm + ' 절입 이후 ' + mo.name + '월';
    html += '</p></div>';

    /* 원국 */
    html += '<div class="pillars">';
    if (p.hour) {
      html += pillarCard('시', '時', p.hour.stem, p.hour.branch, sj.tg.hour, false);
    } else {
      html += '<div class="pillar is-empty"><span class="lbl">時</span><div class="tg">&nbsp;</div><span class="han">?</span><span class="han-b">?</span><div class="tg-b">시주 모름</div></div>';
    }
    html += pillarCard('일', '日', p.day.stem, p.day.branch, sj.tg.day, true);
    html += pillarCard('월', '月', p.month.stem, p.month.branch, sj.tg.month, false);
    html += pillarCard('년', '年', p.year.stem, p.year.branch, sj.tg.year, false);
    html += '</div>';

    /* 오행 비율 가로 막대 게이지 */
    var total = sj.counts.reduce(function (a, b) { return a + b; }, 0);
    var maxCnt = Math.max.apply(null, sj.counts);
    var strongNames = [], emptyNames = [];
    for (var j = 0; j < 5; j++) {
      if (maxCnt > 0 && sj.counts[j] === maxCnt) strongNames.push(S.ELEMS[j]);
      if (sj.counts[j] === 0) emptyNames.push(S.ELEMS[j]);
    }
    var aria = S.ELEMS.map(function (nm, k) {
      return nm + ' ' + (total ? Math.round(sj.counts[k] / total * 100) : 0) + '%';
    }).join(', ');

    html += '<div class="card elem-block">';
    html += '<div class="elem-head"><span class="elem-title">오행 분포</span><span class="elem-sub">천간·지지 본기 기준 ' + total + '글자</span></div>';
    html += '<div class="elem-stack" role="img" aria-label="오행 비율 — ' + aria + '">';
    for (var i2 = 0; i2 < 5; i2++) {
      if (!sj.counts[i2] || !total) continue;
      var w = (sj.counts[i2] / total) * 100;
      html += '<span class="seg f' + i2 + '" style="width:' + w.toFixed(1) + '%"></span>';
    }
    html += '</div>';
    html += '<div class="elem-bars">';
    for (var i3 = 0; i3 < 5; i3++) {
      var pct = total ? Math.round((sj.counts[i3] / total) * 100) : 0;
      html += '<div class="elem-row"><span class="nm e' + i3 + '">' + S.ELEMS[i3] + '</span>'
        + '<span class="track"><i class="fill f' + i3 + '" style="width:' + Math.max(pct, sj.counts[i3] ? 4 : 0) + '%"></i></span>'
        + '<span class="pct">' + pct + '%</span>'
        + '<span class="cnt">' + sj.counts[i3] + '개</span></div>';
    }
    html += '</div>';
    var elemBits = [];
    if (maxCnt > 0) elemBits.push('<span>가장 강한 오행 <b>' + strongNames.join('·') + '</b></span>');
    if (emptyNames.length) elemBits.push('<span>비어 있는 오행 <b>' + emptyNames.join('·') + '</b></span>');
    else elemBits.push('<span>다섯 오행이 모두 들어 있습니다</span>');
    html += '<p class="elem-note">' + elemBits.join(' <i aria-hidden="true">·</i> ') + '</p>';
    html += '</div>';

    /* 사실 한 줄들 */
    html += '<div class="facts">';
    var g = sj.groups;
    html += '<div class="fact"><b>원국 구성</b><span>비겁 ' + g['비겁'] + ' · 식상 ' + g['식상'] + ' · 재성 ' + g['재성']
      + ' · 관성 ' + g['관성'] + ' · 인성 ' + g['인성'] + '</span></div>';
    html += '<div class="fact"><b>일간</b><span>' + st.name + ' ' + st.elem + ' · ' + st.image
      + ' — ' + mo.name + '월(' + mo.season + ')에 나서 이 계절의 기운은 <strong style="color:var(--mint)">' + sj.monthState + '</strong>입니다.</span></div>';
    if (st.elemNote) {
      html += '<div class="fact"><b>강약</b><span>' + sj.strength + ' — ' + C.strengthNote[sj.strength] + '</span></div>';
    }
    ['비겁', '식상', '재성', '관성', '인성'].forEach(function (k) {
      if (g[k] === 0) html += '<div class="fact"><b>빈 자리</b><span>' + C.zero[k] + '</span></div>';
    });
    if (!p.hour) {
      html += '<div class="fact"><b>시간 모름</b><span>시주를 비우고 계산했습니다. 시주가 들어가면 자녀·노년운과 관계의 결이 더 또렷해집니다.</span></div>';
    }
    if (sj.nearTerm && !p.hour) {
      html += '<div class="fact"><b>절입 주의</b><span>태어난 날이 ' + sj.nearTerm.name + ' 절입과 가까워 월주 경계에 걸립니다. 분석지에서는 태어난 시각까지 확인해 다시 계산합니다.</span></div>';
    }
    html += '</div>';

    /* 팩폭 4문단 */
    html += '<div class="reading">';
    html += para('타고난 강점 — ' + st.image, st.strength);
    html += para('발목을 잡는 맹점', st.weakness + ' ' + mo.scene + '에 태어났으니, ' + cb.v);
    html += para('2027 정미년, 조심할 패턴', C.year2027[sj.dayStem]);
    html += '<div class="para action"><h3>지금 바로 바꿀 행동 1가지</h3><p>' + cb.a + '</p></div>';
    html += '</div>';

    /* 결과 공유(텍스트 복사) */
    html += '<div class="share-row">';
    html += '<button type="button" class="btn btn-outline share-btn" id="share-btn">'
      + '<svg class="sh-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path></svg>'
      + '<span id="share-label">내 사주 요약 복사하기</span></button>';
    html += '<p class="share-hint">일주·오행·팩폭 한 줄과 랜딩 링크가 함께 복사됩니다. 카톡·스레드에 붙여 보세요.</p>';
    html += '<div class="share-fallback" id="share-fallback" hidden><textarea id="share-text" readonly rows="6" aria-label="복사할 사주 요약"></textarea></div>';
    html += '</div>';

    /* CTA */
    html += '<div class="cta-card">';
    html += '<h3>여기까지가 원국 ' + len + '글자 맛보기입니다</h3>';
    html += '<p>지금 보신 건 원국 ' + len + '글자와 2027년 한 글자입니다. 100쪽 분석지에서는 대운·세운·월운과 격국·용신까지 맞춰 재물·인연·건강·직업의 시기와 순위를 뽑습니다.</p>';
    html += '<a class="btn btn-primary btn-long" href="' + ORDER.premium + '" target="_blank" rel="noopener">내 사주에서 돈·관계·일 흐름까지 100쪽 전체로 보기</a>';
    html += '<p class="cta-more">가볍게 시작하려면 <a href="' + ORDER.newyear + '" target="_blank" rel="noopener">2027 신년운세</a> · 돈만 보려면 <a href="' + ORDER.wealth + '" target="_blank" rel="noopener">재물운</a></p>';
    html += '</div>';

    /* 계산 기준 신뢰 배지 */
    html += '<p class="calc-badge"><span class="cb-mark" aria-hidden="true">✓</span>24절기·입춘 기준 세수 · 한국천문연구원(KARI) 음양력 테이블 적용</p>';

    resultEl.innerHTML = html;
  }

  function pillarCard(kor, han, stem, branch, tg, isDay) {
    var se = S.STEM_ELEM[stem], be = S.BRANCH_ELEM[branch];
    var h = '<div class="pillar' + (isDay ? ' is-day' : '') + '">';
    h += '<span class="lbl">' + kor + ' ' + han + '</span>';
    h += '<div class="tg">' + tg.stem + '</div>';
    h += '<span class="han e' + se + '">' + S.STEMS[stem] + '<span class="hint">' + S.ST_HANJA[stem] + '</span></span>';
    h += '<span class="han-b e' + be + '">' + S.BRANCHES[branch] + '<span class="hint">' + S.BR_HANJA[branch] + '</span></span>';
    h += '<div class="tg-b">' + tg.branch + '</div>';
    h += '</div>';
    return h;
  }

  function para(title, body) {
    return '<div class="para"><h3>' + title + '</h3><p>' + body + '</p></div>';
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ───────── 결과 안의 버튼(예시 전환 · 요약 복사) ───────── */
  function buildShareText(v) {
    var sj = v.sj;
    var st = C.stems[sj.dayStem];
    var cb = C.combo[sj.dayStem][sj.monthBranch];
    var p = sj.pillars;
    var dayPillar = S.STEMS[p.day.stem] + S.BRANCHES[p.day.branch];
    var gz = S.STEMS[p.year.stem] + S.BRANCHES[p.year.branch] + '년 '
      + S.STEMS[p.month.stem] + S.BRANCHES[p.month.branch] + '월 '
      + dayPillar + '일'
      + (p.hour ? ' ' + S.STEMS[p.hour.stem] + S.BRANCHES[p.hour.branch] + '시' : '');
    var el = S.ELEMS.map(function (n, i) { return n + ' ' + sj.counts[i]; }).join(' · ');
    var lines = [];
    lines.push('[팩폭사주 무료 맛보기] ' + (v.example ? '예시 사주' : (v.name ? v.name + '님의 사주' : '내 사주')));
    lines.push(gz + ' · 일주 ' + dayPillar + '(' + st.image + ')');
    lines.push('오행: ' + el + ' · ' + sj.strength);
    lines.push('팩폭: ' + cb.v);
    lines.push('지금 바꿀 행동: ' + cb.a);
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
      if (label) label.textContent = '복사됐어요! 카톡·스레드에 붙여 넣어 보세요';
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

  resultEl.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#example-switch')) { switchToMine(); return; }
    if (t.closest('#share-btn')) { doShare(); return; }
  });

  /* ───────── 미리보기 탭 · 스와이프 ───────── */
  var slidesEl = $('#slides');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  var current = 0;

  /* 지금 보이는 장의 높이에 캐러셀 높이를 맞춥니다 (③ 명반은 하단 여백을 잘라 짧습니다) */
  function fitSlides() {
    var sl = slidesEl.children[current];
    if (!sl) return;
    var h = sl.getBoundingClientRect().height;
    if (h > 40) slidesEl.style.height = h + 'px';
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

  /* 실제 PDF 캡처 이미지가 있으면 교체 */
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
  var lastY = 0;
  function onScroll() {
    var y = window.pageYOffset;
    if (y > 420) sticky.classList.add('show');
    else sticky.classList.remove('show');
    lastY = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 하단 CTA: 결과가 없을 때는 맨 위 폼으로 */
  stickyBtn.addEventListener('click', function (e) {
    if (!resultEl.hidden) return; // 결과 이후엔 링크(주문)로 동작
    e.preventDefault();
    document.getElementById('top').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(function () { focusField(yEl); }, 500);
  });

  /* ───────── 첫 화면: 저장해 둔 출생 정보가 있으면 요약 바 표시 + 입력칸 채움 ───────── */
  (function initSaved() {
    var saved = loadSaved();
    if (!saved) { savedBar.hidden = true; return; }
    applyInputToForm(saved);
    refreshSavedBar();
  })();
})();
