// ───────────────────────────────────────────────
// 방문자 수(서브페이지): 메인이 아닌 페이지로 들어온 방문도 메인의 "오늘·누적"에 더함
//  - 화면에는 아무것도 그리지 않음. 숫자 표시는 메인(site.js 의 countVisits)에서만
//  - site.js 와 같은 저장 이름(visited-날짜)을 써서, 같은 탭에서 여러 페이지를 봐도 한 번만 셈
//  - 새 페이지를 만들면 </body> 앞에 <script src="/assets/visits.js" defer></script> 를 넣기 (메인 페이지에는 넣지 않음)
// ───────────────────────────────────────────────
(function () {
  if (window.top !== window.self) return; // 다른 페이지 안에 끼워진 화면은 세지 않음
  const NS = /(^|\.)derekhub\.kr$|\.github\.io$/.test(location.hostname) ? "choco1161-github-io" : "choco1161-github-io-dev";
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10).replaceAll("-", ""); // 한국 날짜
  const KEY = "visited-" + today;
  try {
    if (sessionStorage.getItem(KEY) === "1") return;
    sessionStorage.setItem(KEY, "1"); // 응답 전에 다른 페이지로 넘어가도 두 번 세지 않게 먼저 표시
  } catch (e) { return; }
  const hit = key => fetch("https://abacus.jasoncameron.dev/hit/" + NS + "/" + key, { cache: "no-store", keepalive: true });
  Promise.all([hit("total"), hit("day-" + today)]).catch(() => {});
})();
