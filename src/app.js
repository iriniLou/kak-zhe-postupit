(function () {
  "use strict";

  const Q = window.QUIZ;
  const $ = (s) => document.querySelector(s);
  const FRAMES = document.querySelectorAll("#pics img");
  const LAST = FRAMES.length - 1;                       // 4: kadr1 — старт, kadr5 — последняя
  const TOTAL = Q.rules.filter((r) => r.ok).length;     // 5 правильных правил
  const REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  const SEAL_SVG =
    '<svg viewBox="0 0 60 60" aria-hidden="true">' +
    '<path d="M30 2C38 3 42 1 47 6c6 4 11 8 10 16 2 7 2 13-2 19-2 7-7 12-14 15-6 3-15 3-21 0-7-2-13-7-16-14C1 36 1 28 3 21 5 13 11 7 18 4c4-2 8-2 12-2z" fill="#a3271c"/>' +
    '<circle cx="30" cy="30" r="19" fill="#b8352a"/>' +
    '<circle cx="30" cy="30" r="19" fill="none" stroke="#6a140d" stroke-width="2.5"/>' +
    '<path d="M21 31l6 6 12-14" stroke="#f0c867" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<ellipse cx="21" cy="16" rx="7" ry="3" fill="#fff" opacity=".28" transform="rotate(-30 21 16)"/>' +
    "</svg>";

  let found = 0;
  let current = 0;
  let finished = false;
  let soundOn = true;

  /* ───────── Звуки (синтез, без файлов) ───────── */
  let ac = null;
  function ctx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
    if (ac && ac.state === "suspended") ac.resume();
    return ac;
  }
  function noise(a, dur) {
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource(); src.buffer = buf; return src;
  }
  // шорох и хруст сминаемой бумаги
  function sfxCrumple() {
    const a = soundOn && ctx(); if (!a) return;
    const t0 = a.currentTime;
    for (let i = 0; i < 9; i++) {
      const t = t0 + i * 0.055 + Math.random() * 0.04, dur = 0.05 + Math.random() * 0.07;
      const src = noise(a, dur);
      const hp = a.createBiquadFilter(); hp.type = "bandpass";
      hp.frequency.value = 1500 + Math.random() * 3500; hp.Q.value = 0.7;
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35 + Math.random() * 0.25, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(hp).connect(g).connect(a.destination); src.start(t);
    }
  }
  // росчерк пера
  function sfxStrike() {
    const a = soundOn && ctx(); if (!a) return;
    const t = a.currentTime, src = noise(a, 0.32);
    const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 2;
    bp.frequency.setValueAtTime(2500, t); bp.frequency.linearRampToValueAtTime(5200, t + 0.3);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    src.connect(bp).connect(g).connect(a.destination); src.start(t);
  }
  // печать + «динь»
  function sfxStamp() {
    const a = soundOn && ctx(); if (!a) return;
    const t = a.currentTime;
    const o = a.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.16);
    const g = a.createGain(); g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.22);
    [784, 1174.7].forEach((f, i) => {
      const s = a.createOscillator(); s.type = "triangle"; s.frequency.value = f;
      const sg = a.createGain(), st = t + 0.1 + i * 0.1;
      sg.gain.setValueAtTime(0.0001, st); sg.gain.exponentialRampToValueAtTime(0.16, st + 0.01);
      sg.gain.exponentialRampToValueAtTime(0.0001, st + 0.6);
      s.connect(sg).connect(a.destination); s.start(st); s.stop(st + 0.65);
    });
  }
  // мягкий «шелест» сборки картинки
  function sfxAssemble() {
    const a = soundOn && ctx(); if (!a) return;
    const t = a.currentTime, src = noise(a, 1.1);
    const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(3000, t + 1);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    src.connect(bp).connect(g).connect(a.destination); src.start(t);
  }
  // колокольный перезвон в финале
  function sfxBells() {
    const a = soundOn && ctx(); if (!a) return;
    const t0 = a.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => {
      const t = t0 + i * 0.22;
      [[1, 0.2], [2.76, 0.06], [5.4, 0.03]].forEach(([k, vol]) => {
        const o = a.createOscillator(); o.type = "sine"; o.frequency.value = f * k;
        const g = a.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8 / k + 0.3);
        o.connect(g).connect(a.destination); o.start(t); o.stop(t + 2.2);
      });
    });
  }

  /* ───────── Картинки ───────── */
  function frameFor(n) { return Math.min(LAST, Math.ceil((n * LAST) / TOTAL)); }

  function showFrame(i) {
    FRAMES.forEach((img, j) => img.classList.toggle("on", j === i));
    current = i;
    const cap = $("#caption"), text = (Q.captions && Q.captions[i]) || "";
    $("#capText").textContent = text;
    cap.hidden = !text;
    cap.classList.remove("swap"); void cap.offsetWidth; cap.classList.add("swap");
  }

  function flash() {
    const sc = $("#scene"); sc.classList.remove("flash"); void sc.offsetWidth; sc.classList.add("flash");
  }

  // Новая картинка собирается из кусочков, слетающихся в рамку
  function assemble(i, done) {
    const box = $("#tiles"), scene = $("#scene");
    const img = FRAMES[i];
    if (REDUCED || !box.animate) { showFrame(i); flash(); done(); return; }
    const w = scene.clientWidth, h = scene.clientHeight;
    const cols = w < 480 ? 4 : 5, rows = 3;
    box.textContent = ""; box.classList.remove("settled");
    box.style.setProperty("--img", 'url("' + (img.currentSrc || img.src) + '")');
    const order = shuffle([...Array(cols * rows).keys()]);
    sfxAssemble();
    let left = order.length, fired = false;
    const end = () => {
      if (fired) return; fired = true;
      showFrame(i);
      box.classList.add("settled");
      flash();
      setTimeout(() => { box.textContent = ""; }, 60);
      done();
    };
    order.forEach((cell, k) => {
      const c = cell % cols, r = Math.floor(cell / cols);
      const t = document.createElement("div"); t.className = "tile";
      Object.assign(t.style, {
        left: (c / cols) * 100 + "%", top: (r / rows) * 100 + "%",
        width: 100 / cols + 0.3 + "%", height: 100 / rows + 0.3 + "%",
        backgroundImage: "var(--img)",
        backgroundSize: cols * 100 + "% " + rows * 100 + "%",
        backgroundPosition: (c / (cols - 1)) * 100 + "% " + (r / (rows - 1)) * 100 + "%"
      });
      box.appendChild(t);
      const dx = (Math.random() - 0.5) * w * 0.9, dy = (Math.random() < 0.5 ? -1 : 1) * (h * (0.4 + Math.random() * 0.5));
      const anim = t.animate([
        { transform: `translate(${dx}px, ${dy}px) rotate(${(Math.random() - 0.5) * 70}deg) scale(.35)`, opacity: 0 },
        { opacity: 1, offset: 0.4 },
        { transform: "none", opacity: 1 }
      ], { duration: 560, delay: k * 55, easing: "cubic-bezier(.2,.85,.3,1.15)", fill: "backwards" });
      anim.onfinish = () => { if (--left === 0) end(); };
    });
    setTimeout(end, order.length * 55 + 1400);   // страховка, если анимация не доиграет
  }

  function buildProgress() {
    const box = $("#progress"); box.textContent = "";
    for (let i = 0; i < TOTAL; i++) {
      const d = document.createElement("span"); d.className = "dot"; d.innerHTML = SEAL_SVG;
      box.appendChild(d);
    }
  }
  function updateProgress() {
    document.querySelectorAll(".dot").forEach((d, i) => d.classList.toggle("done", i < found));
  }

  /* ───────── Свитки ───────── */
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);

  // неровный край смятого листа
  function crumpleClip() {
    const pts = [], n = 7;
    for (let k = 0; k <= n; k++) pts.push([(k / n) * 100, rnd(0, 7)]);
    for (let k = 1; k <= 3; k++) pts.push([100 - rnd(0, 2.5), (k / 4) * 100]);
    for (let k = n; k >= 0; k--) pts.push([(k / n) * 100, 100 - rnd(0, 7)]);
    for (let k = 3; k >= 1; k--) pts.push([rnd(0, 2.5), (k / 4) * 100]);
    return "polygon(" + pts.map((p) => p[0].toFixed(1) + "% " + p[1].toFixed(1) + "%").join(",") + ")";
  }

  function buildScrolls() {
    const list = $("#scrolls"); list.textContent = "";
    shuffle(Q.rules.slice()).forEach((rule, idx) => {
      const li = document.createElement("li"); li.className = "slot";
      li.style.animationDelay = idx * 50 + "ms";
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "scroll";
      btn.innerHTML = '<span class="paper"><span class="tw"><span class="txt"></span></span></span><span class="seal">' + SEAL_SVG + "</span>";
      btn.querySelector(".txt").textContent = rule.text;
      btn.style.setProperty("--rot", rnd(-3.5, 3.5).toFixed(1) + "deg");
      btn.style.setProperty("--clip", crumpleClip());
      ["--a1", "--a2", "--a3", "--a4"].forEach((v) => btn.style.setProperty(v, Math.round(rnd(0, 180)) + "deg"));
      btn.addEventListener("click", () => pick(btn, li, rule));
      li.appendChild(btn);
      li._rule = rule; li._btn = btn;
      list.appendChild(li);
    });
  }

  function addNote(li, rule) {
    const n = document.createElement("div");
    n.className = "note " + (rule.ok ? "ok" : "bad");
    n.setAttribute("role", "status");
    const h = document.createElement("b");
    h.textContent = rule.ok ? "✓" : "✗";
    n.appendChild(h);
    n.appendChild(document.createTextNode(rule.note || (rule.ok ? Q.okNote : Q.badNote)));
    li.appendChild(n);
    setTimeout(() => {
      // на телефоне не прячем пояснение под закреплённой картинкой
      const r = n.getBoundingClientRect();
      if (r.bottom > window.innerHeight || r.top < 0) n.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 600);
  }

  function strike(btn, li, rule, quiet) {
    btn.disabled = true;
    btn.classList.add("shake");
    setTimeout(() => {
      btn.classList.remove("shake");
      btn.classList.add("is-struck");
      if (!quiet) sfxStrike();
    }, 300);
    setTimeout(() => {
      btn.classList.add("crumple", "is-bad");
      if (!quiet) sfxCrumple();
      addNote(li, rule);
    }, 820);
    setTimeout(() => btn.classList.remove("crumple"), 1600);
  }

  function pick(btn, li, rule) {
    if (btn.disabled || finished) return;
    if (!rule.ok) { strike(btn, li, rule); return; }

    btn.disabled = true;
    btn.classList.add("is-ok");
    sfxStamp();
    addNote(li, rule);
    found++;
    const c = $(".counter"); $("#cnt").textContent = found;
    c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump");

    const last = found >= TOTAL;
    if (last) finished = true;
    setTimeout(() => {
      flyToScene(btn.querySelector(".paper"), () => {
        updateProgress();
        const next = frameFor(found);
        const after = () => { if (last) finish(); };
        if (next !== current) assemble(next, after);
        else { flash(); after(); }
      });
    }, 380);
  }

  function flyToScene(el, done) {
    const r = el.getBoundingClientRect(), t = $("#scene").getBoundingClientRect();
    const f = document.createElement("div"); f.className = "fly";
    Object.assign(f.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    document.body.appendChild(f);
    const dx = t.left + t.width / 2 - (r.left + r.width / 2);
    const dy = t.top + t.height / 2 - (r.top + r.height / 2);
    if (!f.animate || REDUCED) { f.remove(); done(); return; }
    const anim = f.animate([
      { transform: "none", opacity: 0.95 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 60}px) scale(.55) rotate(-8deg)`, opacity: 0.95, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(.06) rotate(-22deg)`, opacity: 0.2 }
    ], { duration: 700, easing: "cubic-bezier(.4,0,.6,1)" });
    let fired = false;
    const end = () => { if (fired) return; fired = true; f.remove(); done(); };
    anim.onfinish = end;
    setTimeout(end, 1100);
  }

  /* ───────── Финал ───────── */
  function remainingBad() {
    return [...document.querySelectorAll(".slot")].filter((li) => !li._rule.ok && !li._btn.disabled);
  }

  function finish() {
    setTimeout(() => {
      const fin = $("#final");
      fin.classList.remove("hide"); fin.setAttribute("aria-hidden", "false");
      requestAnimationFrame(() => fin.classList.add("show"));
      $("#revealBtn").style.display = remainingBad().length ? "" : "none";
      sfxBells();
      sparks();
      $("#againBtn").focus({ preventScroll: true });
    }, 1300);
  }

  function sparks() {
    if (REDUCED) return;
    const colors = ["#e2b452", "#a3271c", "#f7e9c6", "#c9962e", "#6a140d"];
    for (let i = 0; i < 70; i++) {
      const s = document.createElement("i"); s.className = "spark";
      s.style.left = Math.random() * 100 + "vw";
      s.style.top = -20 - Math.random() * 30 + "vh";
      s.style.background = colors[i % colors.length];
      s.style.setProperty("--dx", (Math.random() - 0.5) * 30 + "vw");
      s.style.setProperty("--rot", Math.random() * 900 + "deg");
      s.style.animationDuration = 3 + Math.random() * 3 + "s";
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 6500);
    }
  }

  function closeFinal() {
    const fin = $("#final");
    fin.classList.remove("show"); fin.classList.add("hide"); fin.setAttribute("aria-hidden", "true");
  }

  function reset() {
    closeFinal();
    found = 0; finished = false;
    $("#cnt").textContent = "0";
    $("#tiles").textContent = "";
    buildScrolls();
    updateProgress();
    showFrame(0);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ───────── Запуск ───────── */
  $("#title").textContent = Q.title;
  $("#task").textContent = Q.task;
  $("#startTitle").textContent = Q.title;
  $("#startIntro").textContent = Q.intro;
  $("#startTask").textContent = Q.task;
  $("#goText").textContent = Q.startButton;
  $("#finalTitle").textContent = Q.finalTitle;
  $("#finalText").textContent = Q.finalText;
  $("#revealBtn").textContent = Q.revealButton;
  $("#againBtn").textContent = Q.againButton;
  $("#final").classList.add("hide");
  buildProgress();
  buildScrolls();
  showFrame(0);

  $("#goBtn").addEventListener("click", () => {
    ctx();   // включаем звук страницы по нажатию (требование браузеров)
    $("#start").classList.add("hide");
  });
  $("#againBtn").addEventListener("click", reset);
  $("#revealBtn").addEventListener("click", () => {
    closeFinal();
    const rest = remainingBad();
    if (rest.length) rest[0].scrollIntoView({ block: "center", behavior: "smooth" });
    rest.forEach((li, i) => setTimeout(() => strike(li._btn, li, li._rule, i > 0), 500 + i * 500));
  });
  $("#soundBtn").addEventListener("click", (e) => {
    soundOn = !soundOn;
    e.currentTarget.setAttribute("aria-pressed", String(soundOn));
  });
})();
