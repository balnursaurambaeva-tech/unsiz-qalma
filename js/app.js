/* «ҮНСІЗ ҚАЛМА» — қосымша логикасы (SPA, hash-навигация) */
{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const I = n => `<i data-i="${n}"></i>`;
  const Q = window.QUESTS;
  const LET = ["А", "Ә", "Б"];
  const MAXQ = 70, MAXALL = Q.length * MAXQ, BADGE_MIN = 50;
  const TYPES = Q.map(q => q.title).concat("Басқа");
  const PLACES = ["Сынып", "Дәліз", "Аула", "Асхана", "Дәретхана", "Желі / чат", "Мектептен тыс", "Басқа"];
  const STATUSES = ["Жаңа", "Қаралуда", "Шешілді"];
  const STATUS_TAG = { "Жаңа": "new", "Қаралуда": "prog", "Шешілді": "done" };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const app = $("#app");
  let me = null, player = null;
  let play = null;          // ағымдағы квест: { q, answers, order, showing }
  let draft = {};           // «Хабарла» формасының жобасы
  let lastRoute = "";
  let ui = { rateTab: "pupils", adminTab: "reports", filter: "all", certSample: false, lastCode: null };
  let adminOk = false;
  try { adminOk = sessionStorage.getItem("uq_admin") === "1"; } catch (e) {}

  /* ---------------- Көмекші функциялар ---------------- */
  function hydrate(root = document) {
    $$("i[data-i]", root).forEach(el => { el.outerHTML = window.icon(el.dataset.i); });
  }
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 2600);
  }
  const fmtDate = ts => { const d = new Date(ts); return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + d.getFullYear(); };
  const fmtDT = ts => { const d = new Date(ts); return fmtDate(ts) + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const qState = id => (player && player.quests && player.quests[id]) || {};
  const totalScore = () => Q.reduce((s, q) => s + (qState(q.id).best || 0), 0);
  const badgeCount = () => Q.filter(q => (qState(q.id).best || 0) >= BADGE_MIN).length;
  const ptsWord = p => p === 10 ? "Керемет! Қауіпсіз әрі заңды әрекет" : p === 5 ? "Жартылай дұрыс" : "Қауіпті шешім";

  async function refreshPlayer() {
    me = await Store.getMe();
    player = me ? await Store.getPlayer(me.key) : null;
    if (me && !player) { player = await Store.login(me.name, me.cls); }
    renderChip();
  }
  function renderChip() {
    const c = $("#meChip");
    if (me) {
      c.innerHTML = `<span class="av">${esc(me.name.charAt(0).toUpperCase())}</span><span class="nm">${esc(me.name)}</span><span class="pt">${totalScore()}</span>`;
      c.setAttribute("aria-label", `${me.name}, ${totalScore()} ұпай. Басқа оқушы болып кіру`);
    } else {
      c.innerHTML = `<span class="av">${window.icon("user")}</span><span>Кіру</span>`;
      c.setAttribute("aria-label", "Кіру");
    }
  }

  /* ---------------- Кіру терезесі ---------------- */
  let afterLogin = null;
  function openLogin(cb) {
    afterLogin = cb || null;
    const m = $("#login");
    $("#lgName").value = me ? me.name : "";
    $("#lgCls").value = me ? me.cls : "";
    let out = $("#lgOut");
    if (me && !out) {
      out = document.createElement("button");
      out.type = "button"; out.id = "lgOut"; out.className = "btn outline wide"; out.style.marginTop = "10px";
      out.textContent = "Шығу";
      out.onclick = async () => { await Store.logout(); await refreshPlayer(); closeModal(m); route(true); toast("Сен жүйеден шықтың"); };
      $("#loginForm").appendChild(out);
    } else if (!me && out) out.remove();
    m.hidden = false;
    setTimeout(() => $("#lgName").focus(), 50);
  }
  function closeModal(m) { m.hidden = true; }
  $("#loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    const name = $("#lgName").value.trim(), cls = $("#lgCls").value.trim();
    if (name.length < 2 || !cls) { toast("Атыңды және сыныбыңды толық жаз"); return; }
    await Store.login(name, cls);
    await refreshPlayer();
    closeModal($("#login"));
    toast(`Сәлем, ${name}!`);
    const cb = afterLogin; afterLogin = null;
    cb ? cb() : route(true);
  });
  $("#meChip").addEventListener("click", () => openLogin());
  $$("[data-close]").forEach(b => b.addEventListener("click", () => closeModal(b.closest(".modal"))));
  $("#login").addEventListener("click", e => { if (e.target.id === "login") closeModal(e.target); });

  /* ---------------- ДАБЫЛ ---------------- */
  const sos = $("#sos");
  let sosReturn = null;
  function openSos() {
    sosReturn = document.activeElement;
    sos.hidden = false; document.body.style.overflow = "hidden";
    $("#sosForm").hidden = true; $("#sosDone").hidden = true; $("#sosPsyOpen").hidden = false;
    setTimeout(() => $(".call.c102").focus(), 30);
  }
  function closeSos() { sos.hidden = true; document.body.style.overflow = ""; sosReturn && sosReturn.focus && sosReturn.focus(); }
  $("#sosBtn").addEventListener("click", openSos);
  $("#sosClose").addEventListener("click", closeSos);
  $("#sosPsyOpen").addEventListener("click", () => { $("#sosPsyOpen").hidden = true; $("#sosForm").hidden = false; $("#sosPlace").focus(); });
  $("#sosForm").addEventListener("submit", async e => {
    e.preventDefault();
    const r = await Store.addReport({
      type: "Жедел дабыл", urgent: true,
      place: $("#sosPlace").value.trim(), text: $("#sosText").value.trim() || "Оқушы жедел дабыл батырмасын басты.",
      name: me ? me.name : "", cls: me ? me.cls : ""
    });
    await Store.rememberCode(r.code);
    $("#sosForm").reset(); $("#sosForm").hidden = true;
    const d = $("#sosDone");
    d.hidden = false; d.className = "sos-done";
    d.innerHTML = `<p><b>Хабар психолог панеліне «ЖЕДЕЛ» белгісімен жіберілді.</b> Хабар коды: <b>${esc(r.code)}</b>.</p>
      <p style="margin:0">Психолог хабарды бірден көрмеуі мүмкін. Қауіп төніп тұрса – қазір жоғарыдағы нөмірлердің біріне қоңырау шал немесе жақын жердегі ересекке бар.</p>`;
  });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (!sos.hidden) closeSos();
    $$(".modal").forEach(m => { if (!m.hidden) closeModal(m); });
  });

  /* ---------------- Анимациялар ---------------- */
  function fly(el, pts) {
    const r = el.getBoundingClientRect();
    const s = document.createElement("span");
    s.className = "fly" + (pts ? "" : " zero");
    s.textContent = "+" + pts;
    s.style.left = (r.left + r.width - 40) + "px"; s.style.top = (r.top) + "px";
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 1200);
  }
  function confetti() {
    if (reduce) return;
    const c = $("#confetti"), x = c.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr; x.scale(dpr, dpr);
    const cols = ["#14B8A6", "#F59E0B", "#0F1B3D", "#E11D48", "#7C3AED", "#2563EB"];
    const ps = Array.from({ length: 160 }, () => ({
      x: innerWidth / 2 + (Math.random() - .5) * 120, y: innerHeight * .35,
      vx: (Math.random() - .5) * 14, vy: Math.random() * -14 - 4,
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - .5) * .4,
      c: cols[Math.floor(Math.random() * cols.length)]
    }));
    const t0 = performance.now();
    (function frame(t) {
      const k = t - t0;
      x.clearRect(0, 0, innerWidth, innerHeight);
      ps.forEach(p => {
        p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.max(0, 1 - k / 3000);
        x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore();
      });
      if (k < 3000) requestAnimationFrame(frame); else x.clearRect(0, 0, innerWidth, innerHeight);
    })(t0);
  }
  const revealer = new IntersectionObserver(ents => ents.forEach(en => {
    if (!en.isIntersecting) return;
    const el = en.target; revealer.unobserve(el);
    if (el.dataset.w) el.style.width = el.dataset.w;
    if (el.dataset.count) countUp(el);
  }), { threshold: .2 });
  function countUp(el) {
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), suf = el.dataset.suf || "";
    const fmt = v => v.toFixed(dec).replace(".", ",") + suf;
    if (reduce) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 1400;
    (function step(t) {
      const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3;
      el.textContent = fmt(to * e);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  function observeAll() { $$("[data-w],[data-count]", app).forEach(el => revealer.observe(el)); }

  /* ================= БЕТТЕР ================= */

  /* ---------- Басты бет ---------- */
  function vHome() {
    const low = new Set(["Қорқыту", "Ұрлық", "Әлімжеттік"]);
    return `
    <section class="hero">
      <div class="wrap hero-grid">
        <div>
          <h1><span>ҮНСІЗ</span><span>ҚАЛМА</span></h1>
          <p class="slogan">Білесің бе? Енді әрекет ет.</p>
          <p class="lead">Құқықбұзушылыққа тап болғанда немесе куә болғанда не істеу керегін 56 өмірлік жағдаят арқылы үйрен. Ұпай жина, белгі ал, ал қажет болса – үнсіз қалма.</p>
          <div class="hero-cta">
            <a class="btn primary" href="#bil">${I("play")} Квестті бастау</a>
            <a class="btn ghost-light" href="#habarla">${I("message-square-warning")} Анонимді хабарлау</a>
          </div>
        </div>
        <div aria-hidden="true">
          <div class="phone"><div class="screen">
            <div class="scr-top"><span class="av">${I("user")}</span><div><b>unknown_user_07</b><small>желіде</small></div></div>
            <div class="chat">
              <div class="bub">Сен мектептен қашан шығасың?<small>21:40</small></div>
              <div class="bub bad">Ертең мектептен шыққанда күтемін. Көресің.<small>21:42</small></div>
            </div>
            <div class="ask"><b>Сен не істейсің?</b>
              <div class="ch"><span>Елемеймін</span><em>+5</em></div>
              <div class="ch"><span>Мен де қорқытамын</span><em>0</em></div>
              <div class="ch win"><span>Скриншот → ересекке айтамын</span><em>+10</em></div>
            </div>
          </div></div>
        </div>
      </div>
    </section>

    <section class="wrap">
      <div class="stats">
        <div class="stat"><div class="n" data-count="165">0</div><p><b>оқушы</b> сауалнамаға қатысты (6–10-сынып)</p></div>
        <div class="stat"><div class="n" data-count="98" data-suf="%">0</div><p>оқушы құқықбұзушылықты <b>заң бойынша таниды</b></p></div>
        <div class="stat warn"><div class="n">1/7</div><p>бірақ <b>әр жетінші оқушы қорқытуды елемейді</b> – «айтқанын орындаса ғана құқықбұзушылық» деп ойлайды</p></div>
      </div>
    </section>

    <section class="sec wrap">
      <div class="survey">
        <div>
          <div class="sec-head"><span class="kicker">${I("chart-no-axes-column")} Біздің сауалнама</span>
            <h2>Оқушылар заңды біледі. Ең әлсіз тұсы – қорқыту мен ұрлық</h2>
            <p>«Бұл жағдай құқықбұзушылық па?» деген сұраққа дұрыс жауап берген оқушылардың үлесі.</p></div>
          <div class="bars">${window.SURVEY.map(([n, v]) => `
            <div class="bar-row${low.has(n) ? " low" : ""}"><div class="lb"><span>${n}</span><span>${String(v).replace(".", ",")}%</span></div>
            <div class="tr"><div class="fl" data-w="${v}%"></div></div></div>`).join("")}</div>
        </div>
        <aside class="insight">
          <h3>Біз не түсіндік?</h3>
          <p class="big">Оқушылар заңды біледі, бірақ қиын сәтте не істеу керегін білмейді немесе үндемей қалады.</p>
          <p>Сондықтан платформаның мақсаты – <b>білімді әрекетке айналдыру</b>. Квесттер сауалнамада ең әлсіз шыққан тақырыптардан басталады.</p>
          <a class="btn navy" href="#bil">Қорқыту квестінен баста ${I("arrow-right")}</a>
        </aside>
      </div>
    </section>

    <section class="sec wrap" style="padding-top:0">
      <div class="sec-head"><span class="kicker">${I("route")} Үш қадам</span><h2>Біл → Қорған → Хабарла</h2></div>
      <div class="steps">
        <a class="step s1 lift" href="#bil"><span class="ico">${I("map")}</span><h3>БІЛ</h3>
          <p>8 квест, 56 өмірлік жағдаят. Әр таңдаудың салдарын көр, «Заң не дейді?» деген сұраққа жауап ал.</p>
          <span class="go">Квестке өту ${I("arrow-right")}</span></a>
        <a class="step s2 lift" href="#qorgan"><span class="ico">${I("shield")}</span><h3>ҚОРҒАН</h3>
          <p>Әр жағдайға 3 қадамдық нұсқаулық: дәлелді сақта, кімге айтатыныңды біл, заңға сүйен.</p>
          <span class="go">Нұсқаулықтар ${I("arrow-right")}</span></a>
        <a class="step s3 lift" href="#habarla"><span class="ico">${I("message-square-warning")}</span><h3>ХАБАРЛА</h3>
          <p>Көрген-білгеніңді атыңды жазбай-ақ хабарла. Код арқылы хабарыңның мәртебесін тексер.</p>
          <span class="go">Хабар жіберу ${I("arrow-right")}</span></a>
      </div>
    </section>`;
  }

  /* ---------- БІЛ: квест картасы ---------- */
  function vBil() {
    const tot = totalScore(), bc = badgeCount();
    const meBar = me ? `
      <div class="me-bar">
        <div><div class="tot">${tot} <small>/ ${MAXALL} ұпай · ${bc}/8 белгі</small></div></div>
        <div class="prog"><i data-w="${(tot / MAXALL * 100).toFixed(1)}%"></i></div>
      </div>` : `
      <div class="me-bar"><div>Ұпайың сақталып, рейтингке түсуі үшін кір.</div>
      <div><button class="btn gold" id="bilLogin" type="button">${I("log-in")} Аты-жөнімді енгізу</button></div></div>`;
    return `
    <section class="page-hero"><div class="wrap">
      <span class="kicker">${I("map")} БІЛ · Квест картасы</span>
      <h1>8 квест, 56 жағдаят</h1>
      <p>Барлық квест ашық. Бірақ ұсынылатын реті бойынша жүрсең – сауалнамада ең әлсіз шыққан тақырыптардан бастайсың. Әр квесттен 50 және одан көп ұпай жинасаң – белгі аласың.</p>
      ${meBar}
    </div></section>

    <section class="sec wrap" style="padding-bottom:20px">
      <h3>Белгілер жинағы</h3>
      <div class="badges">${Q.map(q => { const got = (qState(q.id).best || 0) >= BADGE_MIN; return `
        <div class="bdg${got ? " got" : ""}"><div class="medal${got ? " got" : ""}">${I(got ? q.icon : "lock")}</div>${esc(q.badge)}</div>`; }).join("")}</div>
      ${bc === 8 ? `<div class="card cert-cta" style="margin-top:22px"><div><h3>${I("crown")} Сен – ҚҰҚЫҚ САҚШЫСЫ!</h3><p>Барлық 8 белгі жиналды. Сертификатыңды ал.</p></div><a class="btn gold" href="#sertifikat">Сертификат</a></div>` : ""}
    </section>

    <section class="sec wrap" style="padding-top:20px">
      <div class="road">${Q.map((q, i) => {
        const st = qState(q.id), run = st.run, best = st.best;
        const pct = run ? run.answers.length / 7 * 100 : best != null ? 100 : 0;
        const got = (best || 0) >= BADGE_MIN;
        const label = run ? `Жалғастыру · ${run.answers.length}/7` : best != null ? `Ең жақсы нәтиже: <b>${best}</b>/70` : "Әлі басталған жоқ";
        return `
        <div class="stop${best != null ? " done" : ""}" style="--c:${q.color}">
          <span class="dot">${best != null ? window.icon("check") : i + 1}</span>
          <a class="qcard lift" href="#quest-${q.id}">
            <span class="qi">${I(q.icon)}</span>
            <div>
              <span class="rec">Ұсынылатын реті: ${i + 1}</span>
              <h3>${esc(q.title)}</h3>
              <p class="sub">${esc(q.sub)}</p>
              <div class="prog light"><i data-w="${pct}%"></i></div>
              <div class="meta"><span>${label}</span>${got ? `<span class="bd">${I("award")} ${esc(q.badge)}</span>` : ""}</div>
            </div>
          </a>
        </div>`; }).join("")}
      </div>
    </section>`;
  }

  /* ---------- Квест ---------- */
  function vQuest(id) {
    const q = Q.find(x => x.id === id);
    if (!q) return vNotFound();
    const st = qState(q.id);
    if (!play || play.q.id !== q.id) {
      play = st.run ? { q, answers: st.run.answers.slice(), showing: false } : { q, answers: null, showing: false };
    }
    const head = (sub) => `
      <section class="play-head" style="--c:${q.color}"><div class="wrap">
        <div class="row"><a class="back" href="#bil">${I("arrow-left")} Квест картасы</a>
          ${play.answers ? `<span class="score-pill">${I("star")} <span id="score">${play.answers.reduce((a, b) => a + b, 0)}</span></span>` : ""}</div>
        <h1>${I(q.icon)} ${esc(q.title)}</h1>
        ${sub}
      </div></section>`;

    // Бастау экраны
    if (!play.answers) {
      return head(`<p style="margin:0;opacity:.9">${esc(q.sub)}</p>`) + `
      <section class="wrap play-body" style="--c:${q.color}"><div class="scene">
        <div class="card situation">
          <span class="lbl">${I("info")} Квест туралы</span>
          <p class="txt">Сені 7 жағдаят күтіп тұр. Әрқайсысында «Сен не істейсің?» деген сұраққа жауап бересің. Қауіпсіз әрі заңды әрекет үшін – 10 ұпай, жартылай дұрыс әрекет үшін – 5 ұпай, қауіпті әрекет үшін – 0.</p>
          <div class="two" style="margin-top:20px">
            <div class="box" style="background:#F1F5F9"><h4>${I("award")} Белгі</h4><p>«${esc(q.badge)}» – ${BADGE_MIN}+ ұпай</p></div>
            <div class="box" style="background:#F1F5F9"><h4>${I("star")} Нәтижең</h4><p>${st.best != null ? `Ең жақсысы: ${st.best}/70` : "Әлі өтпедің"}</p></div>
          </div>
          <button class="btn primary wide" id="qStart" type="button" style="margin-top:20px">${I("play")} ${st.best != null ? "Қайта өту" : "Бастау"}</button>
        </div>
      </div></section>`;
    }

    // Нәтиже экраны
    if (play.answers.length >= 7 && !play.showing) return vResult(q);

    const idx = play.showing ? play.answers.length - 1 : play.answers.length;
    const sc = q.scenarios[idx];
    if (!play.order || play.order.idx !== idx) play.order = { idx, list: shuffle([0, 1, 2]) };
    const picked = play.showing ? play.pickedOpt : null;
    const pct = ((play.showing ? idx + 1 : idx) / 7 * 100).toFixed(1);

    return head(`<div class="prog"><i style="width:${pct}%"></i></div><div class="pcount">Жағдаят ${idx + 1} / 7</div>`) + `
    <section class="wrap play-body" style="--c:${q.color}"><div class="scene">
      <div class="card situation">
        <span class="lbl">${I("map-pin")} Жағдай</span>
        <p class="txt">${esc(sc.text)}</p>
      </div>
      <p class="qq">Сен не істейсің?</p>
      <div class="choices">${play.order.list.map((oi, k) => {
        const o = sc.options[oi];
        const cls = picked == null ? "" : ` p${o.p}${picked === oi ? " picked" : " dim"}`;
        return `<button class="choice${cls}" type="button" data-o="${oi}" ${picked != null ? "disabled" : ""}>
          <span class="let">${LET[k]}</span><span>${esc(o.t)}</span><span class="pts">+${o.p}</span></button>`; }).join("")}
      </div>
      ${picked != null ? vAfter(sc, sc.options[picked], idx) : ""}
    </div></section>`;
  }
  function vAfter(sc, o, idx) {
    const best = sc.options.find(x => x.p === 10);
    return `<div class="after">
      <div class="box res p${o.p}"><h4>${I(o.p === 10 ? "circle-check" : o.p === 5 ? "circle-alert" : "circle-x")} Салдары · ${ptsWord(o.p)} (+${o.p})</h4>
        <p>${esc(o.c)}</p>
        ${o.p !== 10 ? `<p style="margin-top:10px"><b>Ең дұрыс жол:</b> ${esc(best.t)}.</p>` : ""}</div>
      <div class="box law"><h4>${I("scale")} Заң не дейді?</h4><p>${esc(sc.law)}</p>
        <div class="nums"><a href="tel:102">102 – полиция</a><a href="tel:112">112 – құтқару</a><a href="tel:111">111 – балаларға көмек</a></div></div>
      <div class="next-row"><button class="btn primary" id="qNext" type="button">${idx < 6 ? "Келесі жағдаят" : "Нәтижені көру"} ${I("arrow-right")}</button></div>
    </div>`;
  }
  function vResult(q) {
    const score = play.answers.reduce((a, b) => a + b, 0);
    const got = score >= BADGE_MIN;
    const nextQ = Q[Q.findIndex(x => x.id === q.id) + 1];
    const all = badgeCount() === 8;
    return `
    <section class="play-head" style="--c:${q.color}"><div class="wrap">
      <div class="row"><a class="back" href="#bil">${I("arrow-left")} Квест картасы</a></div>
      <h1>${I("flag")} Квест аяқталды!</h1>
    </div></section>
    <section class="wrap play-body"><div class="card result">
      <p class="muted" style="margin:0">«${esc(q.title)}» квесті</p>
      <div class="big" data-count="${score}">0</div><div class="muted">ұпай / 70</div>
      <div class="mini">${play.answers.map(p => `<i class="p${p}" title="+${p}"></i>`).join("")}</div>
      <div class="medal${got ? " got" : ""}">${I(got ? q.icon : "lock")}</div>
      ${got ? `<h3>Белгі алдың: «${esc(q.badge)}»</h3>` : `<h3>Белгіге аз қалды!</h3><p class="muted">Белгі алу үшін кемінде ${BADGE_MIN} ұпай керек. Қайта өтіп көр.</p>`}
      ${all ? `<div class="card cert-cta" style="margin-top:16px;text-align:left"><div><h3>${I("crown")} ҚҰҚЫҚ САҚШЫСЫ!</h3><p>Барлық 8 белгіні жинадың.</p></div><a class="btn gold" href="#sertifikat">Сертификат алу</a></div>` : ""}
      <div class="report-cta"><p>Мұндай жағдайды өмірде көрдің бе?</p>
        <a class="btn primary wide" href="#habarla" id="toReport" data-type="${esc(q.title)}">${I("message-square-warning")} Хабарла</a></div>
      <div class="acts">
        ${nextQ ? `<a class="btn navy" href="#quest-${nextQ.id}">Келесі квест: ${esc(nextQ.title)} ${I("arrow-right")}</a>` : ""}
        <button class="btn outline" id="qAgain" type="button">${I("rotate-ccw")} Қайта өту</button>
        <a class="btn outline" href="#bil">${I("map")} Квест картасына оралу</a>
      </div>
    </div></section>`;
  }
  function bindQuest(id) {
    const q = Q.find(x => x.id === id);
    if (!q) return;
    const start = $("#qStart");
    if (start) start.onclick = () => {
      if (!me) { openLogin(() => { refreshPlayer().then(() => { play = null; beginQuest(q); }); }); return; }
      beginQuest(q);
    };
    $$(".choice", app).forEach(b => b.onclick = () => pick(q, +b.dataset.o, b));
    const nx = $("#qNext");
    if (nx) nx.onclick = () => next(q);
    const again = $("#qAgain");
    if (again) again.onclick = () => beginQuest(q);
    const tr = $("#toReport");
    if (tr) tr.onclick = () => { draft.type = tr.dataset.type; };
  }
  async function beginQuest(q) {
    play = { q, answers: [], showing: false };
    if (me) player = await Store.saveQuest(me.key, q.id, { run: { answers: [] } });
    paint(vQuest(q.id), true); bindQuest(q.id);
  }
  async function pick(q, oi, btn) {
    if (play.showing) return;
    const o = q.scenarios[play.answers.length].options[oi];
    play.answers.push(o.p); play.showing = true; play.pickedOpt = oi;
    fly(btn, o.p);
    if (me) player = await Store.saveQuest(me.key, q.id, { run: { answers: play.answers.slice() } });
    const y = scrollY;
    paint(vQuest(q.id)); bindQuest(q.id);
    scrollTo(0, y);
    const after = $(".after");
    if (after) after.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }
  async function next(q) {
    play.showing = false; play.pickedOpt = null;
    if (play.answers.length >= 7) {
      const score = play.answers.reduce((a, b) => a + b, 0);
      const hadBadge = (qState(q.id).best || 0) >= BADGE_MIN;
      if (me) { player = await Store.saveQuest(me.key, q.id, { run: null, done: true, score }); renderChip(); }
      paint(vQuest(q.id), true); bindQuest(q.id);
      if (score >= BADGE_MIN && !hadBadge) setTimeout(confetti, 300);
      if (badgeCount() === 8 && !hadBadge && score >= BADGE_MIN) toast("Құттықтаймыз! Сен – ҚҰҚЫҚ САҚШЫСЫ!");
      return;
    }
    paint(vQuest(q.id), true); bindQuest(q.id);
  }

  /* ---------- ҚОРҒАН ---------- */
  function vQorgan() {
    const lines = [["102", "Полиция", "Қауіп төнсе, құқықбұзушылық болып жатса"], ["112", "Бірыңғай құтқару қызметі", "Жарақат, өрт, кез келген төтенше жағдай"], ["111", "Балалар мен отбасына көмек", "Кеңес, қолдау, психологиялық көмек"]];
    return `
    <section class="page-hero"><div class="wrap">
      <span class="kicker">${I("shield")} ҚОРҒАН</span>
      <h1>Не істеу керек?</h1>
      <p>Әр жағдайға үш қадам: дәлелді сақта немесе қауіпсіз жерге кет, кімге айту керегін біл, заңның сен жағында екенін ұмытпа.</p>
    </div></section>
    <section class="sec wrap" style="padding-bottom:10px">
      <h2>Сенім телефондары</h2>
      <div class="lines">${lines.map(([n, t, d]) => `
        <a class="line lift" href="tel:${n}"><b>${n}</b><div><div class="t">${t}</div><div class="d">${d}</div></div><span class="ph">${I("phone")}</span></a>`).join("")}</div>
      <p class="hint">Телефоннан басқанда қоңырау бірден басталады. Компьютерден кірсең – нөмірді телефонда тер.</p>
    </section>
    <section class="sec wrap">
      <h2>8 жағдайға 3 қадам</h2>
      <div class="guides">${Q.map(q => `
        <article class="card guide" style="--c:${q.color}">
          <div class="gh"><span class="qi">${I(q.icon)}</span><h3>${esc(q.title)}</h3></div>
          <ol>
            <li><span class="k">${I("camera")}</span><div><b>Дәлелді сақта / қауіпсіз жерге кет</b><p>${esc(q.guide.save)}</p></div></li>
            <li><span class="k">${I("users")}</span><div><b>Кімге айту керек</b><p>${esc(q.guide.tell)}</p></div></li>
            <li><span class="k">${I("scale")}</span><div><b>Заң не дейді</b><p>${esc(q.guide.law)}</p></div></li>
          </ol>
          <a class="btn small outline" href="#quest-${q.id}" style="margin-top:16px">Квестте жаттығу ${I("arrow-right")}</a>
        </article>`).join("")}</div>
    </section>
    <section class="sec wrap" style="padding-top:0">
      <div class="card" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
        <span class="step s2" style="padding:0;box-shadow:none"><span class="ico" style="background:var(--red)">${I("siren")}</span></span>
        <div style="flex:1 1 260px"><h3 style="margin:0 0 4px">ДАБЫЛ батырмасы</h3><p class="muted" style="margin:0">Кез келген беттің төменгі оң жағында тұр. Басқанда 102, 112, 111 нөмірлеріне бірден қоңырау шалуға болады.</p></div>
        <button class="btn" style="background:var(--red);color:#fff" type="button" id="qorganSos">${I("siren")} Ашып көру</button>
      </div>
    </section>`;
  }

  /* ---------- ХАБАРЛА ---------- */
  function vHabarla() {
    if (ui.lastCode) {
      const code = ui.lastCode;
      return `
      <section class="page-hero"><div class="wrap"><span class="kicker">${I("circle-check")} ХАБАРЛА</span><h1>Хабарың жіберілді</h1><p>Рақмет, сен үнсіз қалмадың.</p></div></section>
      <section class="sec wrap"><div class="card code-box" style="max-width:620px;margin:0 auto">
        <p class="muted" style="margin:0">Сенің хабарыңның коды:</p>
        <div class="code">${esc(code)}</div>
        <p>Осы кодты сақтап қой. Ол арқылы хабарыңның қай кезеңде екенін көре аласың.</p>
        <div class="two" style="margin-top:18px">
          <button class="btn navy" type="button" id="copyCode">${I("copy")} Кодты көшіру</button>
          <a class="btn primary" href="#status">${I("search")} Мәртебесін тексеру</a>
        </div>
        <button class="btn outline wide" type="button" id="newRep" style="margin-top:12px">Тағы хабар жіберу</button>
        <p class="hint" style="margin-top:16px">Қауіп төніп тұрса, сайтқа жазумен шектелме: 102 – полиция, 112 – құтқару қызметі, 111 – балаларға көмек.</p>
      </div></section>`;
    }
    const d = draft;
    return `
    <section class="page-hero"><div class="wrap">
      <span class="kicker">${I("message-square-warning")} ХАБАРЛА</span>
      <h1>Анонимді хабарлама</h1>
      <p>Құқықбұзушылықты көрдің бе, әлде өзің тап болдың ба? Жаз. Хабарды мектеп психологы ғана көреді.</p>
    </div></section>
    <section class="sec wrap"><div class="rep-grid">
      <form class="card" id="repForm" novalidate>
        <div class="anon">${I("lock")} <span>Атыңды жазбасаң да болады. Сенің хабарың құпия сақталады.</span></div>
        <label>Оқиғаның түрі</label>
        <div class="chips" role="radiogroup" aria-label="Оқиғаның түрі">${TYPES.map((t, i) => `
          <input type="radio" name="rType" id="rType${i}" value="${esc(t)}" ${d.type === t ? "checked" : ""}><label for="rType${i}">${esc(t)}</label>`).join("")}</div>
        <div class="two">
          <div><label for="rPlace">Орны</label>
            <select id="rPlace" name="rPlace"><option value="">Таңда</option>${PLACES.map(p => `<option ${d.place === p ? "selected" : ""}>${p}</option>`).join("")}</select></div>
          <div><label for="rWhen">Уақыты</label><input id="rWhen" name="rWhen" type="datetime-local" value="${esc(d.when || "")}"></div>
        </div>
        <div class="two">
          <div><label for="rCls">Сыныбы <span class="opt">(міндетті емес)</span></label><input id="rCls" name="rCls" maxlength="12" placeholder="Мысалы: 7 «А»" value="${esc(d.cls || "")}"></div>
          <div><label for="rName">Атың <span class="opt">(міндетті емес)</span></label><input id="rName" name="rName" maxlength="40" placeholder="Жазбасаң – аноним" value="${esc(d.name || "")}"></div>
        </div>
        <label for="rText">Не болды?</label>
        <textarea id="rText" name="rText" maxlength="1500" placeholder="Не болғанын өз сөзіңмен жаз. Кім, қайда, қашан – білгеніңді ғана жаз.">${esc(d.text || "")}</textarea>
        <label for="rFile">Скриншот <span class="opt">(міндетті емес)</span></label>
        <div class="file"><input id="rFile" type="file" accept="image/*"><div id="rPrev"></div></div>
        <button class="btn primary wide" type="submit" style="margin-top:20px">${I("send")} Хабарды жіберу</button>
        <p class="hint">Жіберілген хабар полицияға қоңырау шалуды алмастырмайды. Қауіп төнсе – 102.</p>
      </form>
      <aside style="display:grid;gap:18px">
        <div class="witness">
          <h3>Куәгер болсаң, үндеме</h3>
          <p>Әлімжеттік пен қорқыту үнсіздіктің арқасында ғана жалғасады. Сенің бір хабарың біреудің мектепке қорықпай келуіне себеп болуы мүмкін.</p>
          <ul><li>Хабарлау – сатқындық емес, көмек.</li><li>Атыңды жазу міндетті емес.</li><li>Хабарды тек мектеп психологы көреді.</li></ul>
        </div>
        <div class="card">
          <h3>${I("search")} Хабарымның мәртебесі</h3>
          <p class="muted">Хабар жібергенде берілген кодты енгіз.</p>
          <a class="btn navy wide" href="#status">Мәртебені тексеру</a>
        </div>
      </aside>
    </div></section>`;
  }
  function bindHabarla() {
    const f = $("#repForm");
    if (!f) {
      const cp = $("#copyCode");
      if (cp) cp.onclick = () => copyText(ui.lastCode, "Код көшірілді");
      const nr = $("#newRep");
      if (nr) nr.onclick = () => { ui.lastCode = null; paint(vHabarla(), true); bindHabarla(); };
      return;
    }
    let image = "";
    f.addEventListener("input", e => {
      const t = e.target;
      const map = { rPlace: "place", rWhen: "when", rCls: "cls", rName: "name", rText: "text" };
      if (t.name === "rType") draft.type = t.value;
      else if (map[t.id]) draft[map[t.id]] = t.value;
    });
    f.addEventListener("change", e => { if (e.target.name === "rType") draft.type = e.target.value; });
    $("#rFile").addEventListener("change", async e => {
      const file = e.target.files[0];
      if (!file) { image = ""; $("#rPrev").innerHTML = ""; return; }
      try { image = await shrink(file); $("#rPrev").innerHTML = `<img src="${image}" alt="Тіркелген скриншот">`; }
      catch (err) { image = ""; toast("Суретті оқу мүмкін болмады"); }
    });
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const type = (f.querySelector("input[name=rType]:checked") || {}).value;
      const text = $("#rText").value.trim();
      if (!type) { toast("Оқиғаның түрін таңда"); return; }
      if (text.length < 5) { toast("Не болғанын қысқаша жаз"); $("#rText").focus(); return; }
      const r = await Store.addReport({
        type, text, place: $("#rPlace").value, when: $("#rWhen").value,
        cls: $("#rCls").value.trim(), name: $("#rName").value.trim(), image
      });
      await Store.rememberCode(r.code);
      draft = {}; ui.lastCode = r.code;
      paint(vHabarla(), true); bindHabarla();
    });
  }
  function shrink(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = rej;
      fr.onload = () => {
        const img = new Image();
        img.onerror = rej;
        img.onload = () => {
          const k = Math.min(1, 1000 / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL("image/jpeg", .72));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  async function copyText(t, msg) {
    try { await navigator.clipboard.writeText(t); toast(msg); }
    catch (e) { toast("Көшіру мүмкін болмады – қолмен белгілеп ал"); }
  }

  /* ---------- Мәртебе ---------- */
  async function vStatus() {
    const codes = await Store.myCodes();
    return `
    <section class="page-hero"><div class="wrap"><span class="kicker">${I("search")} ХАБАРЛА</span><h1>Хабарымның мәртебесін тексеру</h1>
      <p>Хабар жібергенде берілген кодты енгіз, мысалы: ҮҚ-4821.</p></div></section>
    <section class="sec wrap"><div style="max-width:620px;margin:0 auto">
      <form class="card" id="stForm">
        <label for="stCode" style="margin-top:0">Хабар коды</label>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><input id="stCode" name="stCode" style="flex:1 1 200px" placeholder="ҮҚ-0000" autocomplete="off">
        <button class="btn primary" type="submit">Тексеру</button></div>
        ${codes.length ? `<p class="hint">Осы құрылғыдан жіберілген хабарлар: ${codes.map(c => `<button type="button" class="tag" data-code="${esc(c)}" style="border:0;cursor:pointer">${esc(c)}</button>`).join(" ")}</p>` : ""}
      </form>
      <div id="stOut" style="margin-top:18px"></div>
    </div></section>`;
  }
  function bindStatus() {
    const show = async code => {
      const out = $("#stOut");
      const r = await Store.findReport(code);
      if (!r) { out.innerHTML = `<div class="card empty">${window.icon("search-x")}<p>Мұндай кодпен хабар табылмады. Кодты дұрыс жазғаныңды тексер.</p></div>`; return; }
      const si = STATUSES.indexOf(r.status);
      const expl = ["Хабарың түсті. Психолог жақын арада қарайды.", "Психолог хабарыңмен жұмыс істеп жатыр.", "Мәселе бойынша шара қолданылды. Үнсіз қалмағаның үшін рақмет!"][si];
      out.innerHTML = `<div class="card">
        <div class="rep rh" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b style="font:800 22px var(--h);margin-right:auto">${esc(r.code)}</b>
          ${r.urgent ? '<span class="tag urgent">ЖЕДЕЛ</span>' : ""}<span class="tag ${STATUS_TAG[r.status]}">${esc(r.status)}</span></div>
        <p class="muted" style="margin:6px 0 0">${esc(r.type)} · ${fmtDate(r.created)}</p>
        <div class="track">${STATUSES.map((s, i) => `<div class="${i <= si ? "on" : ""}">${s}</div>`).join("")}</div>
        <p style="margin:12px 0 0">${expl}</p></div>`;
    };
    $("#stForm").addEventListener("submit", e => { e.preventDefault(); const v = $("#stCode").value.trim(); if (v) show(v); });
    $$("[data-code]").forEach(b => b.onclick = () => { $("#stCode").value = b.dataset.code; show(b.dataset.code); });
  }

  /* ---------- Рейтинг ---------- */
  function classBoard(rows) {
    const m = {};
    rows.forEach(r => {
      const k = r.cls.toUpperCase().replace(/\s+/g, " ").trim();
      m[k] = m[k] || { cls: r.cls, total: 0, n: 0, badges: 0 };
      m[k].total += r.total; m[k].n++; m[k].badges += r.badges;
    });
    return Object.values(m).map(c => Object.assign(c, { avg: Math.round(c.total / c.n) })).sort((a, b) => b.avg - a.avg || b.total - a.total);
  }
  async function vReiting() {
    const rows = (await Store.leaderboard()).filter(r => r.done > 0);
    const isP = ui.rateTab === "pupils";
    const list = isP ? rows : classBoard(rows);
    const val = r => isP ? r.total : r.avg;
    const top = list.slice(0, 3);
    const podium = top.length ? `<div class="podium">${[1, 0, 2].map(i => top[i] ? `
      <div class="pod r${i + 1}"><div class="pl">${i + 1}</div><b>${esc(isP ? top[i].name : top[i].cls)}</b><small>${esc(isP ? top[i].cls : top[i].n + " оқушы")}</small><div class="s">${val(top[i])}</div></div>` : "<div></div>").join("")}</div>` : "";
    return `
    <section class="page-hero"><div class="wrap"><span class="kicker">${I("trophy")} Рейтинг</span><h1>Мектепшілік жарыс</h1>
      <p>Оқушылар әр квесттегі ең жақсы нәтижесі бойынша, ал сыныптар оқушыларының орташа ұпайы бойынша бәсекелеседі.</p></div></section>
    <section class="sec wrap" style="max-width:820px">
      <div class="tabs" role="tablist">
        <button type="button" role="tab" data-tab="pupils" class="${isP ? "on" : ""}" aria-selected="${isP}">Оқушылар</button>
        <button type="button" role="tab" data-tab="classes" class="${!isP ? "on" : ""}" aria-selected="${!isP}">Сыныптар</button>
      </div>
      ${list.length ? podium + `<ol class="rank">${list.map((r, i) => `
        <li class="${isP && me && r.name === me.name && r.cls === me.cls ? "me" : ""}"><span class="no">${i + 1}</span>
          <span class="nm"><b>${esc(isP ? r.name : r.cls)}</b><small>${isP ? `${esc(r.cls)} · ${r.badges} белгі` : `${r.n} оқушы · жалпы ${r.total} ұпай`}</small></span>
          <span class="sc">${val(r)}<small>${isP ? "/ 560" : "орташа"}</small></span></li>`).join("")}</ol>`
      : `<div class="card empty">${I("trophy")}<p>Рейтинг әзірге бос. Бірінші болып квест өт!</p><a class="btn primary" href="#bil">Квестті бастау</a></div>`}
    </section>`;
  }
  function bindReiting() {
    $$("[data-tab]").forEach(b => b.onclick = async () => { ui.rateTab = b.dataset.tab; paint(await vReiting()); bindReiting(); });
  }

  /* ---------- Психолог панелі ---------- */
  async function vAdmin() {
    if (!adminOk) return `
      <section class="page-hero"><div class="wrap"><span class="kicker">${I("lock")} Мұғалімдерге арналған</span><h1>Психолог панелі</h1><p>Оқушылардан келген хабарламалар мен статистика.</p></div></section>
      <section class="sec wrap"><form class="card" id="adForm" style="max-width:440px;margin:0 auto">
        <label for="adPw" style="margin-top:0">Құпия сөз</label>
        <input id="adPw" type="password" autocomplete="current-password" required>
        <button class="btn navy wide" type="submit" style="margin-top:16px">${I("log-in")} Кіру</button>
        <p class="hint">Демо-нұсқа үшін құпия сөз: admin2026</p>
      </form></section>`;

    const reps = await Store.listReports();
    const lb = await Store.leaderboard();
    const players = lb.filter(r => r.done > 0);
    const avg = players.length ? Math.round(players.reduce((s, r) => s + r.total, 0) / players.length) : 0;
    const k = { all: reps.length, nw: reps.filter(r => r.status === "Жаңа").length, urg: reps.filter(r => r.urgent && r.status !== "Шешілді").length };
    const tabs = [["reports", "Хабарламалар"], ["stats", "Статистика"], ["export", "CSV жүктеу"]];
    let body = "";
    if (ui.adminTab === "reports") {
      const fl = { all: () => true, urgent: r => r.urgent, "Жаңа": r => r.status === "Жаңа", "Қаралуда": r => r.status === "Қаралуда", "Шешілді": r => r.status === "Шешілді" };
      const shown = reps.filter(fl[ui.filter] || fl.all);
      body = `<div class="filters">${[["all", "Барлығы"], ["urgent", "Жедел"], ["Жаңа", "Жаңа"], ["Қаралуда", "Қаралуда"], ["Шешілді", "Шешілді"]].map(([v, l]) =>
        `<button type="button" data-f="${v}" class="${ui.filter === v ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="reps">${shown.length ? shown.map(r => `
        <article class="rep${r.urgent ? " urg" : ""}">
          <div class="rh"><span class="cd">${esc(r.code)}</span>
            ${r.urgent ? '<span class="tag urgent">ЖЕДЕЛ</span>' : ""}${r.demo ? '<span class="tag demo">ДЕМО</span>' : ""}<span class="tag ${STATUS_TAG[r.status]}">${esc(r.status)}</span></div>
          <div class="rt">${esc(r.type)}</div>
          <div class="rm">${fmtDT(r.created)}${r.place ? " · " + esc(r.place) : ""}${r.cls ? " · " + esc(r.cls) : ""}${r.when ? " · оқиға уақыты: " + esc(r.when.replace("T", " ")) : ""} · ${r.name ? esc(r.name) : "Аноним"}</div>
          <p class="rx">${esc(r.text)}</p>
          ${r.image ? `<img class="rimg" src="${r.image}" alt="Тіркелген скриншот">` : ""}
          <div class="rs"><label for="st-${esc(r.code)}" style="margin:0">Мәртебесі:</label>
            <select id="st-${esc(r.code)}" data-st="${esc(r.code)}">${STATUSES.map(s => `<option ${s === r.status ? "selected" : ""}>${s}</option>`).join("")}</select></div>
        </article>`).join("") : `<div class="card empty">${I("inbox")}<p>Бұл сүзгі бойынша хабарлама жоқ.</p></div>`}</div>`;
    } else if (ui.adminTab === "stats") {
      const byType = {};
      reps.forEach(r => byType[r.type] = (byType[r.type] || 0) + 1);
      const typeRows = Object.entries(byType).sort((a, b) => b[1] - a[1]);
      const maxT = Math.max(1, ...typeRows.map(r => r[1]));
      const weeks = weekly(reps);
      const maxW = Math.max(1, ...weeks.map(w => w.n));
      const perQ = await questStats();
      body = `<div class="charts">
        <div class="card"><h3>Оқиғалар түрлері бойынша</h3><div class="hbars">${typeRows.map(([t, n]) => {
          const c = (Q.find(q => q.title === t) || {}).color || (t === "Жедел дабыл" ? "#E11D48" : "#64748B");
          return `<div class="hbar"><span class="lb">${esc(t)}</span><div class="tr"><div class="fl" style="background:${c}" data-w="${n / maxT * 100}%"></div></div><span class="v">${n}</span></div>`; }).join("") || '<p class="muted">Дерек жоқ</p>'}</div></div>
        <div class="card"><h3>Апталық динамика</h3><p class="muted" style="margin:0">Соңғы 8 аптадағы хабарламалар саны</p>
          <div class="cols">${weeks.map(w => `<div class="col"><span class="cv">${w.n}</span><div class="cb" style="height:${w.n / maxW * 140}px"></div><span>${w.label}</span></div>`).join("")}</div></div>
        <div class="card"><h3>Квесттер бойынша орташа ұпай</h3><div class="hbars">${perQ.map(s => `
          <div class="hbar"><span class="lb">${esc(s.q.title)} <span class="muted">· ${s.n} оқушы</span></span><div class="tr"><div class="fl" style="background:${s.q.color}" data-w="${s.avg / 70 * 100}%"></div></div><span class="v">${s.avg}</span></div>`).join("")}</div></div>
        <div class="card"><h3>Квестке қатысу</h3>
          <div class="kpis" style="grid-template-columns:repeat(2,minmax(0,1fr));margin:10px 0 0">
            <div class="kpi teal"><b>${players.length}</b><span>оқушы квест өтті</span></div>
            <div class="kpi gold"><b>${avg}</b><span>орташа ұпай / 560</span></div>
            <div class="kpi"><b>${players.reduce((s, r) => s + r.badges, 0)}</b><span>белгі берілді</span></div>
            <div class="kpi"><b>${players.filter(r => r.badges === 8).length}</b><span>Құқық сақшысы</span></div>
          </div></div>
      </div>`;
    } else {
      body = `<div class="card"><h3>Деректерді CSV форматында жүктеу</h3>
        <p class="muted">Файл Excel-де қазақ әріптерімен дұрыс ашылады. Жүктеу жұмыс істемесе, «Көшіру» батырмасын басып, мәтінді кестеге қой.</p>
        <div class="exports">
          <button class="btn navy" type="button" data-csv="reports">${I("download")} Хабарламалар</button>
          <button class="btn navy" type="button" data-csv="rating">${I("download")} Оқушылар рейтингі</button>
          <button class="btn navy" type="button" data-csv="classes">${I("download")} Сыныптар рейтингі</button>
          <button class="btn navy" type="button" data-csv="stats">${I("download")} Статистика</button>
        </div>
        <textarea class="csv-out" id="csvOut" readonly hidden aria-label="CSV мәтіні"></textarea>
        <button class="btn outline" type="button" id="csvCopy" hidden style="margin-top:10px">${I("copy")} Көшіру</button>
      </div>`;
    }
    return `
    <section class="page-hero"><div class="wrap"><span class="kicker">${I("heart-handshake")} Психолог панелі</span><h1>Хабарламалар мен статистика</h1>
      <p>«ДЕМО» белгісі бар хабарламалар жүйенің жұмысын көрсетуге арналған мысалдар.</p></div></section>
    <section class="sec wrap">
      <div class="kpis">
        <div class="kpi"><b>${k.all}</b><span>барлық хабар</span></div>
        <div class="kpi teal"><b>${k.nw}</b><span>жаңа</span></div>
        <div class="kpi red"><b>${k.urg}</b><span>жедел, шешілмеген</span></div>
        <div class="kpi"><b>${players.length}</b><span>квестке қатысқан</span></div>
        <div class="kpi gold"><b>${avg}</b><span>орташа ұпай</span></div>
      </div>
      <div class="admin-top">
        <div class="tabs" role="tablist" style="margin:0">${tabs.map(([v, l]) => `<button type="button" role="tab" data-at="${v}" class="${ui.adminTab === v ? "on" : ""}" aria-selected="${ui.adminTab === v}">${l}</button>`).join("")}</div>
        <button class="btn small outline" type="button" id="adOut">${I("log-out")} Шығу</button>
      </div>
      ${body}
    </section>`;
  }
  function weekly(reps) {
    const now = new Date(); now.setHours(23, 59, 59, 999);
    const wk = 7 * 864e5;
    return Array.from({ length: 8 }, (_, i) => {
      const end = now.getTime() - (7 - i) * wk, start = end - wk;
      const s = new Date(start + 1);
      return { label: String(s.getDate()).padStart(2, "0") + "." + String(s.getMonth() + 1).padStart(2, "0"), n: reps.filter(r => r.created > start && r.created <= end).length };
    });
  }
  async function questStats() {
    const lb = await Store.allPlayers();
    return Q.map(q => {
      const vals = lb.map(p => (p.quests[q.id] || {}).best).filter(v => v != null);
      return { q, n: vals.length, avg: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0 };
    });
  }
  function csv(rows) {
    return "\ufeff" + rows.map(r => r.map(v => {
      const s = String(v ?? "");
      return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(",")).join("\n");
  }
  async function buildCsv(kind) {
    if (kind === "reports") {
      const reps = await Store.listReports();
      return ["habarlamalar.csv", csv([["Код", "Түрі", "Жедел", "Мәртебесі", "Күні", "Орны", "Сыныбы", "Оқиға уақыты", "Аты", "Сипаттамасы", "Демо"]].concat(
        reps.map(r => [r.code, r.type, r.urgent ? "иә" : "жоқ", r.status, fmtDT(r.created), r.place, r.cls, r.when, r.name || "Аноним", r.text, r.demo ? "иә" : "жоқ"])))];
    }
    const lb = (await Store.leaderboard()).filter(r => r.done > 0);
    if (kind === "rating") return ["oqushylar-reitingi.csv", csv([["Орын", "Аты-жөні", "Сыныбы", "Ұпай (560-тан)", "Белгілер", "Өткен квесттер"]].concat(lb.map((r, i) => [i + 1, r.name, r.cls, r.total, r.badges, r.done])))];
    if (kind === "classes") return ["synyptar-reitingi.csv", csv([["Орын", "Сынып", "Оқушылар саны", "Орташа ұпай", "Жалпы ұпай", "Белгілер"]].concat(classBoard(lb).map((c, i) => [i + 1, c.cls, c.n, c.avg, c.total, c.badges])))];
    const perQ = await questStats();
    const reps = await Store.listReports();
    const byType = {}; reps.forEach(r => byType[r.type] = (byType[r.type] || 0) + 1);
    return ["statistika.csv", csv([["Көрсеткіш", "Мәні"], ["Квестке қатысқан оқушылар", lb.length], ["Орташа ұпай (560-тан)", lb.length ? Math.round(lb.reduce((s, r) => s + r.total, 0) / lb.length) : 0], ["Барлық хабарлама", reps.length]]
      .concat(perQ.map(s => ["Квест: " + s.q.title + " – орташа ұпай (" + s.n + " оқушы)", s.avg]))
      .concat(Object.entries(byType).map(([t, n]) => ["Хабарлама түрі: " + t, n])))];
  }
  function bindAdmin() {
    const f = $("#adForm");
    if (f) {
      setTimeout(() => $("#adPw").focus(), 30);
      f.addEventListener("submit", async e => {
        e.preventDefault();
        if (await Store.checkPassword($("#adPw").value)) {
          adminOk = true; try { sessionStorage.setItem("uq_admin", "1"); } catch (err) {}
          paint(await vAdmin(), true); bindAdmin();
        } else { toast("Құпия сөз қате"); $("#adPw").select(); }
      });
      return;
    }
    $("#adOut").onclick = async () => { adminOk = false; try { sessionStorage.removeItem("uq_admin"); } catch (err) {} paint(await vAdmin(), true); bindAdmin(); };
    $$("[data-at]").forEach(b => b.onclick = async () => { ui.adminTab = b.dataset.at; paint(await vAdmin()); bindAdmin(); });
    $$("[data-f]").forEach(b => b.onclick = async () => { ui.filter = b.dataset.f; paint(await vAdmin()); bindAdmin(); });
    $$("[data-st]").forEach(s => s.onchange = async () => { await Store.setStatus(s.dataset.st, s.value); toast(`${s.dataset.st}: «${s.value}»`); const y = scrollY; paint(await vAdmin()); bindAdmin(); scrollTo(0, y); });
    $$("[data-csv]").forEach(b => b.onclick = async () => {
      const [name, text] = await buildCsv(b.dataset.csv);
      const out = $("#csvOut"); out.hidden = false; out.value = text.replace(/^\ufeff/, "");
      $("#csvCopy").hidden = false; $("#csvCopy").onclick = () => copyText(out.value, "CSV көшірілді");
      try {
        const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
        const a = document.createElement("a"); a.href = url; a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        toast("Файл жүктелді: " + name);
      } catch (err) { toast("Жүктеу мүмкін болмады – мәтінді көшіріп ал"); }
    });
  }

  /* ---------- Сертификат ---------- */
  function vCert() {
    const bc = badgeCount();
    const ok = me && bc === 8;
    const sample = !ok && ui.certSample;
    const cert = (ok || sample) ? `
      <div class="cert${sample ? " sample" : ""}" id="cert">
        <div class="seal">${I("shield-check")}</div>
        <small class="t">«ҮНСІЗ ҚАЛМА» ПЛАТФОРМАСЫ · СЕРТИФИКАТ</small>
        <h2>ҚҰҚЫҚ САҚШЫСЫ</h2>
        <p>Осы сертификат</p>
        <div class="nm">${esc(ok ? me.name : "Айдар Серікұлы")}</div>
        <p>${esc(ok ? me.cls : "7 «А»")} сынып оқушысына «Үнсіз қалма» құқықтық квестінің барлық 8 кезеңін сәтті өтіп, 8 белгінің бәрін жинағаны үшін берілді. Ол заңды біледі және қиын сәтте дұрыс әрекет ете алады.</p>
        <div class="cb">${Q.map(q => `<div class="medal got" title="${esc(q.badge)}">${I(q.icon)}</div>`).join("")}</div>
        <div class="cf">
          <div><b>${ok ? totalScore() : 520} / 560</b>жиналған ұпай</div>
          <div><b>${fmtDate(Date.now())}</b>берілген күні</div>
          <div><b>Мұхтар Әуезов атындағы мектеп-лицей</b>Меркі ауданы · 2026</div>
        </div>
      </div>
      <div class="center" style="margin-top:22px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
        <button class="btn gold" type="button" id="certPrint">${I("printer")} Басып шығару / PDF-ке сақтау</button>
        ${sample ? `<button class="btn outline" type="button" id="certHide">Үлгіні жабу</button>` : ""}
      </div>
      <p class="hint center">Басып шығару терезесінде «PDF ретінде сақтау» тармағын таңдасаң, сертификат PDF файлы болып сақталады.</p>` : "";
    return `
    <section class="page-hero"><div class="wrap"><span class="kicker">${I("award")} Сертификат</span><h1>«Құқық сақшысы» атағы</h1>
      <p>8 квесттің әрқайсысынан кемінде 50 ұпай жинап, барлық белгіні алған оқушыға беріледі.</p></div></section>
    <section class="sec wrap">
      ${ok ? cert : `
        <div class="card" style="max-width:620px;margin:0 auto 24px;text-align:center">
          <div class="medal" style="width:80px;height:80px">${I("lock")}</div>
          <h3>${me ? `Сенде ${bc}/8 белгі бар` : "Алдымен кір де, квесттерді өт"}</h3>
          <div class="prog light" style="margin:14px 0"><i data-w="${bc / 8 * 100}%"></i></div>
          <p class="muted">Сертификат барлық 8 белгіні жинағанда ашылады.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            <a class="btn primary" href="#bil">Квесттерге өту</a>
            ${!sample ? `<button class="btn outline" type="button" id="certShow">Үлгісін көру</button>` : ""}
          </div>
        </div>${cert}`}
    </section>`;
  }
  function bindCert() {
    const p = $("#certPrint"); if (p) p.onclick = () => { try { window.print(); } catch (e) { toast("Басып шығару мүмкін болмады"); } };
    const s = $("#certShow"); if (s) s.onclick = () => { ui.certSample = true; paint(vCert()); bindCert(); $("#cert").scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); };
    const h = $("#certHide"); if (h) h.onclick = () => { ui.certSample = false; paint(vCert()); bindCert(); };
  }

  function vNotFound() {
    return `<section class="sec wrap center"><h2>Бет табылмады</h2><a class="btn primary" href="#home">Басты бетке</a></section>`;
  }

  /* ================= НАВИГАЦИЯ ================= */
  function paint(html, top) {
    app.innerHTML = html;
    hydrate(app);
    observeAll();
    if (top) scrollTo(0, 0);
  }
  async function route(force) {
    const h = (location.hash || "#home").slice(1) || "home";
    const changed = h !== lastRoute;
    lastRoute = h;
    const navKey = /^quest-/.test(h) ? "bil" : h === "status" ? "habarla" : h;
    $$("[data-nav]").forEach(a => { const on = a.dataset.nav === navKey; a.classList.toggle("on", on); on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
    const qm = h.match(/^quest-(\d+)$/);
    if (!qm) play = null;
    if (h !== "habarla") ui.lastCode = null;
    if (h !== "sertifikat") ui.certSample = false;
    const top = changed || force;
    if (qm) { paint(vQuest(+qm[1]), top); bindQuest(+qm[1]); }
    else if (h === "home") paint(vHome(), top);
    else if (h === "bil") { paint(vBil(), top); const b = $("#bilLogin"); if (b) b.onclick = () => openLogin(); }
    else if (h === "qorgan") { paint(vQorgan(), top); $("#qorganSos").onclick = openSos; }
    else if (h === "habarla") { paint(vHabarla(), top); bindHabarla(); }
    else if (h === "status") { paint(await vStatus(), top); bindStatus(); }
    else if (h === "reiting") { paint(await vReiting(), top); bindReiting(); }
    else if (h === "psiholog") { paint(await vAdmin(), top); bindAdmin(); }
    else if (h === "sertifikat") { paint(vCert(), top); bindCert(); }
    else paint(vNotFound(), top);
    const titles = { home: "Үнсіз қалма", bil: "Біл – квесттер", qorgan: "Қорған", habarla: "Хабарла", status: "Мәртебе", reiting: "Рейтинг", psiholog: "Психолог панелі", sertifikat: "Сертификат" };
    document.title = qm ? `${(Q.find(q => q.id === +qm[1]) || {}).title || "Квест"} – Үнсіз қалма` : (h === "home" ? "Үнсіз қалма" : (titles[h] || "Үнсіз қалма") + " – Үнсіз қалма");
  }

  /* ---------------- Іске қосу ---------------- */
  hydrate(document);
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ draft }));
  async function boot(data) {
    if (data && data.draft) draft = data.draft;
    await refreshPlayer();
    addEventListener("hashchange", () => route());
    route(true);
  }
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data || {});
}
