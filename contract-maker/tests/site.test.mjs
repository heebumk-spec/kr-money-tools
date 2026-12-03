import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.resolve(ROOT, '..'); // kr-money-tools 루트
const BASE = 'https://heebumk-spec.github.io/kr-money-tools/contract-maker/';

const PAGES = {
  'index.html': { scripts: ['assets/core.js', 'assets/landing.js'], title: '서명한장' },
  'studio.html': { scripts: ['assets/core.js', 'assets/studio.js'], title: '서명한장 스튜디오' }
};

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

function idsOf(html) {
  return [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
}

function refsOf(js) {
  const out = new Set();
  for (const m of js.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)) out.add(m[1]);
  for (const m of js.matchAll(/setText\('([A-Za-z0-9_-]+)'/g)) out.add(m[1]);
  for (const m of js.matchAll(/getElementById\('([A-Za-z0-9_-]+)'\)/g)) out.add(m[1]);
  return out;
}

function hrefsOf(html) {
  return [...html.matchAll(/href="([^"#][^"]*)"/g)].map((m) => m[1])
    .filter((h) => !/^(https?:|mailto:|tel:|data:)/.test(h));
}

function pngSize(file) {
  const buf = fs.readFileSync(file);
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), sig: buf.slice(0, 8).toString('hex') };
}

test('배포 파일이 모두 있다', () => {
  const files = [
    'index.html', 'studio.html', 'README.md', 'run-tests.sh',
    'assets/core.js', 'assets/site.css', 'assets/studio.js', 'assets/landing.js', 'assets/og-image.png',
    'tests/core.test.mjs', 'tests/site.test.mjs', 'tests/ui.test.mjs', 'tools/make_og.py'
  ];
  for (const f of files) assert.ok(exists(f), f + ' 없음');
});

test('OG 이미지는 1200×630 PNG다', () => {
  const png = pngSize(path.join(ROOT, 'assets/og-image.png'));
  assert.equal(png.sig.slice(0, 16), '89504e470d0a1a0a');
  assert.equal(png.w, 1200);
  assert.equal(png.h, 630);
});

test('페이지 기본 구조: charset · viewport · lang · title · description · canonical · OG', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const html = read(page);
    assert.ok(/<meta charset="utf-8">/i.test(html), page + ': charset');
    assert.ok(/name="viewport" content="width=device-width, initial-scale=1"/.test(html), page + ': viewport');
    assert.ok(/<html lang="ko">/.test(html), page + ': lang');
    assert.ok(new RegExp('<title>' + meta.title).test(html), page + ': title');
    assert.ok(/<meta name="description" content="[^"]{60,}">/.test(html), page + ': description');
    assert.ok(html.includes('href="' + BASE), page + ': canonical/og url');
    assert.ok(/<meta property="og:title"/.test(html), page + ': og:title');
    assert.ok(/<meta property="og:image" content="https:\/\/heebumk-spec.github.io\/kr-money-tools\/contract-maker\/assets\/og-image.png">/.test(html), page + ': og:image');
    assert.ok(/<meta name="twitter:card" content="summary_large_image">/.test(html), page + ': twitter');
    assert.ok(/<meta name="theme-color"/.test(html), page + ': theme-color');
    assert.ok(html.indexOf('<script src="assets/core.js"></script>') > 0, page + ': 코어 스크립트');
  }
});

test('스크립트·스타일 의존성: 외부 스크립트 0, 폰트만 CDN', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const html = read(page);
    const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
    assert.deepEqual(scripts, meta.scripts, page + ': 스크립트 순서');
    for (const src of scripts) {
      assert.ok(exists(src), page + ': ' + src + ' 파일 없음');
      assert.ok(!/^https?:/.test(src), page + ': 외부 스크립트 금지');
    }
    for (const m of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)) {
      const href = m[1];
      if (/^https?:/.test(href)) {
        assert.ok(href.startsWith('https://cdn.jsdelivr.net/gh/orioncactus/pretendard'), page + ': 외부 CSS는 폰트만');
      } else {
        assert.ok(exists(href), page + ': ' + href + ' 파일 없음');
      }
    }
  }
});

test('인라인 핸들러·javascript: 없음 (CSP 친화)', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.equal(/\son(click|change|input|submit|load|pointerdown)=/i.test(html), false, page);
    assert.equal(/javascript:/.test(html), false, page);
  }
});

test('id 배선: 스크립트가 찾는 id가 모두 페이지에 있다', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const ids = new Set(idsOf(read(page)));
    for (const script of meta.scripts.filter((s) => !s.endsWith('core.js'))) {
      const refs = refsOf(read(script));
      assert.ok(refs.size >= (script.endsWith('landing.js') ? 1 : 25), script + ': 참조 id를 찾지 못함 (' + refs.size + ')');
      for (const id of refs) {
        assert.ok(ids.has(id), page + ' ← ' + script + ': #' + id + ' 없음');
      }
    }
  }
});

test('id 중복이 없다', () => {
  for (const page of Object.keys(PAGES)) {
    const ids = idsOf(read(page));
    const unique = new Set(ids);
    assert.equal(unique.size, ids.length, page + ': 중복 id ' + ids.filter((id, i) => ids.indexOf(id) !== i).join(','));
  }
});

test('label for가 실제 입력 id를 가리킨다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    const ids = new Set(idsOf(html));
    for (const m of html.matchAll(/<label[^>]*\bfor="([^"]+)"/g)) {
      assert.ok(ids.has(m[1]), page + ': label for="' + m[1] + '" 대상 없음');
    }
  }
});

test('버튼은 모두 type을 명시한다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    for (const m of html.matchAll(/<button\b([^>]*)>/g)) {
      assert.match(m[1], /type="button"/, page + ': type 없는 버튼 ' + m[1].slice(0, 60));
    }
  }
});

test('내부 링크가 실제 파일을 가리킨다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    for (const href of hrefsOf(html)) {
      const clean = href.split('#')[0].split('?')[0];
      if (!clean) continue;
      const target = path.resolve(ROOT, clean);
      const ok = fs.existsSync(target) || fs.existsSync(path.join(target, 'index.html'));
      assert.ok(ok, page + ': 링크 깨짐 ' + href);
    }
  }
});

test('교차 링크: 약관한장·문서한장·자료담·후기담·계산기로 이어진다', () => {
  for (const page of ['index.html', 'studio.html']) {
    const html = read(page);
    assert.ok(html.includes('../terms-maker/'), page + ': 약관한장 링크');
    assert.ok(html.includes('../quote-maker/'), page + ': 문서한장 링크');
    assert.ok(html.includes('../client-intake/'), page + ': 자료담 링크');
    assert.ok(html.includes('../review-wall/'), page + ': 후기담 링크');
    assert.ok(html.includes('href="../"'), page + ': 계산기 링크');
  }
  for (const dir of ['terms-maker', 'quote-maker', 'client-intake', 'review-wall']) {
    assert.ok(fs.existsSync(path.join(SITE, dir, 'index.html')), dir + ' 실제 존재');
  }
});

test('사이트맵에 contract-maker 두 페이지가 등재되어 있다', () => {
  const sm = fs.readFileSync(path.join(SITE, 'sitemap.xml'), 'utf8');
  assert.ok(sm.includes('<loc>' + BASE + '</loc>'), 'sitemap: 랜딩');
  assert.ok(sm.includes('<loc>' + BASE + 'studio.html</loc>'), 'sitemap: 스튜디오');
});

test('법적 가드: 상·하단 배너에 참고용 초안 안내가 있다', () => {
  const disclaimer = '본 생성기는 일반적인 표준 양식을 바탕으로 한 참고용 초안이며, 법률 자문이 아닙니다. 계약 내용과 특약은 실제 거래에 맞게 검토하고, 분쟁 가능성이 있는 계약은 변호사·노무사 등 전문가의 확인을 받으세요.';
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    const count = html.split(disclaimer).length - 1;
    assert.ok(count >= 2, page + ': 배너 2곳 이상 (실제 ' + count + ')');
    assert.match(html, /class="legalbar/, page + ': 상단 배너');
    assert.match(html, /class="legalbar legalbar--bottom/, page + ': 하단 배너');
    assert.match(html, /서버로 전송되지 않/, page + ': 서버 미저장 안내');
  }
});

test('스튜디오: 4종 문서·당사자·조건·서명·도구가 배선되어 있다', () => {
  const html = read('studio.html');
  for (const id of ['typeFreelance', 'typeConsent', 'typeNda', 'typeStaff', 'btnSample', 'docDate',
    'roleALabel', 'roleBLabel', 'aName', 'aOwner', 'aBizNo', 'aPhone', 'aAddr', 'aEmail',
    'bName', 'bOwner', 'bBizNo', 'bPhone', 'bAddr', 'bEmail',
    'fJobTitle', 'fScope', 'fDeliverables', 'fStart', 'fDue', 'fTotal', 'fDepositRate', 'fBalanceDays',
    'fRevisions', 'fDelayRate', 'fDelayCap', 'fCopyright', 'fKillFee', 'fNda', 'payNote',
    'cShootDate', 'cShootPlace', 'cUseMonths', 'cEditScope', 'cCompensation', 'cFeeAmount', 'cRevokeDays', 'cPrivacy', 'cMinor',
    'chInstagram', 'chYoutube', 'chBlog', 'chHomepage', 'chOffline', 'chAd',
    'nPurpose', 'nSecretScope', 'nYears', 'nReturnDays', 'nPenaltyMode', 'nPenaltyAmount',
    'sRole', 'sWorkPlace', 'sWorkStart', 'sWorkEnd', 'sDays', 'sHours', 'sPayType', 'sPayAmount', 'sPayDate', 'sBreak', 'sMeal', 'sInsurance', 'staffNote',
    'sigACanvas', 'sigBCanvas', 'sigAUndo', 'sigAClear', 'sigBUndo', 'sigBClear', 'sigAState', 'sigBState',
    'stampShape', 'stampColor', 'stampAOn', 'stampBOn', 'stampAText', 'stampBText',
    'btnNew', 'btnPrint2', 'btnDownload2',
    'docSheet', 'previewDoc', 'previewSig', 'btnPrint', 'btnCopyText', 'btnDownloadHtml', 'btnCopyAll',
    'status', 'warnList', 'warnCount', 'previewBox', 'statArticles', 'statChars', 'statSign',
    'summaryLines', 'summaryNote', 'summaryCount', 'saveStatus']) {
    assert.ok(html.includes('id="' + id + '"'), 'studio: #' + id);
  }
  assert.equal((html.match(/data-group="/g) || []).length, 4, '조건 카드 4개');
  assert.equal((html.match(/data-type="/g) || []).length, 4, '문서 타입 버튼 4개');
  assert.equal((html.match(/data-channel="/g) || []).length, 6, '활용 채널 6개');
  assert.match(html, /width="900" height="260"/, '서명 캔버스 크기');
  assert.match(html, /aria-label="갑 서명 패드"/);
  assert.equal(html.includes('₩'), false, '스튜디오에 판매 가격 표기 없음');
  assert.equal(/결제하기|구매하기|장바구니/.test(html), false, '결제 버튼 없음');
  assert.equal(/<form[^>]+action=/.test(html), false, '서버 전송 폼 없음');
});

test('랜딩: 예시 4종·실무 프리셋 4종·요금 안내·FAQ 8개·구조화 데이터 2개', () => {
  const html = read('index.html');
  assert.match(html, /id="demoSheet"/);
  for (const t of ['demoFreelance', 'demoConsent', 'demoNda', 'demoStaff']) {
    assert.match(html, new RegExp('class="demo__tab" id="' + t + '"'));
  }
  assert.equal((html.match(/class="preset"/g) || []).length, 4, '프리셋 카드 4종');
  assert.equal((html.match(/class="type-card"/g) || []).length, 4, '문서 카드 4종');
  assert.match(html, /id="pricing"/);
  assert.match(html, /id="faq"/);
  const faqs = [...html.matchAll(/<details class="faq">/g)];
  assert.equal(faqs.length, 8, 'FAQ 8개');

  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 2, 'JSON-LD 2개');
  const parsed = blocks.map((b) => JSON.parse(b[1]));
  assert.deepEqual(parsed.map((p) => p['@type']).sort(), ['FAQPage', 'SoftwareApplication']);
  const faq = parsed.find((p) => p['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity.length, faqs.length, 'FAQ 구조화 데이터 개수 일치');
  for (const q of faq.mainEntity) {
    assert.ok(q.name && q.acceptedAnswer.text.length > 30, 'FAQ 항목 내용');
    assert.ok(html.includes(q.name.replace(/"/g, '"')), 'FAQ 질문이 화면에도 있음: ' + q.name);
  }
  const app = parsed.find((p) => p['@type'] === 'SoftwareApplication');
  assert.equal(app.offers[0].price, '0');
  assert.match(app.offers[1].name, /맞춤 세팅/);
  assert.equal(app.offers[1].price, '19000', '크몽 STANDARD 가격');
  assert.equal(app.offers[1].url, 'https://kmong.com/gig/888482');
  assert.equal((html.match(/3분/g) || []).length >= 2, true, '핵심 메시지');
});

test('인쇄 스타일: A4·편집 도구 숨김·표 나눔 방지', () => {
  const css = read('assets/site.css');
  assert.match(css, /@page \{ size: A4;/);
  assert.match(css, /@media print/);
  assert.match(css, /\.no-print[^{]*\{[^}]*display: none !important;/);
  assert.match(css, /\.sheet-wrap \.chg-doc \{/);
  assert.match(css, /break-inside: avoid/);
  assert.match(css, /print-color-adjust: exact/);
  assert.match(css, /\.sigpad__canvas[^{]*\{[^}]*touch-action: none/);
});

test('README가 라이브 URL·기능·한계를 적고 있다', () => {
  const md = read('README.md');
  assert.ok(md.includes(BASE.trim()));
  assert.ok(md.includes(BASE + 'studio.html'));
  for (const word of ['외주', '초상권', 'NDA', '스태프', '서명', '직인', 'PDF', 'HTML']) {
    assert.ok(md.includes(word), 'README: ' + word);
  }
  assert.ok(md.includes('법률 자문이 아닙니다'));
  assert.ok(md.includes('한계'));
});
