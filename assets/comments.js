// ───────────────────────────────────────────────
// 댓글·방명록: 로그인 없이 닉네임 + 내용 (Firebase Realtime Database, 강호무림 MUD 와 같은 프로젝트)
//  - 글 페이지: related.js 가 이 파일을 불러와 "이어서 보면 좋은 페이지" 띠 바로 위에 댓글 칸을 붙여요
//    (catalog.js 의 PROJECTS 에 있는 페이지만. 페이지 주소마다 따로: macro/fx/ → comments/macro~fx)
//  - 따로 쓰려면 페이지에 <div data-comments="guestbook"></div> 을 두고 </body> 앞에
//    <script src="../assets/comments.js"></script> → comments/guestbook 한 곳에 모여요 (이름은 영문 소문자·숫자·_~-)
//  - 읽기는 REST 로 가볍게(SDK 없이), 화면에 보일 때만. 글쓰기·지우기를 누를 때 Firebase SDK 를 불러와 익명 로그인
//  - 막는 것(firebase/database.rules.json): 닉네임 1~12자, 내용 1~500자, 링크 금지, 한 사람 20초에 한 번,
//    지우기는 글쓴 브라우저(같은 익명 uid)만. 운영자 삭제는 Firebase 콘솔 › Realtime Database › comments
//  - 페이지 디자인과 섞이지 않도록 Shadow DOM 안에 그려요. 전역 이름은 하나도 만들지 않아요
// ───────────────────────────────────────────────
(function () {
  const CFG = {
    apiKey: "AIzaSyA0kS20Qt51m5kDWO4YjEe2ZBppCTQOQbk",
    authDomain: "mud1-f7e2d.firebaseapp.com",
    databaseURL: "https://mud1-f7e2d-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "mud1-f7e2d",
    storageBucket: "mud1-f7e2d.firebasestorage.app",
    messagingSenderId: "667217658412",
    appId: "1:667217658412:web:622d1b2f88629390b2c789",
  };
  const SDK = "https://www.gstatic.com/firebasejs/11.0.2/";
  const LIMIT = 100, NAME_MAX = 12, MSG_MAX = 500, GAP = 20000;
  const LINK = /(https?:|www\.)/i;

  const me = document.currentScript;
  const ROOT = new URL("..", me.src).href;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const ago = t => {
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return "방금";
    if (s < 3600) return `${Math.floor(s / 60)}분 전`;
    if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)}일 전`;
    return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "numeric", day: "numeric" }).format(new Date(t));
  };

  // Firebase SDK 는 처음 글쓰기·지우기 할 때 한 번만
  let fb = null;
  const firebase = () => fb || (fb = (async () => {
    const [{ initializeApp, getApps }, A, D] = await Promise.all([
      import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-database.js"),
    ]);
    const app = getApps().find(a => a.name === "comments") || initializeApp(CFG, "comments");
    const auth = A.getAuth(app);
    if (!auth.currentUser) {
      await new Promise(r => { const off = A.onAuthStateChanged(auth, () => { off(); r(); }); }); // 저장된 로그인 복원
      if (!auth.currentUser) await A.signInAnonymously(auth);
    }
    return { db: D.getDatabase(app), D, uid: auth.currentUser.uid };
  })().catch(e => { fb = null; throw e; }));

  function mount(slot, key, withHeading) {
    const host = document.createElement("div");
    slot.appendChild(host);
    const sh = host.attachShadow({ mode: "open" });
    sh.innerHTML = `
    <style>
      :host { all: initial; display: block; --bg:#0b0b0c; --card:#161618; --text:#f1efea; --muted:#a09d96; --line:#2a2a2e; --accent:#d9a273; }
      * { box-sizing: border-box; }
      .box { color: var(--text); font: 15px/1.6 system-ui, -apple-system, "Segoe UI", "Malgun Gothic", sans-serif; }
      h2 { margin: 0 0 4px; font-size: 1.1rem; letter-spacing: -.01em; }
      .hint { margin: 0 0 14px; color: var(--muted); font-size: .85rem; }
      form { display: grid; gap: 8px; padding: 14px; background: var(--card); border: 1px solid var(--line); border-radius: 10px; }
      input, textarea { width: 100%; padding: 9px 11px; color: var(--text); background: var(--bg); border: 1px solid var(--line);
                        border-radius: 8px; font: inherit; font-size: .95rem; }
      input { max-width: 220px; }
      textarea { min-height: 84px; resize: vertical; }
      input:focus, textarea:focus { outline: none; border-color: var(--accent); }
      .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
      .count, .status { color: var(--muted); font-size: .8rem; }
      .status.err { color: #ff8a80; }
      button { cursor: pointer; font: inherit; }
      .send { padding: 8px 18px; color: #1d1d1f; background: var(--accent); border: 0; border-radius: 8px; font-weight: 700; }
      .send:disabled { opacity: .5; cursor: default; }
      ul { list-style: none; margin: 16px 0 0; padding: 0; }
      li { padding: 12px 2px; border-bottom: 1px solid var(--line); }
      .who { display: flex; align-items: baseline; gap: 8px; font-size: .85rem; }
      .who b { color: var(--accent); }
      .who time { color: var(--muted); }
      .del { margin-left: auto; padding: 0; color: var(--muted); background: none; border: 0; font-size: .8rem; }
      .del:hover { color: #ff8a80; }
      .msg { margin: 4px 0 0; white-space: pre-wrap; word-break: break-word; font-size: .95rem; }
      .empty { padding: 18px 0 4px; color: var(--muted); font-size: .9rem; }
      .more { margin-top: 12px; padding: 6px 14px; color: var(--muted); background: none; border: 1px solid var(--line); border-radius: 8px; }
    </style>
    <div class="box">
      ${withHeading ? `<h2>💬 댓글 <span class="n"></span></h2>
      <p class="hint">로그인 없이 닉네임만 적으면 돼요. 숫자 오류 제보도 환영해요.</p>` : ""}
      <form>
        <input name="name" maxlength="${NAME_MAX}" placeholder="닉네임" autocomplete="nickname" required>
        <textarea name="msg" maxlength="${MSG_MAX}" placeholder="내용을 입력해 주세요 (링크는 남길 수 없어요)" required></textarea>
        <div class="row"><span class="count">0 / ${MSG_MAX}</span><span class="status" role="status"></span><button class="send">남기기</button></div>
      </form>
      <ul></ul>
    </div>`;

    const $ = s => sh.querySelector(s);
    const form = $("form"), F = form.elements, list = $("ul"), status = $(".status"), send = $(".send");
    const mine = new Set(store.get("comments-mine", []));
    F.name.value = store.get("comments-name", "");
    let items = [], shown = 20;
    const say = (t, err) => { status.textContent = t; status.classList.toggle("err", !!err); };

    function render() {
      const n = $(".n"); if (n) n.textContent = items.length ? items.length + (items.length >= LIMIT ? "+" : "") : "";
      if (!items.length) { list.innerHTML = `<li class="empty">아직 남긴 글이 없어요. 첫 글을 남겨 주세요.</li>`; return; }
      list.innerHTML = items.slice(0, shown).map(c => `
        <li data-id="${esc(c.id)}">
          <div class="who"><b>${esc(c.name)}</b><time>${esc(ago(c.t))}</time>${mine.has(c.id) ? `<button class="del" type="button">지우기</button>` : ""}</div>
          <p class="msg">${esc(c.msg)}</p>
        </li>`).join("") + (items.length > shown ? `<li style="border:0"><button class="more" type="button">더 보기 (${items.length - shown})</button></li>` : "");
    }

    async function load() {
      try {
        const u = `${CFG.databaseURL}/comments/${key}.json?orderBy=${encodeURIComponent('"t"')}&limitToLast=${LIMIT}`;
        const r = await fetch(u, { cache: "no-cache" });
        if (!r.ok) throw new Error(r.status);
        const d = (await r.json()) || {};
        items = Object.entries(d).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.t - a.t);
        render();
      } catch (e) { list.innerHTML = `<li class="empty">댓글을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.</li>`; }
    }

    F.msg.addEventListener("input", () => { $(".count").textContent = `${F.msg.value.length} / ${MSG_MAX}`; });
    form.addEventListener("submit", async ev => {
      ev.preventDefault();
      const name = F.name.value.trim().slice(0, NAME_MAX), msg = F.msg.value.trim().slice(0, MSG_MAX);
      if (!name || !msg) return say("닉네임과 내용을 적어 주세요", true);
      if (LINK.test(msg)) return say("링크는 남길 수 없어요", true);
      const wait = GAP - (Date.now() - store.get("comments-last", 0));
      if (wait > 0) return say(`${Math.ceil(wait / 1000)}초 뒤에 다시 남길 수 있어요`, true);
      send.disabled = true; say("남기는 중…");
      try {
        const { db, D, uid } = await firebase();
        const id = D.push(D.ref(db, "comments/" + key)).key;
        await D.update(D.ref(db), {
          [`comments/${key}/${id}`]: { uid, name, msg, t: D.serverTimestamp() },
          [`clast/${uid}`]: D.serverTimestamp(),
        });
        mine.add(id); store.set("comments-mine", [...mine].slice(-200));
        store.set("comments-name", name); store.set("comments-last", Date.now());
        F.msg.value = ""; $(".count").textContent = `0 / ${MSG_MAX}`;
        say("남겼어요");
        await load();
      } catch (e) {
        say(/PERMISSION_DENIED|permission/i.test(String(e && (e.code || e.message))) ? "잠시 뒤 다시 시도해 주세요 (20초에 한 번 남길 수 있어요)" : "남기지 못했어요. 잠시 뒤 다시 시도해 주세요", true);
      } finally { send.disabled = false; }
    });
    list.addEventListener("click", async ev => {
      if (ev.target.closest(".more")) { shown += 20; render(); return; }
      const li = ev.target.closest(".del") && ev.target.closest("li");
      if (!li || !confirm("이 글을 지울까요?")) return;
      try {
        const { db, D } = await firebase();
        await D.remove(D.ref(db, `comments/${key}/${li.dataset.id}`));
        mine.delete(li.dataset.id); store.set("comments-mine", [...mine]);
        items = items.filter(c => c.id !== li.dataset.id); render();
      } catch (e) { say("지우지 못했어요 (글을 남긴 브라우저에서만 지울 수 있어요)", true); }
    });

    // 화면 가까이 왔을 때만 불러와요
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "400px" });
      io.observe(host);
    } else load();
  }

  const pageKey = () => location.href.split(/[?#]/)[0].slice(ROOT.length).replace(/index\.html$/, "")
    .replace(/\/+$/, "").toLowerCase().replace(/\//g, "~").replace(/[^a-z0-9_~-]/g, "-").slice(0, 80);

  const run = () => {
    const slots = [...document.querySelectorAll("[data-comments]")];
    if (slots.length) {
      slots.forEach(s => { if (!s.dataset.mounted) { s.dataset.mounted = "1"; mount(s, s.dataset.comments || pageKey(), false); } });
      return;
    }
    // 자리 표시가 없는 글 페이지(related.js 가 부른 경우)는 관련 페이지 띠 위에 자리를 만들어요
    if (!me.dataset.auto) return;
    const key = pageKey();
    if (!key) return;
    const band = document.createElement("section");
    band.setAttribute("aria-label", "댓글");
    band.style.cssText = "display:block;clear:both;position:relative;z-index:1;background:#0b0b0c;border-top:1px solid #2a2a2e";
    const inner = document.createElement("div");
    inner.style.cssText = "max-width:1100px;margin:0 auto;padding:28px 16px 32px";
    band.appendChild(inner);
    const related = document.querySelector('aside[aria-label="관련 페이지"]');
    if (related) related.before(band); else document.body.appendChild(band);
    mount(inner, key, true);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
