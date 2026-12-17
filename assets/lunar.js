/* ============================================================
   팩폭사주 — 음력 ↔ 양력 변환 (1900~2050)
   · 데이터: 한국천문연구원(KARI) 음양력 기준 음력 월 크기·윤달 테이블
   · 외부 API·네트워크 없이 이 파일만으로 동작합니다.
   · 검증: 음력 1974-10-16 → 양력 1974-11-29, 1900~2050 전 날짜 왕복 대조
   ============================================================ */
(function (global) {
  'use strict';

  var BASE_YEAR = 1900;
  var LAST_YEAR = 2050;

  /* 한 해 = 32비트 정수
     bit 0~11  : 12월~1월의 크기 (1 = 30일, 0 = 29일)
     bit 12~15 : 윤달이 있는 달 (0 = 윤달 없음)
     bit 16    : 윤달의 크기 (1 = 30일)
     bit 17~25 : 그 음력해의 전체 일수
     bit 30    : 그 해의 양력이 윤년인지 */
  var INFO = [
    0x830084bd, 0x82c404ae, 0x82c60a57, 0x82fe554d, 0xc2c40d26, 0x82c60d95,
    0x83014655, 0x82c4056a, 0xc2c609ad, 0x8300255d, 0x82c404ae, 0x83006a5b,
    0xc2c40a4d, 0x82c40d25, 0x83005da9, 0x82c60b55, 0xc2c4056a, 0x83002ada,
    0x82c6095d, 0x830074bb, 0xc2c4049b, 0x82c40a4b, 0x83005b4b, 0x82c406a9,
    0xc2c40ad4, 0x83024bb5, 0x82c402b6, 0x82c6095b, 0xc3002537, 0x82c40497,
    0x82fe6656, 0x82c40e4a, 0xc2c60ea5, 0x830156a9, 0x82c605b5, 0x82c402b6,
    0xc30138ae, 0x82c4092e, 0x83017c8d, 0x82c40c95, 0xc2c40d4a, 0x83016d8a,
    0x82c60b69, 0x82c6056d, 0xc301425b, 0x82c4025d, 0x82c4092d, 0x83002d2b,
    0xc2c40a95, 0x83007d55, 0x82c40b4a, 0x82c60b55, 0xc3015555, 0x82c604db,
    0x82c4025b, 0x83013857, 0xc2c4052b, 0x83008a9b, 0x82c40695, 0x82c406aa,
    0xc3006aea, 0x82c60ab5, 0x82c404b6, 0x83004aae, 0xc2c60a57, 0x82c40527,
    0x82fe3726, 0x82c60d95, 0xc30076b5, 0x82c4056a, 0x82c609ad, 0x830054dd,
    0xc2c404ae, 0x82c40a4e, 0x83004d4d, 0x82c40d25, 0xc3008d59, 0x82c40b54,
    0x82c60d6a, 0x8301695a, 0xc2c6095b, 0x82c4049b, 0x83004a9b, 0x82c40a4b,
    0xc300ab27, 0x82c406a5, 0x82c406d4, 0x83026b75, 0xc2c402b6, 0x82c6095b,
    0x830054b7, 0x82c40497, 0xc2c4064b, 0x82fe374a, 0x82c60ea5, 0x830086d9,
    0xc2c605ad, 0x82c402b6, 0x8300596e, 0x82c4092e, 0xc2c40c96, 0x83004e95,
    0x82c40d4a, 0x82c60da5, 0xc3002755, 0x82c4056c, 0x83027abb, 0x82c4025d,
    0xc2c4092d, 0x83005cab, 0x82c40a95, 0x82c40b4a, 0xc3013b4a, 0x82c60b55,
    0x8300955d, 0x82c404ba, 0xc2c60a5b, 0x83005557, 0x82c4052b, 0x82c40a95,
    0xc3004b95, 0x82c406aa, 0x82c60ad5, 0x830026b5, 0xc2c404b6, 0x83006a6e,
    0x82c60a57, 0x82c40527, 0xc2fe56a6, 0x82c60d93, 0x82c405aa, 0x83003b6a,
    0xc2c6096d, 0x8300b4af, 0x82c404ae, 0x82c40a4d, 0xc3016d0d, 0x82c40d25,
    0x82c40d52, 0x83005dd4, 0xc2c60b6a, 0x82c6096d, 0x8300255b, 0x82c4049b,
    0xc3007a57, 0x82c40a4b, 0x82c40b25, 0x83015b25, 0xc2c406d4, 0x82c60ada,
    0x830138b6
  ];

  function dayNum(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 86400000); }

  /* 기준점: 음력 1900-01-01 = 양력 1900-01-31 */
  var ANCHOR_DAY = dayNum(1900, 1, 31);

  function info(year) {
    if (year < BASE_YEAR || year > LAST_YEAR) return 0;
    return INFO[year - BASE_YEAR];
  }

  function leapMonth(year) {
    var v = info(year);
    return v ? (v >> 12) & 0xF : 0;
  }

  function monthDays(year, month, isLeap) {
    var v = info(year);
    if (!v || month < 1 || month > 12) return 0;
    if (isLeap) {
      if (leapMonth(year) !== month) return 0;
      return ((v >> 16) & 1) ? 30 : 29;
    }
    return ((v >> (12 - month)) & 1) ? 30 : 29;
  }

  function yearDays(year) {
    var v = info(year);
    return v ? (v >> 17) & 0x1FF : 0;
  }

  /* 각 음력해 1월 1일의 누적 일수 */
  var CUM = (function () {
    var arr = [0];
    for (var y = BASE_YEAR; y <= LAST_YEAR; y++) arr.push(arr[arr.length - 1] + yearDays(y));
    return arr;
  })();

  function inRange(year) { return year >= BASE_YEAR && year <= LAST_YEAR; }

  /* 음력 → 양력
     반환: { ok:true, y, m, d, isLeap } 또는 { ok:false, error, leapMonth, days } */
  function toSolar(y, m, d, isLeap) {
    if (!inRange(y)) return { ok: false, error: 'range' };
    if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= 30)) return { ok: false, error: 'badDate' };

    var lm = leapMonth(y);
    if (isLeap && lm !== m) return { ok: false, error: 'noLeap', leapMonth: lm };

    var dim = monthDays(y, m, isLeap);
    if (d > dim) return { ok: false, error: 'noDay', days: dim };

    var abs = CUM[y - BASE_YEAR];
    for (var mm = 1; mm < m; mm++) {
      abs += monthDays(y, mm, false);
      if (lm === mm) abs += monthDays(y, mm, true);
    }
    if (isLeap) abs += monthDays(y, m, false);
    abs += d - 1;

    var dt = new Date((ANCHOR_DAY + abs) * 86400000);
    return { ok: true, y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), isLeap: !!isLeap };
  }

  /* 양력 → 음력 (표시용). 범위를 벗어나면 null */
  function fromSolar(y, m, d) {
    var abs = dayNum(y, m, d) - ANCHOR_DAY;
    if (abs < 0) return null;
    var ly = BASE_YEAR;
    while (ly < LAST_YEAR && abs >= CUM[ly - BASE_YEAR + 1]) ly++;
    if (abs >= CUM[ly - BASE_YEAR + 1]) return null;

    var rest = abs - CUM[ly - BASE_YEAR];
    var lm = leapMonth(ly);
    for (var mm = 1; mm <= 12; mm++) {
      var dim = monthDays(ly, mm, false);
      if (rest < dim) return { y: ly, m: mm, d: rest + 1, isLeap: false };
      rest -= dim;
      if (lm === mm) {
        dim = monthDays(ly, mm, true);
        if (rest < dim) return { y: ly, m: mm, d: rest + 1, isLeap: true };
        rest -= dim;
      }
    }
    return null;
  }

  global.Lunar = {
    BASE_YEAR: BASE_YEAR,
    LAST_YEAR: LAST_YEAR,
    leapMonth: leapMonth,
    monthDays: monthDays,
    yearDays: yearDays,
    toSolar: toSolar,
    fromSolar: fromSolar
  };
})(typeof window !== 'undefined' ? window : globalThis);
