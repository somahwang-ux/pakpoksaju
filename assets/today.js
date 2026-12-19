/* ============================================================
   팩폭사주 — 오늘의 운세 계산 (Phase 1)
   · 오늘(KST) 60갑자 일진
   · 내 명식 일간(천간 십성) · 일지/월지(삼합·반합·육합·충·형·파·해) 상호작용
   · 총운 / 재물·일 / 대인관계 / 오늘의 한 줄 행동 조언
   만세력 엔진(engine.js)의 Saju 전역을 그대로 사용합니다.
   ============================================================ */
(function (global) {
  'use strict';

  var S = global.Saju;

  var ELEMS = ['목', '화', '토', '금', '수'];
  var ELEM_HANJA = ['木', '火', '土', '金', '水'];
  var ELEM_CLASS = ['mok', 'hwa', 'to', 'geum', 'su'];
  var STEM_ELEM = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  var BRANCH_ELEM = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  var GEN = [1, 2, 3, 4, 0];   // 상생: 목→화→토→금→수→목
  var CTRL = [2, 3, 4, 0, 1];  // 상극: 목→토→수→화→금→목

  function elemOfStem(i) { return STEM_ELEM[i]; }
  function elemOfBranch(i) { return BRANCH_ELEM[i]; }
  function yinYangStem(i) { return i % 2 === 0 ? '양' : '음'; }
  function yinYangBranch(i) { return i % 2 === 0 ? '양' : '음'; }

  /* ───────── 지지 관계 ───────── */
  // 육합: 자축 인해 묘술 진유 사신 오미
  var YUKHAP = { 0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6 };
  // 충: 자오 축미 인신 묘유 진술 사해
  var CHUNG = { 0: 6, 6: 0, 1: 7, 7: 1, 2: 8, 8: 2, 3: 9, 9: 3, 4: 10, 10: 4, 5: 11, 11: 5 };
  // 육파: 자유 축진 인해 묘오 사신 술미
  var PA = { 0: 9, 9: 0, 1: 4, 4: 1, 2: 11, 11: 2, 3: 6, 6: 3, 5: 8, 8: 5, 10: 7, 7: 10 };
  // 육해: 자미 축오 인사 묘진 신해 유술
  var HAE = { 0: 7, 7: 0, 1: 6, 6: 1, 2: 5, 5: 2, 3: 4, 4: 3, 8: 11, 11: 8, 9: 10, 10: 9 };
  // 형: 인사신 · 축술미 · 자묘 · 자형(진진 오오 유유 해해)
  var HYEONG_PAIRS = {
    '2-5': 1, '5-8': 1, '8-2': 1,
    '1-10': 1, '10-7': 1, '7-1': 1,
    '0-3': 1, '3-0': 1,
    '4-4': 1, '6-6': 1, '9-9': 1, '11-11': 1
  };
  // 삼합: 신자진(수) 해묘미(목) 인오술(화) 사유축(금)
  var SAMHAP = [
    { members: [8, 0, 4], elem: 4, name: '신자진 수국(水局)' },
    { members: [11, 3, 7], elem: 0, name: '해묘미 목국(木局)' },
    { members: [2, 6, 10], elem: 1, name: '인오술 화국(火局)' },
    { members: [5, 9, 1], elem: 3, name: '사유축 금국(金局)' }
  ];

  var REL_META = {
    '삼합': { good: true, score: 3, text: '세 글자가 모여 국을 이루는 삼합입니다. 사람과 일이 한 방향으로 뭉쳐 큰 힘이 실리는 날입니다.' },
    '육합': { good: true, score: 2, text: '서로 끌어당기는 육합입니다. 가까운 인연이 붙고 일이 부드럽게 풀립니다.' },
    '반합': { good: true, score: 1, text: '두 글자가 만나 반합을 이룹니다. 한쪽에서 도움이나 기회가 걸려 들어옵니다.' },
    '충': { good: false, score: -2, text: '정면으로 부딪히는 충입니다. 갑작스러운 변동·이동·말다툼을 조심하세요.' },
    '형': { good: false, score: -1.5, text: '얽히고 솟구치는 형입니다. 절차와 감정을 한 번 더 확인해야 풀립니다.' },
    '파': { good: false, score: -1, text: '작은 균열이 생기는 파입니다. 약속과 서류의 세부를 다시 보세요.' },
    '해': { good: false, score: -1, text: '뒤에서 틀어지기 쉬운 해입니다. 오해를 살 말은 삼가세요.' }
  };

  var PALACE = {
    day: { name: '일지', sub: '배우자궁·내 자리' },
    month: { name: '월지', sub: '사회궁·일터' },
    year: { name: '년지', sub: '윗사람·초년' },
    hour: { name: '시지', sub: '자녀·노년' }
  };
  var PALACE_ORDER = ['day', 'month', 'year', 'hour'];

  /* ───────── 오늘 일진 ───────── */
  function iljinOf(date) {
    var idx = ((S.jdn(date.y, date.m, date.d) + 49) % 60 + 60) % 60;
    var stem = idx % 10, branch = idx % 12;
    return {
      idx: idx, stem: stem, branch: branch,
      stemKr: S.STEMS[stem], branchKr: S.BRANCHES[branch],
      stemHanja: S.ST_HANJA[stem], branchHanja: S.BR_HANJA[branch],
      ganji: S.STEMS[stem] + S.BRANCHES[branch],
      hanja: S.ST_HANJA[stem] + S.BR_HANJA[branch],
      stemElem: STEM_ELEM[stem], branchElem: BRANCH_ELEM[branch],
      stemElemKr: ELEMS[STEM_ELEM[stem]], branchElemKr: ELEMS[BRANCH_ELEM[branch]],
      stemElemHanja: ELEM_HANJA[STEM_ELEM[stem]], branchElemHanja: ELEM_HANJA[BRANCH_ELEM[branch]],
      stemElemClass: ELEM_CLASS[STEM_ELEM[stem]], branchElemClass: ELEM_CLASS[BRANCH_ELEM[branch]],
      stemYinYang: yinYangStem(stem), branchYinYang: yinYangBranch(branch)
    };
  }

  /* 천간·지지 오행의 흐름 한 줄 */
  function elemFlow(se, be) {
    if (se === be) return '천간과 지지가 같은 ' + ELEMS[se] + ' 기운으로 뭉친 날입니다';
    if (GEN[be] === se) return ELEMS[be] + '(' + ELEM_HANJA[be] + ') 기운이 ' + ELEMS[se] + '(' + ELEM_HANJA[se] + ') 기운을 키워 주는 상생의 날입니다';
    if (GEN[se] === be) return ELEMS[se] + '(' + ELEM_HANJA[se] + ') 기운이 ' + ELEMS[be] + '(' + ELEM_HANJA[be] + ') 기운으로 흘러나가는 날입니다';
    if (CTRL[be] === se) return ELEMS[be] + '(' + ELEM_HANJA[be] + ') 기운이 ' + ELEMS[se] + '(' + ELEM_HANJA[se] + ') 기운을 누르는 날입니다';
    if (CTRL[se] === be) return ELEMS[se] + '(' + ELEM_HANJA[se] + ') 기운이 ' + ELEMS[be] + '(' + ELEM_HANJA[be] + ') 기운을 다스리는 날입니다';
    return ELEMS[se] + ' 기운과 ' + ELEMS[be] + ' 기운이 함께 도는 날입니다';
  }

  var STEM_DAY_LINE = [
    '목의 기운이 도는 날 — 시작·배움·관계의 싹을 틔우기에 좋고, 결론을 서두르면 흔들립니다.',
    '화의 기운이 도는 날 — 표현·소통·드러냄에 힘이 붙고, 감정이 과열되지 않게 속도를 조절하세요.',
    '토의 기운이 도는 날 — 정리·중재·기반 다지기에 좋고, 큰 변동은 잠시 미루는 편이 낫습니다.',
    '금의 기운이 도는 날 — 결단·정리·규칙 세우기에 좋고, 말이 날카로워지지 않게 다듬으세요.',
    '수의 기운이 도는 날 — 생각·휴식·정보 수집에 좋고, 결정은 한 박자 늦춰도 됩니다.'
  ];

  /* 명식이 없을 때 보여 줄 오늘 일진 개요 */
  function overview(t) {
    var lines = [];
    lines.push(elemFlow(t.stemElem, t.branchElem) + '.');
    lines.push(STEM_DAY_LINE[t.stemElem]);
    return {
      flow: elemFlow(t.stemElem, t.branchElem),
      stemLine: STEM_DAY_LINE[t.stemElem],
      text: lines.join(' ')
    };
  }

  /* ───────── 지지 관계 계산 ───────── */
  function pairRels(tb, nb) {
    var out = [];
    if (YUKHAP[tb] === nb) out.push('육합');
    if (CHUNG[tb] === nb) out.push('충');
    if (HYEONG_PAIRS[tb + '-' + nb]) out.push('형');
    if (PA[tb] === nb) out.push('파');
    if (HAE[tb] === nb) out.push('해');
    return out;
  }

  function samhapRels(tb, natalBranches) {
    var out = [];
    var set = {};
    natalBranches.forEach(function (b) { set[b] = true; });
    SAMHAP.forEach(function (g) {
      if (g.members.indexOf(tb) < 0) return;
      var others = g.members.filter(function (x) { return x !== tb; });
      var present = others.filter(function (x) { return set[x]; });
      if (present.length === 2) {
        out.push({ type: '삼합', group: g, natalBranch: present[0], otherBranch: present[1] });
      } else if (present.length === 1) {
        out.push({ type: '반합', group: g, natalBranch: present[0] });
      }
    });
    return out;
  }

  /* ───────── 십성 ───────── */
  function tenGodGroup(name) {
    if (name === '비견' || name === '겁재') return '비겁';
    if (name === '식신' || name === '상관') return '식상';
    if (name === '편재' || name === '정재') return '재성';
    if (name === '편관' || name === '정관') return '관성';
    return '인성';
  }

  var TG_COPY = {
    '비겁': {
      summary: '오늘 천간은 나와 같은 기운(비겁)입니다. 내 고집과 추진력이 앞서, 남의 조언이 귀에 잘 안 들어오는 날입니다.',
      work: '내 힘으로 밀어붙이는 날입니다. 다만 동업·공동 작업의 몫 계산이나 충동 지출은 한 번 더 확인하세요. 나가는 돈은 친분이 아니라 숫자로 막습니다.',
      people: '친구·동료와 가까워지기 쉽지만, 같은 자리를 두고 겨루면 감정이 상합니다. 오늘은 주장을 세우기보다 역할을 나누는 편이 낫습니다.',
      action: {
        good: '내가 맡은 일 하나를 눈에 보이게 끝내고, 동료의 몫은 먼저 물어보세요.',
        flat: '큰 결정은 미루고, 지출 한 건은 장바구니에서 하루 재우세요.',
        careful: '남의 말을 끊지 말고 끝까지 듣는 것만으로 오늘은 이깁니다.'
      }
    },
    '식상': {
      summary: '오늘 천간은 내가 밖으로 뻗는 기운(식상)입니다. 생각이 말·글·작업물로 잘 나오는 대신, 말이 날카로워지기 쉽습니다.',
      work: '아이디어를 꺼내고 형태로 만드는 데 좋은 날입니다. 다만 윗사람·규칙 앞에서는 표현을 한 단계 부드럽게 다듬어 얹으세요.',
      people: '표현이 솔직하게 나와 호감을 사기 쉽습니다. 동시에 정곡을 찌르는 말은 상대의 체면을 건드릴 수 있어요.',
      action: {
        good: '미뤄 둔 글·기획·콘텐츠 하나를 오늘 오전에 꺼내 보이세요.',
        flat: '하고 싶은 말은 세 줄로 정리해, 사실과 감정을 나눠 전하세요.',
        careful: '정곡을 찌르고 싶은 말은 참고, 할 일과 마감만 적어 두세요.'
      }
    },
    '재성': {
      summary: '오늘 천간은 나에게 결과·돈으로 붙는 기운(재성)입니다. 실무와 셈에 눈이 밝아지고 현실적인 판단이 빠른 날입니다.',
      work: '거래·견적·정산·미팅처럼 숫자와 마감이 걸린 일에 힘이 실립니다. 계약서와 금액은 눈으로 한 번 더 읽으세요.',
      people: '실리 위주로 사람을 보게 됩니다. 선의와 계산을 구분해 두면 깔끔하게 풀립니다.',
      action: {
        good: '미뤄 둔 정산·견적·예약 확인을 오늘 오전에 끝내세요.',
        flat: '계약·결제는 조건을 한 번 더 확인하고, 큰 지출은 내일로 미루세요.',
        careful: '돈이 걸린 약속은 오늘 새로 만들지 말고, 나가는 돈부터 막으세요.'
      }
    },
    '관성': {
      summary: '오늘 천간은 나를 규칙과 자리로 누르는 기운(관성)입니다. 책임·평가·마감이 얹히는 대신, 예의와 절차에 올라서면 인정받는 날입니다.',
      work: '윗사람·기관·고객의 요구가 앞에 놓입니다. 규칙과 문서를 그대로 따르면 실수가 줄고, 넘치는 자신감은 화를 부릅니다.',
      people: '어른·상사와의 관계가 핵심입니다. 말보다 예의가 되는 자리입니다.',
      action: {
        good: '미뤄 둔 보고·확인·결재를 오늘 오전에 올리세요.',
        flat: '마감·규정·서류를 한 번 점검하고, 약속 시간보다 5분 일찍 움직이세요.',
        careful: '윗사람과의 충돌은 오늘 피하고, 지시는 받은 대로 확인만 하세요.'
      }
    },
    '인성': {
      summary: '오늘 천간은 나를 채워 주는 기운(인성)입니다. 공부·정리·회복에 좋고, 생각이 많아져 실행이 늦어지기 쉬운 날입니다.',
      work: '자료 조사·공부·문서 정리에 힘이 붙습니다. 다만 계획만 세우다 하루가 가니, 작은 결과물을 하나 정해 두세요.',
      people: '윗사람·스승·어머니 같은 기운이 도와줍니다. 먼저 도움을 청하면 잘 받아 주는 날입니다.',
      action: {
        good: '배우고 싶었던 자료 하나를 끝까지 읽고, 한 줄 메모로 남기세요.',
        flat: '생각이 길어지면 10분 안에 움직일 수 있는 일 하나부터 시작하세요.',
        careful: '고민을 혼자 늘리지 말고, 믿을 사람에게 한 번만 상담하세요.'
      }
    }
  };

  var LEVEL = {
    good: { key: 'good', label: '순항', title: '흐름이 앞으로 나아가는 날', lead: '오늘은 흐름이 앞으로 나아가는 날입니다.' },
    flat: { key: 'flat', label: '무난', title: '평소 결대로 가면 되는 날', lead: '오늘은 평소 결대로 가면 되는 날입니다.' },
    careful: { key: 'careful', label: '주의', title: '한 박자 천천히 가는 게 이득인 날', lead: '오늘은 한 박자 천천히 가는 게 이득인 날입니다.' }
  };

  /* ───────── 용신·희신·기신과 오늘 기운 ───────── */
  function yongLine(sj, t) {
    var y = sj.yong;
    var els = [t.stemElem, t.branchElem];
    var hits = [];
    if (els.indexOf(y.yong) >= 0) hits.push({ el: y.yong, txt: '용신' });
    if (els.indexOf(y.hee) >= 0) hits.push({ el: y.hee, txt: '희신' });
    if (els.indexOf(y.gi) >= 0) hits.push({ el: y.gi, txt: '기신' });
    if (y.gu >= 0 && els.indexOf(y.gu) >= 0) hits.push({ el: y.gu, txt: '구신' });
    if (!hits.length) {
      return '오늘 일진의 기운은 이 사주의 용신(' + ELEMS[y.yong] + ')·기신(' + ELEMS[y.gi]
        + ') 어느 쪽에도 크게 기울지 않았습니다.';
    }
    var good = [], bad = [];
    hits.forEach(function (h) {
      var s = ELEMS[h.el] + '(' + ELEM_HANJA[h.el] + ') 기운이 ' + h.txt + ' 자리에 닿습니다';
      if (h.txt === '용신' || h.txt === '희신') good.push(s);
      else bad.push(s);
    });
    var out = [];
    if (good.length) out.push('오늘 일진은 ' + good.join(', ') + '.');
    if (bad.length) out.push('동시에 ' + bad.join(', ') + '.');
    return out.join(' ');
  }

  function yongScore(sj, t) {
    var y = sj.yong, sc = 0;
    [t.stemElem, t.branchElem].forEach(function (el) {
      if (el === y.yong) sc += 2;
      else if (el === y.hee) sc += 1;
      else if (el === y.gi) sc -= 2;
      else if (y.gu >= 0 && el === y.gu) sc -= 1;
    });
    return sc;
  }

  /* ───────── 핵심: 명식과 오늘 일진의 상호작용 ───────── */
  function analyze(sj, t) {
    var p = sj.pillars;
    var natalBranches = [p.year.branch, p.month.branch, p.day.branch];
    if (p.hour) natalBranches.push(p.hour.branch);

    var relsByPalace = { day: [], month: [], year: [], hour: [] };
    var all = [];
    var natalSet = {};
    natalBranches.forEach(function (b) { natalSet[b] = true; });

    PALACE_ORDER.forEach(function (pal) {
      if (!p[pal]) return;
      var nb = p[pal].branch;
      pairRels(t.branch, nb).forEach(function (type) {
        var m = REL_META[type];
        var rel = {
          palace: pal, type: type, natalBranch: nb,
          label: S.BRANCHES[t.branch] + S.BRANCHES[nb] + ' ' + type,
          good: m.good, score: m.score, text: m.text
        };
        relsByPalace[pal].push(rel);
        all.push(rel);
      });
    });

    // 삼합·반합 (오늘 지지 + 원국 지지 조합)
    samhapRels(t.branch, natalBranches).forEach(function (sr) {
      var pal = null;
      PALACE_ORDER.forEach(function (pp) {
        if (pal || !p[pp]) return;
        if (p[pp].branch === sr.natalBranch) pal = pp;
      });
      if (!pal) pal = 'day';
      var m = REL_META[sr.type];
      var label;
      if (sr.type === '삼합') {
        label = S.BRANCHES[sr.natalBranch] + S.BRANCHES[sr.otherBranch] + S.BRANCHES[t.branch] + ' 삼합';
      } else {
        label = S.BRANCHES[t.branch] + S.BRANCHES[sr.natalBranch] + ' 반합';
      }
      var rel = {
        palace: pal, type: sr.type, natalBranch: sr.natalBranch,
        label: label, groupName: sr.group.name, groupElem: sr.group.elem,
        good: m.good, score: m.score, text: m.text
      };
      relsByPalace[pal].push(rel);
      all.push(rel);
    });

    // 점수
    var relScore = 0;
    all.forEach(function (r) {
      if (r.palace === 'day' || r.palace === 'month') relScore += r.score;
      else relScore += r.score * 0.5;
    });
    var tgName = S.tenGodStem(sj.dayStem, t.stem);
    var tgGroup = tenGodGroup(tgName);
    var tgScore = (tgGroup === '식상' || tgGroup === '재성') ? 1 : (tgGroup === '인성' ? 0.5 : 0);
    var total = relScore + yongScore(sj, t) + tgScore;
    var level = total >= 3 ? 'good' : (total <= -1 ? 'careful' : 'flat');

    var copy = TG_COPY[tgGroup];
    var lv = LEVEL[level];
    var ys = yongLine(sj, t);

    // 일지·월지 관계 문장
    var dayRels = relsByPalace.day;
    var monthRels = relsByPalace.month;
    var otherRels = relsByPalace.year.concat(relsByPalace.hour);
    var goodMain = dayRels.concat(monthRels).filter(function (r) { return r.good; });
    var badMain = dayRels.concat(monthRels).filter(function (r) { return !r.good; });

    var relSummary;
    if (!dayRels.length && !monthRels.length) {
      relSummary = '일지·월지와 오늘 일진 사이에는 합·충·형·파·해가 없습니다. 원국 그대로 잔잔하게 흐르는 날입니다.';
    } else {
      var bits = [];
      if (goodMain.length) {
        bits.push(goodMain.map(function (r) { return r.label; }).join(', ') + '이 기운을 붙여 줍니다');
      }
      if (badMain.length) {
        bits.push(badMain.map(function (r) { return r.label; }).join(', ') + '이 지나가니 그 자리의 말과 약속을 한 번 더 살피세요');
      }
      relSummary = bits.join('. ') + '.';
    }

    var summary = lv.lead + ' ' + copy.summary + ' ' + relSummary + ' ' + ys;

    var work = copy.work;
    if (level === 'careful') work += ' 오늘은 새로운 지출·계약·확장보다 지키는 쪽이 이득입니다.';
    else if (level === 'good') work += ' 흐름이 좋으니 미뤄 둔 실무 하나는 오늘 밀어붙여도 됩니다.';

    var people = copy.people;
    if (dayRels.some(function (r) { return r.type === '충'; })) {
      people += ' 특히 일지에 충이 걸려 가까운 사람과 부딪히기 쉽습니다. 말을 한 번 더 골라 하세요.';
    } else if (dayRels.some(function (r) { return r.type === '육합' || r.type === '삼합' || r.type === '반합'; })) {
      people += ' 일지에 합이 걸려 가까운 인연에서 도움과 온기가 들어옵니다. 먼저 손을 내밀어 보세요.';
    }
    if (monthRels.some(function (r) { return r.type === '형' || r.type === '파' || r.type === '해'; })) {
      people += ' 월지에는 틀어짐이 있어 일터·동료 사이의 오해를 조심하세요.';
    }

    var action = copy.action[level];

    return {
      hasProfile: true,
      today: t,
      stemTg: tgName,
      stemTgGroup: tgGroup,
      stemTgLine: '오늘 천간 ' + t.stemKr + '(' + t.stemHanja + ')은 '
        + sj.names.stems[sj.dayStem] + '(' + S.ST_HANJA[sj.dayStem] + ') 일간에게 ' + tgName + '입니다.',
      relsByPalace: relsByPalace,
      rels: all,
      relScore: relScore,
      yongScore: yongScore(sj, t),
      totalScore: total,
      level: level,
      levelLabel: lv.label,
      levelTitle: lv.title,
      yongLineText: ys,
      cards: {
        summary: summary,
        work: work,
        people: people,
        action: action
      },
      relSummary: relSummary
    };
  }

  /* 명식을 저장된 입력(달력·생년월일·시)에서 만세력으로 계산 */
  function computeFromProfile(input) {
    // input: { cal:'solar'|'lunar'|'lunar-leap', y, m, d, time }
    var y = +input.y, m = +input.m, d = +input.d;
    var si = parseInt(input.time, 10);
    if (isNaN(si) || si < -1 || si > 11) si = -1;
    if (input.cal === 'lunar' || input.cal === 'lunar-leap') {
      if (global.Lunar) {
        var r = global.Lunar.toSolar(y, m, d, input.cal === 'lunar-leap');
        if (r && r.ok) { y = r.y; m = r.m; d = r.d; }
      }
    }
    return S.compute(y, m, d, si);
  }

  global.TodayFortune = {
    iljinOf: iljinOf,
    overview: overview,
    analyze: analyze,
    computeFromProfile: computeFromProfile,
    tenGodGroup: tenGodGroup,
    elemFlow: elemFlow,
    ELEMS: ELEMS, ELEM_HANJA: ELEM_HANJA, ELEM_CLASS: ELEM_CLASS,
    TG_COPY: TG_COPY, LEVEL: LEVEL, PALACE: PALACE, PALACE_ORDER: PALACE_ORDER,
    REL_META: REL_META
  };
})(typeof window !== 'undefined' ? window : globalThis);
