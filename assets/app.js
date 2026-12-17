/* ============================================================
   팩폭사주 무료 맛보기 — 화면 로직
   ============================================================ */
(function () {
  'use strict';

  /* 실제 발송본 PDF를 캡처한 이미지. 값이 있으면 목업 대신 그 이미지가 그 자리에 표시됩니다.
     이름·생년월일시는 이미지 자체에서 가림 처리되어 있습니다. */
  var PREVIEW_IMAGES = {
    0: 'assets/preview-1.jpg?v=20261218',
    1: 'assets/preview-2.jpg?v=20261218',
    2: 'assets/preview-3.jpg?v=20261218'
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
    all: 'https://app.sajufactory.com/b/pakpok'
  };

  var S = window.Saju, C = window.CONTENT;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  var form = $('#teaser');
  var errEl = $('#form-error');
  var resultEl = $('#result');
  var sticky = $('#sticky');
  var stickyTxt = $('#sticky-txt');
  var stickyBtn = $('#sticky-btn');

  /* 한국 표준시 기준 오늘 */
  function kstToday() {
    var parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date()).split('-');
    return { y: +parts[0], m: +parts[1], d: +parts[2] };
  }

  var today = kstToday();
  var todayIljin = S.todayIljin(today);

  /* ───────── 폼 ───────── */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errEl.hidden = true;

    var raw = $('#f-date').value;
    if (!raw) {
      return fail('생년월일을 입력해 주세요.');
    }
    var parts = raw.split('-');
    var y = +parts[0], m = +parts[1], d = +parts[2];
    if (!y || !m || !d || y < 1900 || y > 2040) {
      return fail('1900년부터 2040년 사이의 생년월일을 넣어 주세요.');
    }
    var check = new Date(Date.UTC(y, m - 1, d));
    if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
      return fail('없는 날짜입니다. 생년월일을 다시 확인해 주세요.');
    }

    var siIndex = parseInt($('#f-time').value, 10);
    var name = ($('#f-name').value || '').trim().slice(0, 20);
    var genderInput = form.querySelector('input[name="gender"]:checked');
    var gender = genderInput ? genderInput.value : '';

    var saju;
    try {
      saju = S.compute(y, m, d, isNaN(siIndex) ? -1 : siIndex);
    } catch (err) {
      return fail('계산 중 문제가 생겼습니다. 날짜를 다시 확인해 주세요.');
    }

    render(saju, name, gender);

    resultEl.hidden = false;
    var top = resultEl.getBoundingClientRect().top + window.pageYOffset - 16;
    window.scrollTo({ top: top, behavior: 'smooth' });

    stickyTxt.textContent = '여기까지가 무료 맛보기입니다';
    stickyBtn.textContent = '100쪽 전체 보기';
    stickyBtn.href = ORDER.premium;
    stickyBtn.target = '_blank';
    stickyBtn.rel = 'noopener';
  });

  function fail(msg) {
    errEl.textContent = msg;
    errEl.hidden = false;
    return false;
  }

  /* ───────── 렌더 ───────── */
  function render(sj, name, gender) {
    var st = C.stems[sj.dayStem];
    var mo = C.months[sj.monthBranch];
    var cb = C.combo[sj.dayStem][sj.monthBranch];
    var p = sj.pillars;
    var len = p.hour ? 8 : 6;

    var html = '';

    /* 머리말 */
    html += '<div class="result-head">';
    html += '<h2>' + (name ? esc(name) + '님의 ' : '') + '사주 원국</h2>';
    html += '<p class="result-meta">';
    html += '양력 ' + sj.input.y + '년 ' + sj.input.m + '월 ' + sj.input.d + '일';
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

    /* 오행 */
    var total = sj.counts.reduce(function (a, b) { return a + b; }, 0);
    html += '<div class="card elem-block">';
    html += '<div class="elem-row" style="margin-bottom:9px"><span class="nm" style="width:auto;color:rgba(233,251,255,.82);font-weight:600">오행 분포</span><span style="font-size:11px;color:var(--muted-2)">천간·지지 본기 기준 ' + total + '글자</span></div>';
    for (var i = 0; i < 5; i++) {
      var pct = total ? Math.round((sj.counts[i] / total) * 100) : 0;
      html += '<div class="elem-row"><span class="nm">' + S.ELEMS[i] + '</span>'
        + '<span class="track"><i class="fill f' + i + '" style="width:' + Math.max(pct, sj.counts[i] ? 4 : 0) + '%"></i></span>'
        + '<span class="cnt">' + sj.counts[i] + '</span></div>';
    }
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

    /* CTA */
    html += '<div class="cta-card">';
    html += '<h3>여기까지가 원국 ' + len + '글자 맛보기입니다</h3>';
    html += '<p>지금 보신 건 원국 ' + len + '글자와 2027년 한 글자입니다. 100쪽 분석지에서는 대운·세운·월운과 격국·용신까지 맞춰 재물·인연·건강·직업의 시기와 순위를 뽑습니다.</p>';
    html += '<a class="btn btn-primary btn-long" href="' + ORDER.premium + '" target="_blank" rel="noopener">내 사주에서 돈·관계·일 흐름까지 100쪽 전체로 보기</a>';
    html += '<p class="cta-more">가볍게 시작하려면 <a href="' + ORDER.newyear + '" target="_blank" rel="noopener">2027 신년운세</a> · 돈만 보려면 <a href="' + ORDER.wealth + '" target="_blank" rel="noopener">재물운</a></p>';
    html += '</div>';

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

  /* ───────── 미리보기 탭 · 스와이프 ───────── */
  var slidesEl = $('#slides');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));

  function setTab(i) {
    tabs.forEach(function (t, k) {
      t.classList.toggle('is-on', k === i);
      t.setAttribute('aria-selected', k === i ? 'true' : 'false');
    });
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
    sl.innerHTML = '<img src="' + src + '" alt="팩폭사주 실제 분석지 미리보기 ' + (i + 1) + ' — ' + cap + '" loading="lazy" />'
      + (cap ? '<p class="slide-cap">' + cap + '</p>' : '');
  });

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
    setTimeout(function () { $('#f-date').focus({ preventScroll: true }); }, 500);
  });
})();
