# Derek's Platform 작업 기록

> 마지막 정리: 2026-12-05 (천을 만세력 추가)
> 사이트: https://derekhub.kr (이전 주소 choco1161.github.io)
> 소스 저장소: `choco1161/project1` (비공개). 이 저장소(`choco1161.github.io`)는 배포본이라 project1 배포가 덮어씁니다. **수정은 항상 project1에서** 해야 합니다.

---

## 1. 구조 요약

| 항목 | 내용 |
|---|---|
| 배포 | project1 `deploy.yml`이 github-actions로 이 저장소에 "배포 choco1161/project1@sha" 커밋 |
| 도메인 | `CNAME` = derekhub.kr (12/5 배포본 기준) |
| 카탈로그 | `assets/catalog.js`의 `window.CATALOG` (INDUSTRIES, AREAS, PROJECTS, PURPOSE) |
| 렌더링 | `assets/site.js`의 renderArea / renderIndustry / renderPlatformHome. main에 prerender가 추가됨 |
| 슬라이드 | `deck.js`가 `.wrap > .block`을 슬라이드로 변환 |
| 애드센스 | `ca-pub-3485743771802527`, 자동 광고만 사용(`<ins>` 없음), `ads.txt` 정상 |
| 네이버 | 인증 메타 태그와 `naver0592c631b7c4963d4c567cb5ba7ca38f.html` (choco1161.github.io 기준) |

---

## 2. 한 일 (시간순)

### 2-1. 애드센스·검색 점검
- 모든 페이지에 애드센스 스크립트와 ads.txt가 들어가 있음을 확인했습니다. 광고가 안 보이는 건 아직 승인 전일 가능성이 큽니다.
- 승인에 걸릴 만한 부분을 보강했습니다.
  - 필수 페이지를 추가했습니다(2-2).
  - 내용이 얇은 페이지에 정적 소개 글을 넣었습니다(2-4).

### 2-2. 필수 페이지 추가
- `/about/` 사이트 소개
- `/privacy/` 개인정보처리방침: 애드센스 쿠키, 옵트아웃 링크, 외부 서비스, 보호책임자
- `/contact/` 문의: **choco1161@naver.com**(공개 승인 받음), GitHub 이슈 링크
- 모든 페이지 하단에 `사이트 소개 · 개인정보처리방침 · 문의하기` 링크를 달았습니다.
  - 예외: `stocks/nasdaq-floor`, `useful/nursing-hospital-map`

### 2-3. 주간 이슈 연표 (`/trends/weekly-issues/`)
- 2024~2026년, 이슈 160건(2024: 63, 2025: 58, 2026: 39)
- 연도 → 키워드 → 주 순서로 파고드는 구조입니다.
  - ISO 주 단위로 묶습니다.
  - 주소 해시(`#y=&k=&w=`)로 위치를 기억하고, 상단에 이동 경로(브레드크럼)를 표시합니다.
- 키워드 순위 점수 = 등장한 주 수 + 중요도 가중치 합
- 데이터 파일: `data/issues/issues.json` (마지막 갱신 2026-11-27)

### 2-4. 소개 글·공유 썸네일 (커밋 7888ad2)
- 영역 페이지 8곳(macro, korea, stocks, edu, realestate, travel, useful, trends)에 정적 소개 글 2문단과 페이지 목록을 넣었습니다.
- 산업 허브 3곳(finance, realestate, life)에 소개 글과 영역별 링크를 넣었습니다.
- `assets/og-default.png`(1200×630)를 만들고, 모든 페이지에 og:image와 twitter:card를 달았습니다.
- CSS 캐시 버전을 `?v=20261127`로 올렸습니다.

### 2-5. project1 반영
- PR #2(필수 페이지와 주간 이슈 연표)는 11/27에 머지·배포됐습니다.
- **PR [choco1161/project1#3](https://github.com/choco1161/project1/pull/3)** (12/5에 열림, 머지 대기):
  - 소개 글, OG 이미지, 주간 이슈 갱신을 옮겼습니다.
  - `scripts/build_feeds.js`: sitemap에 마지막 수정일(lastmod)을 넣고 `rss.xml`을 만듭니다. derekhub.kr 기준이며 검색 제외(noindex) 페이지는 뺍니다.
  - 오늘의 관심사 안내 문구를 "평일 아침 갱신"에서 "비정기 갱신"으로 바꿨습니다.
  - 서가 읽기 안내를 "교보문고·예스24 주간 순위를 매주 토요일 정리"로 바꾸고 README를 고쳤습니다.
  - prerender와 겹치는 정적 목록은 빼고 그 자리를 비워 뒀습니다.

### 2-6. 천을 만세력 (`/saju/manseryeok/`) — 12/5 배포
- 새 영역 **운세**(`/saju/`, 생활 산업 아래)와 첫 페이지 **천을 만세력 · 사주팔자 풀이**를 만들었습니다.
- 생년월일시를 넣으면 절기 기준 만세력으로 사주 원국(사주팔자)을 세웁니다.
- 천을귀인·오행 균형·십신으로 풀이합니다.
  - 오늘·이달·올해·내년 운세와 대운 흐름
  - 천을귀인이 드는 해·달·날
  - 재물·직장·인연이 들어오는 시기
- 입력값은 이용자의 브라우저에만 저장합니다.
- catalog.js에 AREAS `saju`, PROJECTS, PURPOSE 항목이 있습니다.
- 배포: project1@5ee62ef (배포본 8c89eaf, 2026-12-05)
- 같은 배포에 네이버 소유 확인 파일 `naver70d3cbd959c03e21b29b9f0f5a75ebeb.html`이 새로 들어갔습니다. derekhub.kr 등록용으로 보입니다.

---

## 3. 자동 갱신 콘텐츠 상태 (12/5 기준)

| 콘텐츠 | 상태 | 비고 |
|---|---|---|
| 오늘의 관심사 (`trends/daily`) | 수동 | 11/08~11/14만 있습니다. 문구를 "비정기 갱신"으로 정리했습니다. 자동화하려면 Claude API 키와 데이터 출처 결정이 필요합니다 |
| 이번 주 서가 읽기 (`trends/bestseller`) | 주간 수동 정리 | 알라딘 TTB 키 신규 발급이 중단돼, 교보·예스24 순위 보도를 바탕으로 매주 토요일 정리합니다 |
| 오늘의 종목 추천 | 정상 | 자동 갱신 중 |
| 부동산 | 정상 | 자동 데이터는 11/27 기준입니다. 정책 연표는 2026-10까지이고 11월 정책은 찾지 못했습니다 |
| 주간 이슈 연표 | 수동 | 11/27까지. 갱신할 때 `issues.json`에 이슈를 추가합니다 |

### 예약 작업
- **이번 주 서가 읽기 주간 정리**: 매주 토요일 10:13(KST)에 project1 세션에서 실행됩니다. 첫 실행은 2026-12-05입니다.
  - 교보·예스24 주간 순위 기사를 2곳 이상 대조합니다.
  - `books.json`을 갱신하고 새 브랜치로 push·PR까지 합니다. 머지는 운영자가 합니다.
  - 기사를 못 찾은 주에는 아무것도 바꾸지 않습니다. 순위를 지어내지 않습니다.

---

## 4. 네이버 서치어드바이저

- choco1161.github.io는 등록과 사이트맵 제출을 마쳤습니다. 수집 반영까지 보통 1~4주 걸립니다.
- 하위 페이지는 따로 등록하지 않아도 됩니다. 최상위 사이트와 사이트맵만 등록하면 됩니다.
- 사이트맵은 **전체 주소**로 넣어야 합니다(예: `https://derekhub.kr/sitemap.xml`).
- **할 일: 도메인을 derekhub.kr로 옮겼으니 새로 등록해야 합니다.**
  1. 사이트 등록에 `https://derekhub.kr`을 넣습니다.
  2. HTML 태그 방식으로 소유를 확인하고, 그 메타 코드를 project1에 넣습니다.
  3. 요청 → 사이트맵 제출에 `https://derekhub.kr/sitemap.xml`을 넣습니다.
  4. PR #3 머지 후 요청 → RSS 제출에 `https://derekhub.kr/rss.xml`을 넣습니다.

---

## 5. 남은 일

- [ ] PR [choco1161/project1#3](https://github.com/choco1161/project1/pull/3) 머지 → 배포 확인(RSS, lastmod, og:image, 바뀐 문구)
- [ ] 네이버에 derekhub.kr 등록, 사이트맵·RSS 제출 (소유 확인 파일은 이미 배포됨)
- [ ] 운영자 소개 페이지(`/about/me/` 또는 소개 페이지 확장) — 운영자 정보를 받으면 제작
- [ ] 애드센스 사이트 목록에 derekhub.kr 추가 확인
- [ ] (선택) 도서관 정보나루 인기대출 코너 추가
- [ ] (선택) 오늘의 관심사 자동화

---

## 6. 운영 규칙 메모

- "전반적인 업데이트"를 하면 **자동 갱신 콘텐츠 최신 여부 점검까지 한 PR로 묶습니다**(카드, 종목, 부동산, 서가).
- 답변은 한국어로 합니다.
- project1 세션은 운영자가 그 세션에서 직접 허락해야 push·PR을 합니다.
