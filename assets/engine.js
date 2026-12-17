/* ============================================================
   팩폭사주 무료 맛보기 — 만세력 계산 엔진
   - 년주: 입춘 시각 기준 (절기 데이터: sterms.js, KST)
   - 월주: 12절(입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설·소한) 기준
   - 일주: 60갑자 순환 (2026-12-17 = 을축일 기준, JDN 방식)
   - 시주: 2시간 단위 시진 + 오서둔(五鼠遁)
   모든 시각은 '한국 표준시 벽시계'를 기준으로 계산합니다(기기 시간대와 무관).
   ============================================================ */
(function (global) {
  'use strict';

  var STEMS = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var BRANCHES = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var ST_HANJA = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var BR_HANJA = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var ELEMS = ['목', '화', '토', '금', '수'];
  var ELEM_HANJA = ['木', '火', '土', '金', '水'];

  // 천간 오행(0목 1화 2토 3금 4수), 지지 본기 오행
  var STEM_ELEM = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  var BRANCH_ELEM = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];

  var GEN = [1, 2, 3, 4, 0];   // 상생: 목→화→토→금→수→목
  var CTRL = [2, 3, 4, 0, 1];  // 상극: 목→토→수→화→금→목

  function inverseGen(a) { for (var i = 0; i < 5; i++) if (GEN[i] === a) return i; return -1; }

  // ---------- 십성 ----------
  function tenGodStem(dayStem, targetStem) {
    var de = STEM_ELEM[dayStem], te = STEM_ELEM[targetStem];
    var same = (dayStem % 2) === (targetStem % 2);
    if (te === de) return same ? '비견' : '겁재';
    if (GEN[de] === te) return same ? '식신' : '상관';
    if (CTRL[de] === te) return same ? '편재' : '정재';
    if (CTRL[te] === de) return same ? '편관' : '정관';
    return same ? '편인' : '정인';
  }
  function tenGodBranch(dayStem, branch) {
    var de = STEM_ELEM[dayStem], te = BRANCH_ELEM[branch];
    var same = (dayStem % 2) === (branch % 2); // 지지 음양: 자(양)부터 교대
    if (te === de) return same ? '비견' : '겁재';
    if (GEN[de] === te) return same ? '식신' : '상관';
    if (CTRL[de] === te) return same ? '편재' : '정재';
    if (CTRL[te] === de) return same ? '편관' : '정관';
    return same ? '편인' : '정인';
  }
  function tenGodGroup(name) {
    if (name === '비견' || name === '겁재') return '비겁';
    if (name === '식신' || name === '상관') return '식상';
    if (name === '편재' || name === '정재') return '재성';
    if (name === '편관' || name === '정관') return '관성';
    return '인성';
  }

  // ---------- 날짜 ----------
  function jdn(y, m, d) {
    var a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4)
      - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  // 한국 표준시 벽시계 → 비교 가능한 ms (UTC 자리에 KST 값을 그대로 담음)
  function kst(y, mo, d, h, mi) { return Date.UTC(y, mo - 1, d, h, mi); }

  var TERM_NAMES = ['소한', '입춘', '경칩', '청명', '입하', '망종', '소서', '입추', '백로', '한로', '입동', '대설'];
  var TERM_MONTH = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

  function termAt(y, i) {
    var row = global.STERM && global.STERM[String(y)];
    if (!row) return null;
    var s = row.split(' ')[i];
    if (!s) return null;
    return kst(y, +s.slice(0, 2), +s.slice(2, 4), +s.slice(4, 6), +s.slice(6, 8));
  }

  // ---------- 본 계산 ----------
  // siIndex: 0=자시 … 11=해시, -1=모름
  function computeSaju(y, m, d, siIndex) {
    var hour = siIndex < 0 ? 12 : (siIndex === 0 ? 0 : siIndex * 2);
    var birthMs = kst(y, m, d, hour, 0);

    // 년주 — 입춘 기준
    var ipchun = termAt(y, 1);
    var solarYear = (ipchun !== null && birthMs < ipchun) ? y - 1 : y;
    var yearIdx = ((solarYear - 4) % 60 + 60) % 60;
    var yearStem = yearIdx % 10, yearBranch = yearIdx % 12;

    // 월주 — 절기 기준 (전년 12월 절기까지 포함해 가장 최근 입절)
    var bounds = [];
    [y - 1, y, y + 1].forEach(function (yy) {
      for (var i = 0; i < 12; i++) {
        var t = termAt(yy, i);
        if (t !== null) bounds.push({ t: t, month: TERM_MONTH[i] });
      }
    });
    bounds.sort(function (a, b) { return a.t - b.t; });
    var monthNum = 12, monthTerm = '소한';
    for (var k = 0; k < bounds.length; k++) {
      if (bounds[k].t <= birthMs) { monthNum = bounds[k].month; } else break;
    }
    for (var i2 = 0; i2 < 12; i2++) if (TERM_MONTH[i2] === monthNum) monthTerm = TERM_NAMES[i2];
    var monthStem = (2 * yearStem + monthNum + 1) % 10;
    var monthBranch = (monthNum + 1) % 12;

    // 일주 — 60갑자 (자정 기준, 23시대 출생은 관례상 다음 날 일주로 보는 경우가 많으나
    // 이 맛보기는 '생일 그대로' 기준으로 계산합니다)
    var dIdx = ((jdn(y, m, d) + 49) % 60 + 60) % 60;
    var dayStem = dIdx % 10, dayBranch = dIdx % 12;

    // 시주 — 오서둔
    var hourPillar = null;
    if (siIndex >= 0) {
      hourPillar = { stem: (dayStem * 2 + siIndex) % 10, branch: siIndex };
    }

    // 원국 (년 월 일 시)
    var pillars = {
      year: { stem: yearStem, branch: yearBranch },
      month: { stem: monthStem, branch: monthBranch },
      day: { stem: dayStem, branch: dayBranch },
      hour: hourPillar
    };

    // 십성
    var tg = {
      year: { stem: tenGodStem(dayStem, yearStem), branch: tenGodBranch(dayStem, yearBranch) },
      month: { stem: tenGodStem(dayStem, monthStem), branch: tenGodBranch(dayStem, monthBranch) },
      day: { stem: '일간', branch: tenGodBranch(dayStem, dayBranch) },
      hour: hourPillar ? { stem: tenGodStem(dayStem, hourPillar.stem), branch: tenGodBranch(dayStem, hourPillar.branch) } : null
    };

    // 오행 개수 (천간·지지 본기)
    var counts = [0, 0, 0, 0, 0];
    counts[STEM_ELEM[yearStem]]++; counts[BRANCH_ELEM[yearBranch]]++;
    counts[STEM_ELEM[monthStem]]++; counts[BRANCH_ELEM[monthBranch]]++;
    counts[STEM_ELEM[dayStem]]++; counts[BRANCH_ELEM[dayBranch]]++;
    if (hourPillar) { counts[STEM_ELEM[hourPillar.stem]]++; counts[BRANCH_ELEM[hourPillar.branch]]++; }

    // 십성 분포
    var groups = { '비겁': 0, '식상': 0, '재성': 0, '관성': 0, '인성': 0 };
    var addT = function (n) { groups[tenGodGroup(n)]++; };
    addT(tg.year.stem); addT(tg.year.branch);
    addT(tg.month.stem); addT(tg.month.branch);
    addT(tg.day.branch);
    if (tg.hour) { addT(tg.hour.stem); addT(tg.hour.branch); }

    // 월령(왕상휴사) — 월지 계절에 따른 일간 오행의 상태
    var STATE_BY_BRANCH = {
      2: [1.3, 1.1, 0.7, 0.8, 0.9], 3: [1.3, 1.1, 0.7, 0.8, 0.9],       // 인·묘 = 봄
      5: [0.9, 1.3, 1.1, 0.7, 0.8], 6: [0.9, 1.3, 1.1, 0.7, 0.8],       // 사·오 = 여름
      8: [0.7, 0.8, 0.9, 1.3, 1.1], 9: [0.7, 0.8, 0.9, 1.3, 1.1],       // 신·유 = 가을
      11: [1.1, 0.7, 0.8, 0.9, 1.3], 0: [1.1, 0.7, 0.8, 0.9, 1.3],      // 해·자 = 겨울
      4: [0.8, 0.9, 1.3, 1.1, 0.7], 10: [0.8, 0.9, 1.3, 1.1, 0.7],
      1: [0.8, 0.9, 1.3, 1.1, 0.7], 7: [0.8, 0.9, 1.3, 1.1, 0.7]        // 진·술·축·미 = 환절기
    };
    var STATE_NAME = { 1.3: '왕', 1.1: '상', 0.9: '휴', 0.8: '수', 0.7: '사' };
    var daysState = STATE_BY_BRANCH[monthBranch];
    var dayElem = STEM_ELEM[dayStem];
    var monthState = STATE_NAME[daysState[dayElem]];

    var supportElems = [dayElem, inverseGen(dayElem)];
    var total = 0, support = 0;
    var weigh = [
      [STEM_ELEM[yearStem], 1], [BRANCH_ELEM[yearBranch], 1],
      [STEM_ELEM[monthStem], 1], [BRANCH_ELEM[monthBranch], 3],
      [STEM_ELEM[dayStem], 1], [BRANCH_ELEM[dayBranch], 1.5]
    ];
    if (hourPillar) { weigh.push([STEM_ELEM[hourPillar.stem], 1]); weigh.push([BRANCH_ELEM[hourPillar.branch], 1]); }
    weigh.forEach(function (w) {
      var v = w[1] * daysState[w[0]];
      total += v;
      if (supportElems.indexOf(w[0]) >= 0) support += v;
    });
    var ratio = total ? support / total : 0;
    var strength = ratio >= 0.58 ? '신강' : (ratio >= 0.45 ? '중화' : '신약');

    // 절기 경계 주의 안내 (입절 ±12시간 이내)
    var nearTerm = null;
    for (var n = 0; n < bounds.length; n++) {
      if (Math.abs(bounds[n].t - birthMs) < 12 * 3600 * 1000) {
        nearTerm = { name: TERM_NAMES[TERM_MONTH.indexOf(bounds[n].month)] || '절기', t: bounds[n].t };
        break;
      }
    }

    return {
      input: { y: y, m: m, d: d, siIndex: siIndex },
      year: solarYear, monthNum: monthNum, monthTerm: monthTerm,
      pillars: pillars, tg: tg,
      monthStem: monthStem, monthBranch: monthBranch,
      dayStem: dayStem, dayBranch: dayBranch, dayElem: dayElem,
      counts: counts, groups: groups,
      monthState: monthState, strength: strength, ratio: ratio,
      nearTerm: nearTerm,
      names: {
        stems: STEMS, branches: BRANCHES, stHanja: ST_HANJA, brHanja: BR_HANJA,
        elems: ELEMS, elemHanja: ELEM_HANJA
      }
    };
  }

  // 오늘의 일진 (안내용)
  function todayIljin(now) {
    var idx = ((jdn(now.y, now.m, now.d) + 49) % 60 + 60) % 60;
    return STEMS[idx % 10] + BRANCHES[idx % 12];
  }

  global.Saju = {
    compute: computeSaju,
    todayIljin: todayIljin,
    STEMS: STEMS, BRANCHES: BRANCHES, ST_HANJA: ST_HANJA, BR_HANJA: BR_HANJA,
    ELEMS: ELEMS, STEM_ELEM: STEM_ELEM, BRANCH_ELEM: BRANCH_ELEM,
    tenGodStem: tenGodStem, tenGodBranch: tenGodBranch
  };
})(typeof window !== 'undefined' ? window : globalThis);
