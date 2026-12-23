// 붙여넣기·음성 입력 — 글에서 날짜·금액·내용·결제수단·소분류 뽑기
const { loadCommon, runner, evalIn, setState } = require('./_stub');
const r = runner();
const ctx = loadCommon();
const today = new Date(2026, 11, 24);
const parse = (t, pays = ['신용카드', '현금', '지역화폐']) => ctx.parseEntryText(t, today, pays);

console.log('=== 금액 ===');
[['점심 김밥 8000원', 8000], ['커피 4,500원', 4500], ['점심 8천원', 8000], ['장보기 3만 5천 원', 35000],
 ['팔천 원 떡볶이', 8000], ['주유 만원', 10000], ['회식 만이천원', 12000], ['과일 1.5만원', 15000],
 ['택시 1만2천', 12000], ['김이 8000원', 8000], ['빵 3500', 3500], ['내용만 있음', 0]]
  .forEach(([t, want]) => r.check(t, parse(t).금액, want));

console.log('\n=== 날짜 ===');
r.check('어제', parse('어제 점심 8000원').날짜, '2026-12-23');
r.check('12월 3일', parse('12월 3일 약국 5000원').날짜, '2026-12-03');
r.check('12/20', parse('12/20 마트 5000원').날짜, '2026-12-20');
r.check('미래 날짜는 작년', parse('12/30 마트 5000원').날짜, '2025-12-30');
r.check('날짜 없음', parse('마트 5000원').날짜, '');

console.log('\n=== 카드 승인 문자 ===');
const sms = parse('[Web발신]\nKB국민카드1234승인\n홍*동\n12,300원 일시불\n12/24 12:30\n스타벅스강남점\n누적1,234,567원');
r.check('금액(누적 제외)', sms.금액, 12300);
r.check('날짜', sms.날짜, '2026-12-24');
r.check('내용은 가맹점만', sms.내용, '스타벅스강남점');
r.check('결제수단', sms.결제수단, '신용카드');
r.check('취소 문자', parse('KB국민카드 승인취소 12,300원').취소, true);

console.log('\n=== 결제수단·구분·내용 ===');
r.check('현금', parse('시장 현금 5000원').결제수단, '현금');
r.check('내역의 결제수단', parse('지역화폐로 빵 5000원').결제수단, '지역화폐');
r.check('조사 제거', parse('지역화폐로 빵 5000원').내용, '빵');
r.check('말한 문장', parse('어제 점심 김밥 팔천 원').내용, '점심 김밥');
r.check('입금은 수입', parse('12/24 입금 500,000원 용돈').구분, '수입');

console.log('\n=== 소분류 추정 ===');
setState(ctx, {
  expenseMainCats: ['식비'], categoryMap: { 식비: ['외식', '간식', '장보기'] },
  subCatDescMap: { 간식: '커피, 빵' },
  allTransactions: [
    { 구분: '지출', 날짜: '2026-12-01', 소분류: '외식', 내용: '점심 김밥' },
    { 구분: '지출', 날짜: '2026-12-02', 소분류: '간식', 내용: '스타벅스' }
  ]
});
r.check('같은 내용', ctx.guessSubCat('점심 김밥', '지출'), '외식');
r.check('가맹점 일부 일치', ctx.guessSubCat('스타벅스강남점', '지출'), '간식');
r.check('소분류 이름', ctx.guessSubCat('주말 장보기', '지출'), '장보기');
r.check('설명 단어', ctx.guessSubCat('커피', '지출'), '간식');
r.check('모르면 빈값', ctx.guessSubCat('알수없음', '지출'), '');
r.done();
