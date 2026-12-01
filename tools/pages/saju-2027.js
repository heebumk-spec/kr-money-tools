/* ===CALC-CORE-START=== */
/* 2027 만세력 맛보기 코어 — 순수 JS 만세력 (저정밀 태양황경 기반 절기)
   기준: 일주는 60갑자 순환(2026-12-01 己酉, 1990-05-15 庚辰 대조 확인),
   연·월주는 태양 황경(입춘 315° 등) 절입 시각으로 경계를 잡는다.
   정밀 만세력 대비 절입 경계 ±수십 분 오차가 있을 수 있다. */
var SAJU = {
  stems: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'],
  stemsKo: ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'],
  branches: ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'],
  branchesKo: ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'],
  animals: ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'],
  stemElem: ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'],
  branchElem: ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'],
  stemYinYang: [1, -1, 1, -1, 1, -1, 1, -1, 1, -1], /* 1 양, -1 음 */
  /* 월 경계 절기: 태양황경(도) — 인월 시작은 입춘 315° */
  monthTerms: [
    { deg: 315, branch: 2 }, { deg: 345, branch: 3 }, { deg: 15, branch: 4 },
    { deg: 45, branch: 5 }, { deg: 75, branch: 6 }, { deg: 105, branch: 7 },
    { deg: 135, branch: 8 }, { deg: 165, branch: 9 }, { deg: 195, branch: 10 },
    { deg: 225, branch: 11 }, { deg: 255, branch: 0 }, { deg: 285, branch: 1 }
  ],
  dayAnchorJdn: 2461376,   /* 2026-12-01 (JDN) */
  dayAnchorIndex: 45,      /* 己酉 = 45 */
  dayCycleShift: 49,
  terms: {  // 2027년 주요 절입(참고 표시용, 만세력 계산값)
    '2026-11-07': '입동', '2026-12-07': '대설'
  }
};

function sajuJdn(y, m, d) {
  var a = Math.floor((14 - m) / 12), y2 = y + 4800 - a, m2 = m + 12 * a - 3;
  return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) -
    Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
}
function sajuIndex60(jdn) { return ((jdn + SAJU.dayCycleShift) % 60 + 60) % 60; }

/* 태양 겉보기 황경(도) — Meeus 저정밀 */
function sajuSunLongitude(jd) {
  var T = (jd - 2451545.0) / 36525;
  var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  var Mr = M * Math.PI / 180;
  var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mr)
    + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr)
    + 0.000289 * Math.sin(3 * Mr);
  var omega = 125.04 - 1934.136 * T;
  var lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega * Math.PI / 180);
  return ((lambda % 360) + 360) % 360;
}

/* JD(UT) → 한국시각 Date */
function sajuJdToDate(jd) {
  var ms = (jd + 0.5 - 2440587.5) * 86400000;
  return new Date(Math.round(ms) + 9 * 3600000); /* KST */
}

var _sajuTermCache = {};
/* 특정 연도에서 태양황경이 deg가 되는 시각(JD) 근사 — 이분탐색 */
function sajuTermJd(year, deg) {
  var key = year + ':' + deg;
  if (_sajuTermCache[key] !== undefined) return _sajuTermCache[key];
  var start = 2451545.0 + (year - 2000) * 365.2422 - 40;
  var lo = start, hi = start + 400;
  function diff(jd) {
    var d = sajuSunLongitude(jd) - deg;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    return d;
  }
  /* diff가 음→양으로 바뀌는 지점 탐색 */
  var step = 1;
  for (var jd = lo; jd < hi; jd += step) {
    if (diff(jd) <= 0 && diff(jd + step) > 0) {
      var a = jd, b = jd + step;
      for (var i = 0; i < 40; i++) {
        var mid = (a + b) / 2;
        if (diff(mid) <= 0) a = mid; else b = mid;
      }
      _sajuTermCache[key] = (a + b) / 2;
      return _sajuTermCache[key];
    }
  }
  _sajuTermCache[key] = null;
  return null;
}

/* 연주: 입춘(315°) 이전이면 전년도 간지 */
function sajuYearPillar(y, m, d, hh, mm) {
  var jd = sajuJdn(y, m, d) - 0.5 + ((hh || 12) + (mm || 0) / 60) / 24;
  var ipchun = sajuTermJd(y, 315);
  var solarYear = (ipchun !== null && jd < ipchun) ? y - 1 : y;
  var idx = ((solarYear - 4) % 60 + 60) % 60;
  return { year: solarYear, index: idx, stem: idx % 10, branch: idx % 12 };
}

/* 일주 */
function sajuDayPillar(y, m, d) {
  var idx = sajuIndex60(sajuJdn(y, m, d));
  return { index: idx, stem: idx % 10, branch: idx % 12 };
}

/* 월주: 절입 시각으로 월지 결정 → 연간으로 월간 결정 */
function sajuMonthPillar(y, m, d, hh, mm, yearStem) {
  var jd = sajuJdn(y, m, d) - 0.5 + ((hh || 12) + (mm || 0) / 60) / 24;
  /* 올해와 작년의 12개 절입을 모아 가장 최근 절입을 찾는다 */
  var prev = -1, prevBranch = 2;
  for (var yy = y - 1; yy <= y + 1; yy++) {
    for (var i = 0; i < SAJU.monthTerms.length; i++) {
      var t = SAJU.monthTerms[i];
      var tjd = sajuTermJd(yy, t.deg);
      if (tjd !== null && tjd <= jd && tjd > prev) { prev = tjd; prevBranch = t.branch; }
    }
  }
  /* 인월(2)을 0번째로 하는 순번 */
  var order = ((prevBranch - 2) % 12 + 12) % 12;
  var stem = ((yearStem % 5) * 2 + 2 + order) % 10;
  return { branch: prevBranch, stem: stem, index: ((stem % 10) + 10) % 10 };
}

/* 시주 */
function sajuHourPillar(hh, mm, dayStem) {
  var h = ((hh || 0) + (mm || 0) / 60 + 0.5) % 24;
  var branch = Math.floor(h / 2) % 12;
  var stem = ((dayStem % 5) * 2 + branch) % 10;
  return { branch: branch, stem: stem };
}

/* 십성 */
var SAJU_SIPSUNG = {
  same: ['비견', '겁재'],
  out: ['식신', '상관'],
  wealth: ['편재', '정재'],
  officer: ['편관', '정관'],
  resource: ['편인', '정인']
};
function sajuRelation(myStem, otherStem) {
  var e1 = SAJU.stemElem[myStem], e2 = SAJU.stemElem[otherStem];
  var same = SAJU.stemYinYang[myStem] === SAJU.stemYinYang[otherStem] ? 0 : 1;
  var order = ['목', '화', '토', '금', '수'];
  var i1 = order.indexOf(e1), i2 = order.indexOf(e2);
  var rel = ((i2 - i1) % 5 + 5) % 5;
  if (rel === 0) return SAJU_SIPSUNG.same[same];
  if (rel === 1) return SAJU_SIPSUNG.out[same];
  if (rel === 2) return SAJU_SIPSUNG.wealth[same];
  if (rel === 3) return SAJU_SIPSUNG.officer[same];
  return SAJU_SIPSUNG.resource[same];
}

/* 오행 분포 */
function sajuElements(pillars) {
  var count = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  for (var i = 0; i < pillars.length; i++) {
    if (!pillars[i]) continue;
    count[SAJU.stemElem[pillars[i].stem]] += 1;
    count[SAJU.branchElem[pillars[i].branch]] += 1;
  }
  return count;
}

/* 전체 분석 */
function sajuAnalyze(opt) {
  var y = opt.y, m = opt.m, d = opt.d, hh = opt.hh, mm = opt.mm;
  var yp = sajuYearPillar(y, m, d, hh, mm);
  var mp = sajuMonthPillar(y, m, d, hh, mm, yp.stem);
  var dp = sajuDayPillar(y, m, d);
  var hp = (opt.knownTime === false) ? null : sajuHourPillar(hh, mm, dp.stem);
  var pillars = [yp, mp, dp, hp];
  var elems = sajuElements(pillars);
  var dayStem = dp.stem;

  /* 2027 정미년 세운 */
  var seunStem = 3, seunBranch = 7; /* 丁未 */
  var seunRel = sajuRelation(dayStem, seunStem);
  var seunBranchRel = sajuRelation(dayStem, 5); /* 未의 본기 己토 */

  var sorted = Object.keys(elems).sort(function (a, b) { return elems[b] - elems[a]; });
  return {
    year: yp, month: mp, day: dp, hour: hp,
    dayStem: dayStem,
    dayElem: SAJU.stemElem[dayStem],
    elements: elems,
    strongest: sorted[0],
    weakest: sorted[sorted.length - 1],
    seun: { stem: seunStem, branch: seunBranch, relation: seunRel, branchRelation: seunBranchRel },
    zodiac: SAJU.animals[yp.branch]
  };
}

/* 2027 세운 키워드 */
function sajuSeunText(rel, branchRel) {
  var map = {
    '비견': { money: '내 이름으로 시작하는 일이 돈이 되는 해. 동업·공동투자는 수익 배분을 문서로 남기세요.', health: '체력은 좋지만 무리한 운동·야근으로 근육·관절에 무리가 갈 수 있습니다.' },
    '겁재': { money: '들어오는 만큼 새는 해. 지인 보증·공동명의·충동 투자를 특히 조심하세요.', health: '스트레스성 소화 불량과 수면 부족이 찾아오기 쉽습니다.' },
    '식신': { money: '꾸준히 만든 콘텐츠·기술이 수익으로 바뀌는 해. 부업·강의·글쓰기에 유리합니다.', health: '식욕이 늘어 체중 관리가 과제. 규칙적인 식사 시간을 지키세요.' },
    '상관': { money: '아이디어와 말이 돈이 되지만 구설도 함께 옵니다. 계약서·발언을 한 번 더 확인하세요.', health: '목·기관지와 잠을 해치는 야간 작업을 줄이는 게 좋습니다.' },
    '편재': { money: '횡재·부수입의 기회가 보이는 해. 다만 한 곳에 몰빵하지 말고 분산하세요.', health: '바쁠수록 물 마시기와 허리 스트레칭을 챙기세요.' },
    '정재': { money: '월급·고정 수익이 단단해지는 해. 적립식 투자와 저축 자동화에 가장 좋습니다.', health: '안정적이지만 움직임이 줄어듭니다. 하루 30분 걷기를 권합니다.' },
    '편관': { money: '압박과 경쟁 속에서 성과가 나는 해. 대출·세금 일정을 미리 정리하세요.', health: '긴장성 두통·혈압·목 어깨를 살피세요. 휴식도 일정으로 잡으세요.' },
    '정관': { money: '조직·자격·계약에서 이득이 생기는 해. 승진·시험·공모전에 유리합니다.', health: '규칙적인 생활이 약이 됩니다. 검진을 미루지 마세요.' },
    '편인': { money: '공부·자격증이 돈으로 이어지는 해. 정보는 사되 즉흥 결제는 줄이세요.', health: '생각이 많아 잠이 얕아지기 쉽습니다. 자기 전 화면을 줄이세요.' },
    '정인': { money: '도움과 후원이 들어오는 해. 배움에 쓴 돈이 오래 남는 자산이 됩니다.', health: '전반적으로 안정적이나 소화기 관리가 필요합니다.' }
  };
  return map[rel] || { money: '한 해의 흐름을 차분히 관찰하며 기록해 보세요.', health: '규칙적인 수면과 식사가 가장 좋은 대비입니다.' };
}

function sajuElemAdvice(strongest, weakest) {
  var map = {
    목: '시작·성장의 기운. 새 프로젝트를 여는 데 유리하지만 벌려 놓은 일을 끝내는 힘도 함께 필요합니다.',
    화: '표현·열정의 기운. 사람을 움직이는 힘이 있지만 과열되면 지출과 말이 앞섭니다.',
    토: '중심·저장의 기운. 부동산·저축처럼 쌓는 일에 강하지만 변화에 둔해질 수 있습니다.',
    금: '결단·정리의 기운. 계약·정산에 유리하지만 지나치면 사람을 서늘하게 합니다.',
    수: '지혜·유연의 기운. 정보·네트워크에 강하지만 방향을 잡지 못하면 흩어집니다.'
  };
  return { strongest: map[strongest] || '', weakest: map[weakest] || '' };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SAJU: SAJU, sajuJdn: sajuJdn, sajuIndex60: sajuIndex60,
    sajuSunLongitude: sajuSunLongitude, sajuTermJd: sajuTermJd, sajuJdToDate: sajuJdToDate,
    sajuYearPillar: sajuYearPillar, sajuMonthPillar: sajuMonthPillar,
    sajuDayPillar: sajuDayPillar, sajuHourPillar: sajuHourPillar,
    sajuRelation: sajuRelation, sajuElements: sajuElements, sajuAnalyze: sajuAnalyze,
    sajuSeunText: sajuSeunText, sajuElemAdvice: sajuElemAdvice };
}
/* ===CALC-CORE-END=== */
