/* ============================================================
   팩폭사주 무료 맛보기 — 만세력 계산 엔진
   - 년주: 입춘 시각 기준 (절기 데이터: sterms.js, KST)
   - 월주: 12절(입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설·소한) 기준
   - 일주: 60갑자 순환 (JDN 방식)
   - 시주: 2시간 단위 시진 + 오서둔(五鼠遁)
   - 지지 십성: 지장간 본기(本氣) 천간 기준 (음양은 본기 천간의 음양)
   - 격국: 월지 본기 십성 · 강약(억부) · 용신/희신/기신/구신
   - 2027 정미년 월건 12칸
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
  // 지지 본기(本氣) 천간 — 자계 축기 인갑 묘을 진무 사병 오정 미기 신경 유신 술무 해임
  var BRANCH_MAIN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];

  var GEN = [1, 2, 3, 4, 0];   // 상생: 목→화→토→금→수→목
  var CTRL = [2, 3, 4, 0, 1];  // 상극: 목→토→수→화→금→목

  function inverseGen(a) { for (var i = 0; i < 5; i++) if (GEN[i] === a) return i; return -1; }
  function inverseCtrl(a) { for (var i = 0; i < 5; i++) if (CTRL[i] === a) return i; return -1; }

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
  // 지지는 본기 천간으로 십성을 냅니다 (예: 해 → 임수 → 갑목에게 편인)
  function tenGodBranch(dayStem, branch) { return tenGodStem(dayStem, BRANCH_MAIN[branch]); }
  function tenGodGroup(name) {
    if (name === '비견' || name === '겁재') return '비겁';
    if (name === '식신' || name === '상관') return '식상';
    if (name === '편재' || name === '정재') return '재성';
    if (name === '편관' || name === '정관') return '관성';
    return '인성';
  }
  // 오행 → 십성(일간 기준)
  function tenGodOfElem(dayStem, elem) {
    var de = STEM_ELEM[dayStem];
    if (elem === de) return '비겁';
    if (GEN[de] === elem) return '식상';
    if (CTRL[de] === elem) return '재성';
    if (CTRL[elem] === de) return '관성';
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
  function termDate(y, i) {
    var row = global.STERM && global.STERM[String(y)];
    if (!row) return null;
    var s = row.split(' ')[i];
    if (!s) return null;
    return { m: +s.slice(0, 2), d: +s.slice(2, 4), hh: +s.slice(4, 6), mm: +s.slice(6, 8) };
  }

  // ---------- 월령(왕상휴사) ----------
  var STATE_BY_BRANCH = {
    2: [1.3, 1.1, 0.7, 0.8, 0.9], 3: [1.3, 1.1, 0.7, 0.8, 0.9],       // 인·묘 = 봄
    5: [0.9, 1.3, 1.1, 0.7, 0.8], 6: [0.9, 1.3, 1.1, 0.7, 0.8],       // 사·오 = 여름
    8: [0.7, 0.8, 0.9, 1.3, 1.1], 9: [0.7, 0.8, 0.9, 1.3, 1.1],       // 신·유 = 가을
    11: [1.1, 0.7, 0.8, 0.9, 1.3], 0: [1.1, 0.7, 0.8, 0.9, 1.3],      // 해·자 = 겨울
    4: [0.8, 0.9, 1.3, 1.1, 0.7], 10: [0.8, 0.9, 1.3, 1.1, 0.7],
    1: [0.8, 0.9, 1.3, 1.1, 0.7], 7: [0.8, 0.9, 1.3, 1.1, 0.7]        // 진·술·축·미 = 환절기
  };
  var STATE_NAME = { 1.3: '왕', 1.1: '상', 0.9: '휴', 0.8: '수', 0.7: '사' };

  var SEASON_BY_BRANCH = ['겨울', '겨울', '봄', '봄', '환절기', '여름', '여름', '여름', '가을', '가을', '환절기', '겨울'];

  // 조후(調候) — 계절이 요구하는 오행 (한난조습 보정)
  // 인·묘 → 화(개화), 사·오 → 수(식힘), 신·유 → 화(제련), 해·자 → 화(온기)
  // 진 → 목(새 봄), 미 → 수(마른 흙), 술 → 목(다음 봄), 축 → 화(언 땅을 풀음)
  var JOHU_NEED = { 2: 1, 3: 1, 5: 4, 6: 4, 8: 1, 9: 1, 11: 1, 0: 1, 4: 0, 7: 4, 10: 0, 1: 1 };

  var GYEOK_NAME = {
    '비견': '건록격', '겁재': '양인격', '식신': '식신격', '상관': '상관격',
    '편재': '편재격', '정재': '정재격', '편관': '편관격', '정관': '정관격',
    '편인': '편인격', '정인': '정인격'
  };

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

    // 일주 — 60갑자 (자정 기준)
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

    var daysState = STATE_BY_BRANCH[monthBranch];
    var dayElem = STEM_ELEM[dayStem];
    var monthState = STATE_NAME[daysState[dayElem]];

    // 오행 세력 (월령 가중: 월지 3, 일지 1.5, 나머지 1)
    var supportElems = [dayElem, inverseGen(dayElem)];
    var elemScore = [0, 0, 0, 0, 0];
    var total = 0, support = 0;
    var weigh = [
      [STEM_ELEM[yearStem], 1], [BRANCH_ELEM[yearBranch], 1],
      [STEM_ELEM[monthStem], 1], [BRANCH_ELEM[monthBranch], 3],
      [STEM_ELEM[dayStem], 1], [BRANCH_ELEM[dayBranch], 1.5]
    ];
    if (hourPillar) { weigh.push([STEM_ELEM[hourPillar.stem], 1]); weigh.push([BRANCH_ELEM[hourPillar.branch], 1]); }
    weigh.forEach(function (w) {
      var v = w[1] * daysState[w[0]];
      elemScore[w[0]] += v;
      total += v;
      if (supportElems.indexOf(w[0]) >= 0) support += v;
    });
    for (var e = 0; e < 5; e++) elemScore[e] = Math.round(elemScore[e] * 10) / 10;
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

    var sj = {
      input: { y: y, m: m, d: d, siIndex: siIndex },
      year: solarYear, monthNum: monthNum, monthTerm: monthTerm,
      pillars: pillars, tg: tg,
      monthStem: monthStem, monthBranch: monthBranch,
      dayStem: dayStem, dayBranch: dayBranch, dayElem: dayElem,
      dayIdx: dIdx,
      counts: counts, groups: groups,
      elemScore: elemScore, season: SEASON_BY_BRANCH[monthBranch],
      monthState: monthState, strength: strength, ratio: ratio,
      nearTerm: nearTerm,
      names: {
        stems: STEMS, branches: BRANCHES, stHanja: ST_HANJA, brHanja: BR_HANJA,
        elems: ELEMS, elemHanja: ELEM_HANJA
      }
    };

    sj.gyeok = gyeokguk(sj);
    sj.yong = pickYongsin(sj);
    sj.year2027 = yearPillar2027(sj);
    sj.months2027 = months2027(sj);
    return sj;
  }

  // ---------- 격국 ----------
  function gyeokguk(sj) {
    var tgBr = sj.tg.month.branch;
    return {
      tg: tgBr,
      name: GYEOK_NAME[tgBr] || (tgBr + '격'),
      group: tenGodGroup(tgBr),
      branch: sj.monthBranch,
      mainStem: BRANCH_MAIN[sj.monthBranch]
    };
  }

  // ---------- 용신 (억부 + 조후) ----------
  function pickYongsin(sj) {
    var de = sj.dayElem, cnt = sj.counts;
    var johu = JOHU_NEED[sj.monthBranch];
    var weak = sj.strength === '신약';
    var food = GEN[de];               // 식상
    var wealth = CTRL[de];            // 재성
    var power = inverseCtrl(de);      // 관성
    var resource = inverseGen(de);    // 인성

    var order = weak ? [resource, de] : [food, wealth, power];
    function score(el) {
      var s = 0, c = cnt[el];
      s += (c === 0 ? 3 : c === 1 ? 2 : c === 2 ? 1 : 0);
      if (el === johu) s += 4;
      if (c >= 3) s -= 2;
      return s;
    }
    var best = order[0], bestScore = -99;
    order.forEach(function (el) {
      var s = score(el);
      if (s > bestScore) { bestScore = s; best = el; }
    });
    var yong = best;

    var hee = inverseGen(yong);                 // 용신을 살리는 기운
    if (hee === de && cnt[de] >= 3) hee = GEN[yong];  // 신강한 비겁은 희신에서 제외
    var gi = inverseCtrl(yong);                 // 용신을 극하는 기운
    var gu = inverseGen(gi);                    // 기신을 살리는 기운
    if (hee === gi) hee = GEN[gi];
    if (gu === yong) gu = -1;

    return {
      yong: yong, hee: hee, gi: gi, gu: gu,
      johu: johu, season: sj.season,
      weak: weak,
      basis: { food: food, wealth: wealth, power: power, resource: resource, score: bestScore },
      role: { food: '식상', wealth: '재성', power: '관성', resource: '인성' }
    };
  }

  // ---------- 2027 정미년 ----------
  var Y2027 = { stem: 3, branch: 7, year: 2027 }; // 정미

  function yearPillar2027(sj) {
    return {
      year: 2027, stem: Y2027.stem, branch: Y2027.branch,
      ganji: STEMS[Y2027.stem] + BRANCHES[Y2027.branch],
      hanja: ST_HANJA[Y2027.stem] + BR_HANJA[Y2027.branch],
      stemTg: tenGodStem(sj.dayStem, Y2027.stem),
      branchTg: tenGodBranch(sj.dayStem, Y2027.branch)
    };
  }

  function months2027(sj) {
    var out = [];
    var yong = sj.yong.yong, hee = sj.yong.hee, gi = sj.yong.gi, gu = sj.yong.gu;
    for (var m = 1; m <= 12; m++) {
      var stem = (2 * Y2027.stem + m + 1) % 10;
      var branch = (m + 1) % 12;
      var sE = STEM_ELEM[stem], bE = BRANCH_ELEM[branch];
      var score = 0;
      [sE, bE].forEach(function (el) {
        if (el === yong) score += 2;
        else if (el === hee) score += 1;
        else if (el === gi) score -= 2;
        else if (el === gu) score -= 1;
      });
      if (sj.counts[sE] >= 3 && sE !== yong) score -= 1;
      var tone = score >= 2 ? 'good' : (score <= -1 ? 'careful' : 'flat');

      // 월건 1월 = 인월(입춘~경칩) … 11월 = 자월(대설~소한), 12월 = 축월(소한~입춘)
      var from = m === 12 ? termDate(2028, 0) : termDate(2027, m);
      var to = m === 11 ? termDate(2028, 0) : (m === 12 ? termDate(2028, 1) : termDate(2027, m + 1));
      out.push({
        m: m, stem: stem, branch: branch,
        ganji: STEMS[stem] + BRANCHES[branch],
        hanja: ST_HANJA[stem] + BR_HANJA[branch],
        stemTg: tenGodStem(sj.dayStem, stem),
        branchTg: tenGodBranch(sj.dayStem, branch),
        score: score, tone: tone,
        from: from, to: to,
        period: from && to ? (from.m + '/' + from.d + '~' + to.m + '/' + to.d) : ''
      });
    }
    return out;
  }

  // 오늘의 일진 (안내용)
  function todayIljin(now) {
    var idx = ((jdn(now.y, now.m, now.d) + 49) % 60 + 60) % 60;
    return STEMS[idx % 10] + BRANCHES[idx % 12];
  }

  global.Saju = {
    compute: computeSaju,
    todayIljin: todayIljin,
    jdn: jdn,
    tenGodOfElem: tenGodOfElem,
    STEMS: STEMS, BRANCHES: BRANCHES, ST_HANJA: ST_HANJA, BR_HANJA: BR_HANJA,
    ELEMS: ELEMS, ELEM_HANJA: ELEM_HANJA,
    STEM_ELEM: STEM_ELEM, BRANCH_ELEM: BRANCH_ELEM, BRANCH_MAIN: BRANCH_MAIN,
    tenGodStem: tenGodStem, tenGodBranch: tenGodBranch,
    GYEOK_NAME: GYEOK_NAME, JOHU_NEED: JOHU_NEED
  };
})(typeof window !== 'undefined' ? window : globalThis);
