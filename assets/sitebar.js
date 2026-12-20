// ───────────────────────────────────────────────
// 사이트 공통 상단 바: 어느 페이지에서든 메인·허브·영역으로 바로 돌아가기
//  - catalog.js 다음에 불러오기: <script src="../../assets/catalog.js"></script><script src="../../assets/sitebar.js"></script>
//  - body 맨 위에 붙고 스크롤해도 화면 위에 붙어 있어요 (position: sticky)
//  - 페이지 자체 디자인과 섞이지 않도록 Shadow DOM 안에 그려요. 전역 이름은 하나도 만들지 않아요
//  - 바가 붙으면 페이지의 '← 영역' 링크(a.back)는 숨겨요 (바의 위치 표시가 같은 일을 해요)
//  - 바 높이는 :root 의 --sitebar-h 로 알려 줘요 (페이지에 따로 붙는 sticky 요소가 그 아래에 붙도록)
// ───────────────────────────────────────────────
(function () {
  const C = window.CATALOG;
  if (!C || document.querySelector("[data-sitebar]")) return;
  const ROOT = new URL("..", document.currentScript.src).href;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // 지금 위치: 사이트 루트 기준 첫 폴더 = 영역, 그다음 = 페이지
  const rel = location.href.split(/[?#]/)[0].slice(ROOT.length).replace(/index\.html$/, "");
  const [first] = rel.split("/");
  const area = C.AREAS.find(a => a.id === first);
  const page = area && C.PROJECTS.find(p => p.area === area.id && rel === p.loc);
  const ind = area && C.INDUSTRIES.find(i => i.id === area.industry);

  const col = first === "column";
  const crumbs = [];
  if (col) crumbs.push(rel === "column/" ? `<span aria-current="page">칼럼</span>` : `<a href="${ROOT}column/">칼럼</a>`);
  if (ind) crumbs.push(`<a href="${ROOT}industry/${ind.id}/">${ind.icon} ${esc(ind.name)}</a>`);
  if (area) crumbs.push(page ? `<a href="${ROOT}${area.id}/">${esc(area.name)}</a>` : `<span aria-current="page">${esc(area.name)}</span>`);

  const host = document.createElement("div");
  host.dataset.sitebar = "";
  host.style.cssText = "display:block;position:sticky;top:0;z-index:1000;margin:0;padding:0";
  const sh = host.attachShadow({ mode: "open" });
  sh.innerHTML = `
  <style>
    :host { all: initial; }
    .bar { box-sizing: border-box; height: 48px; display: flex; align-items: center; gap: 14px;
           padding: 0 max(16px, env(safe-area-inset-left)) 0 max(16px, env(safe-area-inset-right));
           background: rgba(11, 11, 12, .9); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
           border-bottom: 1px solid #2a2a2e; color: #f1efea;
           font: 14px/1.2 system-ui, -apple-system, "Segoe UI", "Malgun Gothic", sans-serif; }
    a { color: inherit; text-decoration: none; }
    a:focus-visible { outline: 2px solid #8fb4ff; outline-offset: 2px; border-radius: 4px; }
    .brand { font-weight: 800; letter-spacing: -.01em; white-space: nowrap; flex: none; }
    .crumbs { display: flex; align-items: center; gap: 6px; min-width: 0; color: #a09d96; white-space: nowrap; overflow: hidden; }
    .crumbs > * { overflow: hidden; text-overflow: ellipsis; }
    .crumbs i { font-style: normal; opacity: .5; flex: none; }
    .crumbs a:hover { color: #f1efea; }
    .crumbs [aria-current] { color: #f1efea; font-weight: 600; }
    nav { margin-left: auto; display: flex; gap: 18px; flex: none; }
    nav a { color: #a09d96; white-space: nowrap; }
    nav a:hover, nav a[aria-current] { color: #f1efea; }
    nav a[aria-current] { font-weight: 700; }
    @media (max-width: 720px) {
      .bar { gap: 10px; font-size: 13px; }
      nav { display: none; }
      .crumbs .ind { display: none; }
      .crumbs .ind + i { display: none; }
    }
  </style>
  <div class="bar">
    <a class="brand" href="${ROOT}">Derek's Platform</a>
    ${crumbs.length ? `<div class="crumbs"><i>›</i>${crumbs.map((c, i) => i === 0 && ind ? c.replace("<a ", '<a class="ind" ') : c).join("<i>›</i>")}</div>` : ""}
    <nav aria-label="허브">${C.INDUSTRIES.map(i => `<a href="${ROOT}industry/${i.id}/"${ind && i.id === ind.id ? ' aria-current="true"' : ""}>${esc(i.name)}</a>`).join("")}<a href="${ROOT}column/"${col ? ' aria-current="true"' : ""}>칼럼</a><a href="${ROOT}#pages">모든 페이지</a></nav>
  </div>`;

  const mount = () => {
    document.body.prepend(host);
    // 페이지가 body 에 여백을 줬어도 바는 화면 가장자리부터 맨 위에 붙게 (아래 내용 자리는 그대로)
    const cs = getComputedStyle(document.body), px = v => parseFloat(v) || 0;
    const top = host.getBoundingClientRect().top + scrollY;
    const left = px(cs.paddingLeft) + px(cs.marginLeft), right = px(cs.paddingRight) + px(cs.marginRight);
    if (top > 0) { host.style.marginTop = `-${top}px`; host.style.marginBottom = `${top}px`; }
    if (left || right) { host.style.marginLeft = `-${left}px`; host.style.marginRight = `-${right}px`; }
    const html = document.documentElement;
    html.style.setProperty("--sitebar-h", "48px");
    // 페이지 안에서 scrollIntoView 로 옮겨 갈 때 내용이 바 밑에 가리지 않게
    html.style.scrollPaddingTop = "calc(48px + env(safe-area-inset-top, 0px))";
    if (area || col) document.querySelectorAll("a.back").forEach(a => { a.style.display = "none"; });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
