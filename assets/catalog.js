// ───────────────────────────────────────────────
// 사이트 목록: 산업 → 영역 → 페이지
//  - 이 파일은 window.CATALOG 하나만 만들어요 (각 페이지 스크립트와 이름이 겹치지 않게)
//  - 새 산업: INDUSTRIES에 한 줄 + industry/아이디/index.html 만들기
//  - 새 영역: AREAS에 한 줄 + 같은 이름의 폴더 만들기
//  - 새 페이지: PROJECTS에 한 줄 (최신이 위로) + PURPOSE에 목적 한 줄
//    + 페이지 HTML에 catalog.js 다음으로 sitebar.js(사이트 공통 상단 바)도 불러오기
// ───────────────────────────────────────────────
window.CATALOG = (function () {
  const INDUSTRIES = [
    { id: "finance",    icon: "💹", name: "금융·투자",   hue: 215,
      desc: "금리, 환율, 거시경제와 주식 시장을 한곳에서" },
    { id: "realestate", icon: "🏠", name: "부동산",      hue: 28,
      desc: "매매 심리, 실거래 지수, 청약과 분양을 매일" },
    { id: "life",       icon: "🧭", name: "생활·트렌드", hue: 175,
      desc: "요즘 관심사와 여행·생활 정보, 쉬어 가는 놀이터까지" },
  ];

  const AREAS = [
    { id: "macro",      industry: "finance",    icon: "🌐", name: "거시경제",       desc: "금리, 물가, 환율, 글로벌 경기 흐름" },
    { id: "korea",      industry: "finance",    icon: "🏛️", name: "한국경제",       desc: "성장률, 수출, 고용 등 국내 경제 지표" },
    { id: "stocks",     industry: "finance",    icon: "📈", name: "주식",           desc: "시장 동향, 종목 분석, 투자 도구" },
    { id: "edu",        industry: "finance",    icon: "🐷", name: "경제 교실",       desc: "아이와 함께 보는 쉬운 경제 이야기" },
    { id: "realestate", industry: "realestate", icon: "🏠", name: "대한민국 부동산", desc: "집값, 전세, 청약, 정책 정리" },
    { id: "travel",     industry: "life",       icon: "✈️", name: "여행",           desc: "환율과 물가로 고르는 여행지" },
    { id: "useful",     industry: "life",       icon: "🧰", name: "유용한 페이지",   desc: "생활과 업무에 바로 쓰는 페이지" },
    { id: "trends",     industry: "life",       icon: "🗞️", name: "트렌드",         desc: "사람들이 지금 무엇에 관심 갖는지 매일 정리" },
    { id: "games",      industry: "life",       icon: "🕹️", name: "탑골게임",       desc: "PC통신·피처폰 감성의 추억 게임으로 잠깐 쉬어 가기" },
    { id: "saju",       industry: "life",       icon: "🧧", name: "운세",           desc: "만세력으로 세운 사주로 오늘·올해·대운의 흐름 읽기" },
  ];

  // path는 영역 폴더 기준. tags = 관련 페이지를 잇는 열쇠말 (같은 태그가 많을수록 가깝게 연결)
  // art = 배경 그림 종류(towers·grid·candles·lines·dots), hue = 대표 색(0~360)
  const PROJECTS = [
    { area: "saju", icon: "🧧", path: "manseryeok/", title: "천을 만세력 · 사주팔자 풀이", short: "천을 만세력",
      tagline: "생년월일시만 넣으면 사주 원국부터 대운까지",
      art: "dots", hue: 355, tags: ["사주", "운세", "만세력"],
      desc: "절기 기준 만세력으로 사주 원국 계산 · 천을귀인·오행·십신 해석 · 오늘·이달·올해·내년 운세와 대운 · 재물·직장·인연 시기 찾기 · 이 브라우저에 기록 저장", date: "2026-12-05" },
    { area: "games", icon: "🏃", path: "running-10k/", title: "러닝 대회 게임 · 10K 챌린지", short: "10K 러닝 대회",
      tagline: "내 VO2max·마일리지로 예상기록을 내고, 그 기록을 깨러 달리기",
      art: "lines", hue: 40, tags: ["게임", "러닝", "건강"],
      desc: "VO2max·전월 마일리지·키·몸무게·종전기록으로 10K 예상기록 계산 · 기세 연타와 스태미나 관리 · 커브 안쪽 라인·맞바람·인파 구간 · 도심·해안·산악·트랙 4개 맵 · 맵·성별 순위표", date: "2026-11-27" },
    { area: "games", icon: "☎️", path: "bignose/", title: "달려라 큰코",
      tagline: "피처폰 키패드 2·4·6·8로 조종하는 3레인 레트로 러너",
      art: "dots", hue: 330, tags: ["게임", "레트로", "러닝"],
      desc: "전화기 버튼(2 점프·4 왼쪽·6 오른쪽·8 숙이기) · 도시 → 노을 거리 → 우주 정거장 3단계 · 코인과 장애물, 목숨 3개 · 누를 때마다 DTMF 버튼음 · 최고 기록 저장", date: "2026-11-27" },
    { area: "games", icon: "⚔️", path: "mud/", title: "강호무림 MUD",
      tagline: "PC통신 시절 그 머드게임, 무협 편으로 다시",
      art: "grid", hue: 130, tags: ["게임", "레트로", "무협"],
      desc: "텍스트 무협 RPG · 검객·도객·권사·도사 4개 직업, 직업별 초식 8종과 무기 · 레벨 20까지 청운촌→낙양→북해 빙궁→천산 천마신교 · 천마를 꺾으면 무림지존 엔딩 · 버튼 클릭과 명령 입력 모두 지원 · 자동 저장", date: "2026-11-27" },
    { area: "trends", icon: "🗓️", path: "weekly-issues/", title: "주간 이슈 연표",
      tagline: "2024년부터 매주 화제가 된 이슈를 주별로, 키워드로 파고들기",
      art: "grid", hue: 5, tags: ["트렌드", "코스피", "환율", "금리", "정책"],
      desc: "2024~2026 주요 이슈 150여 건을 주별로 정리 · 연도별 화제 키워드 순위 · 키워드를 누르면 흐름·함께 나온 키워드로 계속 이어 보기", date: "2026-11-22" },
    { area: "trends", icon: "📚", path: "bestseller/", title: "이번 주 서가 읽기",
      tagline: "베스트셀러를 분류·구성·읽으면 좋은 점으로, 지금 마음에 맞는 책까지",
      art: "lines", hue: 172, tags: ["트렌드", "책", "소비", "AI", "재테크"],
      desc: "주간 베스트셀러 분야 분포와 흐름 · 책마다 분류·구성·좋은 점 정리 · '오늘 슬퍼'처럼 적으면 맞는 책 추천 · 내 책 분류 기록 · 교보문고·예스24 주간 순위를 매주 토요일 정리", date: "2026-11-21" },
    { area: "macro", icon: "🗓️", path: "weekly/", title: "이번 주 시장 요약",
      tagline: "주가·환율·원자재, 한 주 동안 얼마나 움직였나",
      art: "candles", hue: 265, tags: ["코스피", "환율", "원자재", "미국주식", "트렌드"],
      desc: "코스피·S&P 500·환율·유가·금의 주간 등락 · 이번 주 관심사와 소개 종목 · 다음 주 경제 일정 · 매주 토요일 자동 정리", date: "2026-11-18" },
    { area: "macro", icon: "📅", path: "calendar/", title: "경제 일정",
      tagline: "FOMC·수출입동향 발표일과 최근 미국 지표 결과",
      art: "dots", hue: 215, tags: ["금리", "물가", "환율", "미국주식"],
      desc: "FOMC 금리 결정·한국 수출입동향 등 주요 일정을 한국시간으로 · D-day · 미국 CPI·고용·기준금리 최근 결과", date: "2026-11-18" },
    { area: "korea", icon: "🇰🇷", path: "market/", title: "코스피·코스닥",
      tagline: "국내 대표 지수와 미국 증시 1년 수익률 비교",
      art: "candles", hue: 355, tags: ["코스피", "나스닥", "미국주식", "환율"],
      desc: "코스피·코스닥 지수 평일 하루 여러 번 갱신 · 1개월~2년 추이와 52주 고저 · S&P 500·나스닥과 1년 수익률 비교", date: "2026-11-18" },
    { area: "macro", icon: "🛢️", path: "commodities/", title: "원자재 시세",
      tagline: "유가·천연가스·금·구리·천연고무를 원화 환산까지",
      art: "lines", hue: 30, tags: ["원자재", "유가", "환율", "물가"],
      desc: "WTI·브렌트·천연가스·금·구리 근월물과 천연고무(월평균) · 원화 환산(원/리터·원/kg) · 1개월~2년 추이와 1년 수익률 비교", date: "2026-11-18" },
    { area: "trends", icon: "🍲", path: "menu/", title: "오늘의 메뉴",
      tagline: "제철·날씨·검색 화제로 고른 오늘의 한 끼와 그 이유",
      art: "dots", hue: 20, tags: ["트렌드", "소비", "음식", "제철"],
      desc: "제철 재료 · 서울 날씨 · 기념일 · 실시간 검색어와 먹거리 뉴스 화제를 점수로 모아 매일 1메뉴 + 후보 4 · 추천 이유를 날마다 다른 문장으로 쌓는 레파토리", date: "2026-11-14" },
    { area: "edu", icon: "🐷", path: "economy-toon/", title: "하루와 동동이 경제툰", short: "동동이 경제툰",
      tagline: "말하는 돼지 저금통이 알려 주는 어린이 경제 웹툰",
      art: "dots", hue: 340, tags: ["경제교육", "금리", "물가", "저축"],
      desc: "초등학생 눈높이 4화 웹툰 · 물물교환과 화폐, 기회비용, 은행과 이자, 수요와 공급 · 화마다 경제 단어 정리와 퀴즈, 수료증", date: "2026-11-14" },
    { area: "trends", icon: "🗞️", path: "daily/", title: "오늘의 관심사",
      tagline: "국내 화제와 해외 급상승 토픽을 Top 10 카드로",
      art: "grid", hue: 45, tags: ["트렌드", "AI", "소비"],
      desc: "국내 실시간 화제 5개 + 해외 급상승 토픽 5개를 번갈아 놓은 Top 10 · 방향성 3줄 · 날짜별 카드 아카이브와 반복 등장 토픽", date: "2026-11-09" },
    { area: "travel", icon: "🧭", path: "fx-compass/", title: "환율 여행 나침반",
      tagline: "지금 원화로 어디가 평소보다 쌀까",
      art: "dots", hue: 195, tags: ["환율", "여행", "물가"],
      desc: "일본·베트남·태국·유럽 등 18개 여행지 · 환율에 현지 물가까지 반영한 '평소 대비 저렴도' 순위 · 10년/5년 평균 비교와 추이", date: "2026-11-08" },
    { area: "macro", icon: "💱", path: "fx/", title: "원화 환율",
      tagline: "달러·엔·유로·위안, 오늘 원화 값과 흐름",
      art: "lines", hue: 195, tags: ["환율", "달러", "금리", "미국주식", "여행"],
      desc: "원/달러·100엔·유로·위안 환율 평일 하루 여러 번 갱신 · 전일 대비, 1개월~5년 추이와 고저 · 환전 계산기", date: "2026-11-08" },
    { area: "realestate", icon: "📜", path: "policy-timeline/", title: "부동산 정책 연표",
      tagline: "26년 부동산 대책을 집값·심리·금리 흐름 위에",
      art: "lines", hue: 12, tags: ["정책", "KB시세", "매수심리", "금리"],
      desc: "2000~2026 정부 부동산 대책 70여 건 연표 · KB 아파트 매매지수·매수우위·기준금리와 연동 · 정책 전후 효과와 정권별 성적표", date: "2026-11-08" },
    { area: "stocks", icon: "🏙️", path: "nasdaq-floor/", title: "나스닥 객장",
      tagline: "내 평단을 원화로 바꿔, 한 층씩 쌓아 올린 3D 객장",
      art: "towers", hue: 215, tags: ["미국주식", "나스닥", "환율", "포트폴리오"],
      desc: "평단을 원화로 바꿔 층으로 보여주는 3D 객장 · NVDA·TSLA·AAPL·RXRX·QQQ 종가와 환율 매일 갱신", date: "2026-11-07" },
    { area: "realestate", icon: "🏗️", path: "bunyang/", title: "분양",
      tagline: "청약 일정과 분양가를 주변 시세와 함께",
      art: "dots", hue: 28, tags: ["청약", "분양", "실거래", "지역"],
      desc: "청약홈 APT 분양 공고와 분양권 전매 실거래 매일 갱신 · 분양가를 주변 매매 시세와 비교", date: "2026-11-07" },
    { area: "realestate", icon: "📊", path: "region-index/", title: "광역권 지수",
      tagline: "권역별 수급과 시세 흐름을 매일 한눈에",
      art: "grid", hue: 28, tags: ["KB시세", "매수심리", "실거래", "지역"],
      desc: "KB 매수우위·가격지수와 실거래 매매 지수 매일 갱신 · 권역별 수급 온도계와 시군구 시세", date: "2026-11-07" },
    { area: "stocks", icon: "🗽", path: "daily-pick/", title: "오늘의 미국주식",
      tagline: "평일 아침, 미국주식 한 종목",
      art: "candles", hue: 150, tags: ["미국주식", "종목분석", "섹터"],
      desc: "평일 아침 미국주식 1종목 소개 · 주간·월간 성과 요약 · 매일 자동 갱신되는 누적 기록과 섹터 분포", date: "2026-11-07" },
    { area: "macro", icon: "📉", path: "rates-30y/", title: "한미 금리 30년",
      tagline: "1997년부터 지금까지, 금리와 시장의 30년",
      art: "lines", hue: 265, tags: ["금리", "환율", "물가", "미국주식", "나스닥", "코스피"],
      desc: "1997~2026 한미 금리 · 원/달러 · 달러인덱스 · 다우/나스닥/코스피 · IMF 물가 전망 · 연도별 이슈와 상관관계", date: "2026-11-07" },
    { area: "useful", icon: "🏥", path: "nursing-hospital-map/", title: "수도권 요양병원 지도", short: "요양병원 지도",
      tagline: "서울·경기·인천 요양병원 425곳을 지도 위에",
      art: "dots", hue: 175, tags: ["요양병원", "의료", "지도", "수도권"],
      desc: "서울·경기·인천 요양병원 425곳 · 병상, 인력, 교통, 채용공고", date: "2026-11-03" },
  ];

  // 페이지 목적: 각 페이지 맨 위 '목적 카드'(assets/purpose.js)와 목록 카드에 쓰여요
  //  q = 이 페이지가 답하는 질문 · who = 이런 분께 · get = 여기서 알 수 있는 것 3가지 · freq = 갱신 주기(없으면 생략)
  //  새 페이지를 만들면 여기에도 한 줄 추가
  const PURPOSE = {
    "saju/manseryeok/": { q: "내 사주는 어떻게 생겼고, 오늘·올해·지금 대운의 흐름은 어떨까?",
      who: "내 사주팔자와 운의 흐름을 재미 삼아 살펴보고 싶은 분",
      get: ["절기 기준으로 계산한 사주 원국과 오행·십신", "천을귀인이 드는 해·달·날", "재물·직장·인연이 들어오는 시기와 대운 흐름"] },
    "games/running-10k/": { q: "내 체력이면 10K를 몇 분에 뛸까? 그 기록, 게임에서라도 깰 수 있을까?",
      who: "러닝을 즐기며 내 기록을 재미있게 가늠해 보고 싶은 러너",
      get: ["VO2max·마일리지·체형으로 계산한 10K 예상기록", "코스 라인과 페이스 배분이 기록에 주는 차이", "맵·성별로 나눈 이 기기의 도전 순위"] },
    "games/bignose/": { q: "피처폰 시절 그 게임 감성, 지금 한 판 해 볼까?",
      who: "출퇴근길·쉬는 시간에 짧게 머리 식히고 싶은 분",
      get: ["2·4·6·8 키패드로 즐기는 3단계 러닝 아케이드", "코인 점수와 최고 기록 도전", "키보드·스와이프·화면 키패드 어디서든 조작"] },
    "games/mud/": { q: "PC통신 시절 머드게임, 지금 다시 하면 어떨까?",
      who: "글자로 상상하던 그 시절 게임이 그리운 분",
      get: ["청운촌부터 천마전까지 21개 장소의 무협 모험", "직업 4종 · 레벨 20 · 무림지존 그래픽 엔딩", "언제든 이어서 하는 자동 저장"] },
    "trends/weekly-issues/": { q: "그 주엔 무슨 일이 있었고, 그 이슈는 어떻게 흘러갔을까?",
      who: "지난 3년의 큰 흐름을 주 단위로 되짚어 보고 싶은 분",
      get: ["연도별 가장 화제가 된 키워드 순위", "주마다 정리된 주요 이슈와 요약", "키워드별 사건 흐름과 함께 나온 키워드"] },
    "trends/bestseller/": { q: "요즘 잘 팔리는 책은 어떤 책이고, 지금 내게 맞는 책은 뭘까?",
      who: "책을 고를 때 분야·구성·쓸모를 한눈에 보고 싶은 분",
      get: ["이번 주 베스트셀러의 분야 분포와 흐름", "책마다 분류·구성·읽으면 좋은 점", "지금 마음 상태에 맞춘 추천 3권"],
      freq: "교보문고·예스24 주간 순위를 매주 토요일 정리" },
    "macro/weekly/": { q: "이번 주 시장은 얼마나 움직였고, 다음 주엔 뭐가 있을까?",
      who: "주말에 한 주 시장을 정리하고 다음 주를 준비하는 분",
      get: ["코스피·미국 지수·환율·원자재의 주간 등락", "이번 주 관심사와 소개한 미국주식", "다음 주 주요 경제 일정"],
      freq: "매주 토요일 아침 자동 정리" },
    "macro/calendar/": { q: "다음 금리 결정은 언제고, 최근 미국 지표는 어땠을까?",
      who: "금리·환율·증시 이벤트를 미리 챙기려는 분",
      get: ["FOMC·수출입동향 등 주요 일정과 D-day (한국시간)", "미국 기준금리·CPI·고용·실업률 최근 결과", "나라별로 골라 보는 일정 목록"],
      freq: "매일 아침 자동 갱신" },
    "korea/market/": { q: "코스피·코스닥은 지금 어디쯤이고, 미국 증시보다 잘했을까?",
      who: "국내 증시 흐름을 미국과 비교해 보고 싶은 투자자",
      get: ["코스피·코스닥 오늘 값과 전일 대비", "1개월~2년 추이와 52주 최고·최저", "S&P 500·나스닥과의 1년 수익률 비교"],
      freq: "평일 하루 4번 자동 갱신" },
    "macro/commodities/": { q: "유가·금·구리·고무 값은 지금 어디쯤일까?",
      who: "원가·물가에 영향을 주는 원자재 흐름을 보는 분",
      get: ["유가·천연가스·금·구리의 오늘 값과 전일 대비", "원화로 환산한 원/리터·원/kg", "천연고무 월평균 가격과 1년 수익률 비교"],
      freq: "평일 하루 4번 자동 갱신 (천연고무는 월 1회)" },
    "trends/menu/": { q: "오늘 뭐 먹지? 왜 하필 그 메뉴일까?",
      who: "점심·저녁 메뉴 고민을 줄이고 싶은 분",
      get: ["제철·날씨·기념일·검색 화제로 고른 오늘의 메뉴", "그 메뉴를 고른 이유와 다른 후보 4가지", "지금까지 쌓인 추천 이유와 자주 나온 메뉴"],
      freq: "매일 오전 자동 갱신" },
    "edu/economy-toon/": { q: "아이에게 돈과 경제를 어떻게 쉽게 알려 줄까?",
      who: "초등학생 자녀와 함께 경제 이야기를 나누고 싶은 부모님",
      get: ["돈의 탄생, 기회비용, 이자, 가격을 다룬 4화 웹툰", "화마다 경제 단어 정리와 집에서 해 볼 활동", "아이가 직접 푸는 퀴즈와 수료증"] },
    "trends/daily/": { q: "요즘 사람들은 무엇에 관심을 가질까?",
      who: "국내외 화제와 소비 트렌드를 빠르게 훑고 싶은 분",
      get: ["오늘의 국내 화제 5개와 해외 급상승 토픽 5개", "흐름을 세 줄로 정리한 방향성", "지난 카드와 여러 번 등장한 토픽"],
      freq: "비정기 갱신" },
    "travel/fx-compass/": { q: "지금 원화로 어디를 여행하면 평소보다 쌀까?",
      who: "여행지를 고르는 중이거나 환전 시기를 보는 분",
      get: ["18개 여행지의 '평소 대비 저렴도' 순위", "환율만 볼 때와 현지 물가까지 볼 때의 차이", "나라별 10년 흐름과 1년 전 대비 변화"],
      freq: "평일 하루 4번 자동 갱신" },
    "macro/fx/": { q: "지금 달러·엔·유로·위안이 원화로 얼마일까?",
      who: "환전, 해외 결제, 해외주식 매수를 앞둔 분",
      get: ["4개 통화의 지금 환율과 전일 대비 변동", "1개월~5년 추이와 기간 최고·최저", "금액만 넣으면 바로 되는 환전 계산"],
      freq: "평일 하루 4번 자동 갱신" },
    "realestate/policy-timeline/": { q: "정부 부동산 대책은 정말 집값을 바꿨을까?",
      who: "정책이 집값에 주는 영향을 가늠하려는 실수요자",
      get: ["2000~2026 대책 70여 건이 언제, 무엇을 했는지", "대책 전후 집값·매수심리·금리의 움직임", "정권별 성적표와 지금의 정책 조합"] },
    "stocks/nasdaq-floor/": { q: "내 미국주식 평단, 원화로 치면 얼마일까?",
      who: "NVDA·TSLA·AAPL·QQQ 등을 가진 개인 투자자",
      get: ["평단 × 환율 = 원화 매수가를 층수로 한눈에", "최근 종가와 내 평단 사이의 거리", "오늘 환율로 다시 계산한 원화 가치"],
      freq: "종가·환율 매일 갱신" },
    "realestate/bunyang/": { q: "지금 청약할 만한 분양은? 분양가는 주변보다 비쌀까?",
      who: "청약을 준비하는 무주택자·갈아타기 수요자",
      get: ["예정·진행 중인 APT 청약 공고와 접수 일정", "84㎡ 분양가와 주변 매매 시세 비교", "분양권 전매 실거래로 본 웃돈 흐름"],
      freq: "매일 06:30 자동 갱신" },
    "realestate/region-index/": { q: "우리 권역 집값, 지금은 사는 쪽과 파는 쪽 중 누가 유리할까?",
      who: "매수·매도 시기를 보는 실수요자",
      get: ["KB 매수우위지수로 본 권역별 수급 온도", "KB 가격지수와 실거래 지수의 흐름", "시군구별 ㎡당 시세 비교"],
      freq: "매일 06:30 자동 갱신" },
    "stocks/daily-pick/": { q: "오늘 알아둘 만한 미국주식 한 종목은?",
      who: "미국주식을 공부하며 관심 종목을 넓히려는 분",
      get: ["평일 아침 대형주 1종목과 핵심 포인트", "소개 이후 주간·월간 성과", "지금까지 소개한 종목과 섹터 분포"],
      freq: "평일 아침 갱신" },
    "macro/rates-30y/": { q: "금리가 움직일 때 환율·주가·물가는 어떻게 따라왔을까?",
      who: "금리 흐름으로 시장을 이해하고 싶은 분",
      get: ["1997~2026 한미 기준금리·10년물 흐름", "금리차와 원/달러·주가지수의 관계", "연도별 주요 이슈와 앞으로 1~2년 시나리오"] },
    "useful/nursing-hospital-map/": { q: "수도권 요양병원, 어디가 가깝고 규모는 어떨까?",
      who: "요양병원을 알아보는 보호자와 가족",
      get: ["서울·경기·인천 요양병원 425곳의 위치", "병상·인력 규모와 교통", "병원별 채용공고"] },
  };
  PROJECTS.forEach(p => { p.purpose = PURPOSE[p.area + "/" + p.path] || null; });

  // 메인 화면 분야: 폴더(영역)와 별개로, 메인에서 페이지를 묶어 보여주는 단위
  //  - areas = 이 분야에 들어가는 영역 · pages = 영역과 상관없이 이 분야로 끌어올 페이지(영역/경로)
  //  - hub = 분야 머리의 '허브 보기' 링크 (없으면 생략) · play = 맨 아래 가벼운 '놀이터' 칸
  //  - 새 페이지는 영역만 맞으면 자동으로 들어가요
  const HOME_GROUPS = [
    { id: "market",  icon: "📈", name: "시장·주식",       hue: 150, hub: "finance",
      desc: "국내외 증시, 미국주식, 한 주의 시장과 일정",
      areas: ["stocks", "korea"], pages: ["macro/weekly/", "macro/calendar/"] },
    { id: "macro",   icon: "🌐", name: "금리·환율·원자재", hue: 215, hub: "finance",
      desc: "돈의 값과 원자재 값, 그리고 30년의 흐름",
      areas: ["macro"] },
    { id: "estate",  icon: "🏠", name: "부동산",          hue: 28,  hub: "realestate",
      desc: "매수 심리와 실거래 지수, 청약과 정책",
      areas: ["realestate"] },
    { id: "life",    icon: "🧭", name: "생활·트렌드",     hue: 175, hub: "life",
      desc: "요즘 관심사, 책과 메뉴, 여행과 생활 정보",
      areas: ["trends", "travel", "useful", "edu"] },
    { id: "play",    icon: "🎲", name: "놀이터",          hue: 300, play: true,
      desc: "잠깐 쉬어 가는 게임과 재미로 보는 운세",
      areas: ["games", "saju"] },
  ];
  const homeGroupOf = p => {
    const key = p.area + "/" + p.path;
    return HOME_GROUPS.find(g => (g.pages || []).includes(key))
        || HOME_GROUPS.find(g => g.areas.includes(p.area))
        || HOME_GROUPS.find(g => g.id === "life");
  };

  const area = id => AREAS.find(a => a.id === id);
  const industryOf = p => INDUSTRIES.find(i => i.id === (area(p.area) || {}).industry);

  // 관련 페이지: 겹치는 태그 1개 = 1점, 같은 산업 = 0.5점
  function related(p, n = 3) {
    return PROJECTS.filter(q => q !== p)
      .map(q => {
        const shared = (q.tags || []).filter(t => (p.tags || []).includes(t));
        const score = shared.length + (industryOf(q) === industryOf(p) ? 0.5 : 0);
        return { p: q, shared, score };
      })
      .filter(x => x.score > 0.5)
      .sort((a, b) => b.score - a.score || (b.p.date || "").localeCompare(a.p.date || ""))
      .slice(0, n);
  }

  return { INDUSTRIES, AREAS, PROJECTS, HOME_GROUPS, homeGroupOf, area, industryOf, related };
})();
