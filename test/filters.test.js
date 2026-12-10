// 전월 대비 · 검색/소분류 보기 필터 · 전체 기간 검색 팝업 · 처음으로 회귀 테스트
// (예산 집행률은 2026-12-11 없앴다. 예산 테스트는 브랜치 archive/budget-feature 의 test/budget.test.js)
const { loadCommon, runner, evalIn, setState } = require('./_stub');
const r = runner();

const tx = (날짜, 대분류, 소분류, 금액, 내용 = '', 비고 = '', 일련번호 = '') =>
  ({ 날짜, 대분류, 소분류, 금액, 내용, 비고, 일련번호, 결제수단: '카드', 구분: 금액 < 0 ? '지출' : '수입' });

const ymOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const ymdOf = d => ymOf(d) + '-' + String(d.getDate()).padStart(2, '0');

console.log('=== 전월 계산 (연도 경계 포함) ===');
{
  const ctx = loadCommon();
  [['2026-09', '2026-08'], ['2026-01', '2025-12'], ['2026-03', '2026-02']]
    .forEach(([i, o]) => r.check(`${i} 의 전월`, ctx.prevYearMonth(i), o));
}

console.log('\n=== 월별 합계 · 전월 대비 ===');
{
  const ctx = loadCommon({ elements: { 'month-filter': '2026-09' } });
  setState(ctx, { rawData: {}, allTransactions: [
    tx('2026-09-01', '식비', '외식', -100000), tx('2026-09-02', '수입', '급여', 500000),
    tx('2026-08-01', '식비', '외식', -80000), tx('2026-08-02', '수입', '급여', 400000)] });
  const cur = ctx.monthTotals('2026-09');
  const prev = ctx.monthTotals('2026-08');
  r.check('당월 지출', cur.expense, 100000);
  r.check('당월 수입', cur.income, 500000);
  r.check('당월 순잔액', cur.net, 400000);
  r.check('전월 지출', prev.expense, 80000);
  const up = ctx.deltaHtml(cur.expense, prev.expense, true);
  r.check('지출 증가는 danger', up.includes('var(--danger)'), true);
  r.check('증감률 25.0%', up.includes('25.0%'), true);
  r.check('수입 증가는 ok', ctx.deltaHtml(cur.income, prev.income, false).includes('var(--ok)'), true);
  r.check('전월 0이면 비교 불가 안내', ctx.deltaHtml(100, 0, true).includes('전월 데이터 없음'), true);
  r.check('동일하면 동일 안내', ctx.deltaHtml(100, 100, true).includes('전월과 동일'), true);
}

console.log('\n=== 예산 집행률 제거 ===');
{
  const ctx = loadCommon();
  for (const fn of ['buildBudgetMap', 'getBudgetProgress', 'renderBudgetHtml', 'setBudgetDrilldown', 'applyBudgetDrillToList']) {
    r.check(`${fn} 없음`, typeof ctx[fn], 'undefined');
  }
}

const rows = [
  tx('2026-09-01', '식비', '외식', -10000, '점심 김밥', '', 'a1'),
  tx('2026-09-02', '식비', '장보기', -20000, '마트', '주말 장', 'a2'),
  tx('2026-09-03', '주거', '월세', -900000, '9월 월세', '', 'a3'),
  tx('2025-12-24', '식비', '외식', -30000, '김밥천국', '작년', 'b1'),
  tx('2026-08-15', '수입', '급여', 50000, '김밥 판매', '', 'b2')
];
function monthCtx() {
  const ctx = loadCommon({ elements: { 'month-filter': '2026-09', 'start-date': '2026-09-01', 'end-date': '2026-09-30' } });
  setState(ctx, { rawData: {}, allTransactions: rows.map(x => Object.assign({}, x)) });
  evalIn(ctx, 'globalThis.renderView = function () { globalThis.__renders = (globalThis.__renders || 0) + 1; }');
  return ctx;
}

console.log('\n=== 이번 달 검색 · 소분류 보기 (기존 동작 유지) ===');
{
  const ctx = monthCtx();
  r.check('필터 없음: 9월 3건', ctx.getFilteredTransactions().length, 3);
  setState(ctx, { searchKeyword: '김밥' });
  r.check('이번 달 검색: 9월 김밥만 1건', ctx.getFilteredTransactions().length, 1);
  setState(ctx, { searchKeyword: '주말' });
  r.check('비고 검색', ctx.getFilteredTransactions().length, 1);
  setState(ctx, { searchKeyword: '' });

  ctx.setDrilldown('식비');
  r.check('소분류 보기(식비)', ctx.getFilteredTransactions().length, 2);
  r.check('소분류 집계', JSON.stringify(ctx.groupExpenses(ctx.getFilteredTransactions())), JSON.stringify({ '외식': 10000, '장보기': 20000 }));
  ctx.setDrillSub('장보기');
  const list = ctx.getFilteredTransactions();
  r.check('소분류 고르면 거래내역만 장보기', ctx.applyDrillToList(list).length, 1);
  r.check('집계는 식비 전체 유지', JSON.stringify(ctx.groupExpenses(list)), JSON.stringify({ '외식': 10000, '장보기': 20000 }));
  r.check('고른 줄 강조', ctx.subRowClass('장보기'), 'rank-clickable sub-selected');
  r.check('나머지 줄 흐림', ctx.subRowClass('외식'), 'rank-clickable sub-dim');
  ctx.setDrillSub('장보기');
  r.check('같은 소분류 다시 누르면 해제', evalIn(ctx, 'drillSub'), null);
  ctx.clearDrilldown();
  r.check('대분류로 돌아가면 전체', ctx.getFilteredTransactions().length, 3);
  ctx.setDrillSub('외식');
  r.check('소분류 보기 밖에서는 무시', evalIn(ctx, 'drillSub'), null);
  ctx.setDrilldown('식비'); ctx.setDrillSub('외식');
  ctx.handleMonthChange({ skipRender: true });
  r.check('달 바꾸면 소분류 해제', evalIn(ctx, 'drillSub'), null);
}

console.log('\n=== 검색 범위 [전체]: 아래 목록은 거르지 않고 팝업 결과만 ===');
{
  const ctx = monthCtx();
  setState(ctx, { searchKeyword: '김밥' });
  ctx.setSearchScope('all');
  r.check('전체 범위: 아래 목록은 9월 전체 3건 그대로', ctx.getFilteredTransactions().length, 3);
  r.check('[검색] 버튼 보임', ctx.document.getElementById('search-all-btn').style.display, '');
  r.check('안내 문구', ctx.document.getElementById('search-input').placeholder, '전체 기간 검색');

  const found = ctx.searchAllTransactions('김밥');
  r.check('전체 기간 김밥 3건(작년 포함)', found.length, 3);
  r.check('날짜 최신순', found.map(t => t.날짜).join(','), '2026-09-01,2026-08-15,2025-12-24');
  r.check('대소문자·앞뒤 공백 무시', ctx.searchAllTransactions('  김밥 ').length, 3);
  r.check('빈 검색어는 0건', ctx.searchAllTransactions('  ').length, 0);
  r.check('비고도 찾음', ctx.searchAllTransactions('작년').length, 1);

  const html = ctx.searchResultsHtml(found, 200, '2026-12-11');
  r.check('줄마다 연도 포함 날짜', ['2026.09.01.', '2026.08.15.', '2025.12.24.'].every(d => html.includes(d)), true);
  r.check('줄을 누르면 수정할 거래 ID', html.includes('data-search-id="b1"'), true);
  r.check('비고 표시', html.includes('작년'), true);
  r.check('과거만 있으면 예정 구분선 없음', html.includes('오늘 이후 예정'), false);

  ctx.setSearchScope('month');
  r.check('이번 달로 되돌리면 다시 거름', ctx.getFilteredTransactions().length, 1);
  r.check('[검색] 버튼 숨김', ctx.document.getElementById('search-all-btn').style.display, 'none');
}

console.log('\n=== 전체 검색: 미래 날짜(정기 일괄 입력분)는 아래 구분선 밑 · 더 보기 ===');
{
  const ctx = monthCtx();
  const today = new Date();
  const future = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 5);
  const past = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 3);
  setState(ctx, { allTransactions: [
    tx(ymdOf(future), '통신', '휴대폰', -35500, '휴대폰요금', '정기지출 자동입력#R1', 'f1'),
    tx(ymdOf(past), '통신', '휴대폰', -35500, '휴대폰요금', '정기지출 자동입력#R1', 'p1')] });
  const found = ctx.searchAllTransactions('휴대폰');
  r.check('오늘까지가 위, 미래가 아래', found.map(t => t.일련번호).join(','), 'p1,f1');
  const html = ctx.searchResultsHtml(found, 200, ymdOf(today));
  r.check('미래 앞에 예정 구분선', html.indexOf('오늘 이후 예정') > html.indexOf('data-search-id="p1"') &&
                               html.indexOf('오늘 이후 예정') < html.indexOf('data-search-id="f1"'), true);

  const many = Array.from({ length: 450 }, (_, i) => tx('2026-01-01', '식비', '외식', -1, '반복', '', 'm' + i));
  const h200 = ctx.searchResultsHtml(many, 200, '2026-12-11');
  r.check('200건만 그림', (h200.match(/data-search-id=/g) || []).length, 200);
  r.check('더 보기에 남은 건수', h200.includes('더 보기 (250건 남음)'), true);
  r.check('결과 없음 안내', ctx.searchResultsHtml([], 200, '2026-12-11').includes('찾는 내역이 없습니다'), true);
}

console.log('\n=== 팝업 자동 검색: 입력하면 결과가 바로 바뀜 ===');
{
  const ctx = monthCtx();
  ctx.setSearchScope('all');
  ctx.applySearchModalKeyword('김밥');
  r.check('검색어 반영', evalIn(ctx, 'searchKeyword'), '김밥');
  r.check('위쪽 검색창에도 같은 검색어', ctx.document.getElementById('search-input').value, '김밥');
  r.check('요약에 건수', ctx.document.getElementById('search-modal-summary').innerText.includes('3건'), true);
  r.check('결과 3줄', (ctx.document.getElementById('search-modal-list').innerHTML.match(/data-search-id=/g) || []).length, 3);
  ctx.applySearchModalKeyword('김밥천');
  r.check('더 치면 좁혀짐', (ctx.document.getElementById('search-modal-list').innerHTML.match(/data-search-id=/g) || []).length, 1);
  ctx.applySearchModalKeyword('  ');
  r.check('비우면 안내만', ctx.document.getElementById('search-modal-list').innerHTML.includes('검색어를 입력하세요'), true);
  r.check('비우면 요약도 비움', ctx.document.getElementById('search-modal-summary').innerText, '');
  r.check('아래 목록은 계속 그 달 전체', ctx.getFilteredTransactions().length, 3);
}

console.log('\n=== 처음으로 ===');
{
  const ctx = loadCommon({ elements: { 'month-filter': '2026-09', 'start-date': '', 'end-date': '' } });
  setState(ctx, { rawData: {}, allTransactions: rows.map(x => Object.assign({}, x)) });
  evalIn(ctx, 'globalThis.renderView = function () {}');
  r.check('다른 달이면 처음 화면 아님', ctx.isHomeState(), false);
  ctx.setDrilldown('식비'); ctx.setDrillSub('외식');
  setState(ctx, { searchKeyword: '김밥' });
  ctx.setSearchScope('all');
  ctx.goHome();
  r.check('이번 달로', ctx.document.getElementById('month-filter').value, ymOf(new Date()));
  r.check('소분류 보기 해제', evalIn(ctx, 'drilldownMain'), null);
  r.check('고른 소분류 해제', evalIn(ctx, 'drillSub'), null);
  r.check('검색어 지움', evalIn(ctx, 'searchKeyword'), '');
  r.check('검색창 비움', ctx.document.getElementById('search-input').value, '');
  r.check('검색 범위 이번 달', evalIn(ctx, 'searchScope'), 'month');
  r.check('기간도 이번 달 1일부터', ctx.document.getElementById('start-date').value, ymOf(new Date()) + '-01');
  r.check('처음 화면 상태', ctx.isHomeState(), true);
}

console.log('\n=== 팔레트 ===');
r.check('팔레트 순환', loadCommon().paletteAt(8), loadCommon().paletteAt(0));

r.done();
