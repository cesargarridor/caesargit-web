/* Simulador de CaesarGit: un grafo de commits de juguete que funciona en tu navegador.
   Prepara cambios, haz commit, crea ramas, haz checkout con doble clic, fusiona (con conflicto de ejemplo) y deshaz.
   Todo ocurre en tu navegador: sin red, sin cookies, sin almacenamiento. */
(function () {
  var root = document.getElementById("sim");
  if (!root) return;
  var COLORS = ["#2f7bff", "#ff9a1f", "#17b978", "#8b5cf6", "#e5384f", "#0ea5c6"];
  var ROW = 30, LANEW = 18, S, undo = [], sel = null, merging = null, nsha = 0, toastT = 0;

  function sha() { nsha++; var h = ((nsha * 2654435761) >>> 0).toString(16); return (h + "0000000").slice(0, 7); }
  function fresh() {
    nsha = 3;
    return {
      head: "main", t: 8,
      branches: { "main": { head: "c5", lane: 0 }, "feature/login": { head: "f2", lane: 1 } },
      commits: [
        { id: "c5", msg: "Actualiza dependencias", parents: ["c4"], lane: 0, t: 7 },
        { id: "f2", msg: "Valida el token de sesión", parents: ["f1"], lane: 1, t: 6 },
        { id: "c4", msg: "Arregla el scroll del grafo", parents: ["c3"], lane: 0, t: 5 },
        { id: "f1", msg: "Formulario de login", parents: ["c3"], lane: 1, t: 4 },
        { id: "c3", msg: "Estructura del proyecto", parents: ["c2"], lane: 0, t: 3 },
        { id: "c2", msg: "Añade el README", parents: ["c1"], lane: 0, t: 2 },
        { id: "c1", msg: "Initial commit", parents: [], lane: 0, t: 1 }
      ],
      files: [
        { path: "src/app.ts", st: "M", staged: false },
        { path: "src/auth.ts", st: "M", staged: false },
        { path: "README.md", st: "M", staged: false },
        { path: "assets/logo.svg", st: "A", staged: false }
      ],
      conflictSeen: false
    };
  }
  S = fresh();

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function push() { undo.push(JSON.stringify(S)); if (undo.length > 30) undo.shift(); }
  function toast(m) { R.toast.textContent = m; R.toast.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function () { R.toast.classList.remove("on"); }, 2200); }
  function byId(id) { for (var i = 0; i < S.commits.length; i++) if (S.commits[i].id === id) return S.commits[i]; return null; }
  function isAnc(a, b) { /* ¿a es ancestro de b (o igual)? */
    var seen = {}, st = [b];
    while (st.length) { var x = st.pop(); if (x === a) return true; if (seen[x]) continue; seen[x] = 1; var c = byId(x); if (c) c.parents.forEach(function (p) { st.push(p); }); }
    return false;
  }
  function nextLane() { var used = {}; Object.keys(S.branches).forEach(function (k) { used[S.branches[k].lane] = 1; }); var l = 0; while (used[l]) l++; return l; }
  function addCommit(msg, parents, lane) {
    var c = { id: sha(), msg: msg, parents: parents, lane: lane, t: ++S.t };
    S.commits.unshift(c); S.branches[S.head].head = c.id; return c;
  }

  /* ── interfaz ── */
  var R = {};
  root.textContent = "";
  var top = el("div", "gs-top"); root.appendChild(top);
  var brand = el("div", "gs-brand"); var ico = el("img"); ico.src = "assets/logo.png"; ico.width = 18; ico.height = 18; ico.alt = ""; brand.appendChild(ico);
  brand.appendChild(el("b", "", "mi-proyecto")); top.appendChild(brand);
  R.headPill = el("span", "gs-cur"); top.appendChild(R.headPill);
  var tools = el("div", "gs-tools"); top.appendChild(tools);
  function tb(label, fn, title) { var b = el("button", "gs-tb", label); b.type = "button"; if (title) b.title = title; b.addEventListener("click", fn); tools.appendChild(b); return b; }
  R.undoB = tb("↶ Deshacer", doUndo, "Deshace la última acción");
  tb("⑂ Rama nueva", function () { openModal("branch"); });
  tb("⇄ Merge…", function () { openModal("merge"); });
  tb("⟲ Reiniciar", function () { push(); S = fresh(); sel = null; undo = []; render(); toast("Demo reiniciada"); });

  var body = el("div", "gs-body"); root.appendChild(body);
  R.side = el("div", "gs-side"); body.appendChild(R.side);
  var mid = el("div", "gs-mid"); body.appendChild(mid);
  var gh = el("div", "gs-gh"); gh.appendChild(el("span", "", "Grafo")); gh.appendChild(el("span", "", "Mensaje")); gh.appendChild(el("span", "", "Hash")); mid.appendChild(gh);
  R.graph = el("div", "gs-graph"); mid.appendChild(R.graph);
  R.insp = el("div", "gs-insp"); body.appendChild(R.insp);
  R.status = el("div", "gs-status"); root.appendChild(R.status);
  R.toast = el("div", "gs-toast"); root.appendChild(R.toast);
  R.modal = el("div", "gs-back"); R.modal.style.display = "none"; root.appendChild(R.modal);
  R.modal.addEventListener("click", function (e) { if (e.target === R.modal) closeModal(); });

  function laneColor(l) { return COLORS[l % COLORS.length]; }
  function branchesAt(id) { return Object.keys(S.branches).filter(function (k) { return S.branches[k].head === id; }); }

  function renderSide() {
    var s = R.side; s.textContent = "";
    s.appendChild(el("h4", "", "Ramas locales"));
    Object.keys(S.branches).forEach(function (n) {
      var b = el("button", "gs-br" + (n === S.head ? " on" : "")); b.type = "button";
      var d = el("i"); d.style.background = laneColor(S.branches[n].lane); b.appendChild(d); b.appendChild(el("span", "", n));
      if (n === S.head) b.appendChild(el("small", "", "HEAD"));
      b.title = "Doble clic: checkout";
      b.addEventListener("dblclick", function () { checkout(n); });
      s.appendChild(b);
    });
    s.appendChild(el("h4", "", "Consejo"));
    s.appendChild(el("p", "gs-tip", "Doble clic en una rama (aquí o en el grafo) para hacer checkout. Prepara archivos, escribe un mensaje y haz commit."));
  }

  function renderGraph() {
    var g = R.graph; g.textContent = ""; g.style.height = (S.commits.length * ROW) + "px";
    var rows = S.commits.slice().sort(function (a, b) { return b.t - a.t; });
    S.commits = rows;
    var pos = {}; rows.forEach(function (c, i) { pos[c.id] = i; });
    var svgNS = "http://www.w3.org/2000/svg", svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "gs-lanes"); svg.setAttribute("width", 6 * LANEW + 12); svg.setAttribute("height", rows.length * ROW);
    function X(l) { return 12 + l * LANEW; } function Y(i) { return i * ROW + ROW / 2; }
    rows.forEach(function (c, i) {
      c.parents.forEach(function (pid, k) {
        var p = byId(pid); if (!p) return; var j = pos[pid], x1 = X(c.lane), y1 = Y(i), x2 = X(p.lane), y2 = Y(j);
        var path = document.createElementNS(svgNS, "path"), d;
        if (x1 === x2) d = "M" + x1 + " " + y1 + "L" + x2 + " " + y2;
        else if (k === 0 && c.lane > p.lane) d = "M" + x1 + " " + y1 + "L" + x1 + " " + (y2 - ROW * 0.6) + "Q" + x1 + " " + y2 + " " + x2 + " " + y2; /* rama que nace de p */
        else d = "M" + x1 + " " + y1 + "Q" + x2 + " " + y1 + " " + x2 + " " + (y1 + ROW * 0.6) + "L" + x2 + " " + y2; /* merge hacia p */
        path.setAttribute("d", d); path.setAttribute("fill", "none"); path.setAttribute("stroke-width", "2");
        path.setAttribute("stroke", laneColor(c.lane > p.lane && k === 0 ? c.lane : (k === 0 ? c.lane : p.lane)));
        svg.appendChild(path);
      });
    });
    rows.forEach(function (c, i) {
      var n = document.createElementNS(svgNS, "circle"); n.setAttribute("cx", X(c.lane)); n.setAttribute("cy", Y(i)); n.setAttribute("r", c.parents.length > 1 ? 4 : 5);
      n.setAttribute("fill", c.parents.length > 1 ? "var(--s-bg)" : laneColor(c.lane)); n.setAttribute("stroke", laneColor(c.lane)); n.setAttribute("stroke-width", "2"); svg.appendChild(n);
    });
    g.appendChild(svg);
    rows.forEach(function (c, i) {
      var r = el("div", "gs-row" + (sel === c.id ? " on" : "")); r.style.top = (i * ROW) + "px"; r.style.height = ROW + "px";
      var msg = el("div", "gs-msg");
      branchesAt(c.id).forEach(function (n) {
        var p = el("span", "gs-pill" + (n === S.head ? " head" : ""), (n === S.head ? "● " : "") + n);
        p.style.setProperty("--c", laneColor(S.branches[n].lane)); p.title = "Doble clic: checkout";
        p.addEventListener("dblclick", function (e) { e.stopPropagation(); checkout(n); });
        msg.appendChild(p);
      });
      msg.appendChild(el("span", "gs-m", c.msg)); r.appendChild(msg);
      r.appendChild(el("span", "gs-sha", c.id.length > 7 ? c.id.slice(0, 7) : (/^[cf]\d$/.test(c.id) ? ("a" + c.id.slice(1) + "f" + c.id.charCodeAt(0).toString(16) + "e" + c.id.slice(1) + "0").slice(0, 7) : c.id)));
      r.addEventListener("click", function () { sel = sel === c.id ? null : c.id; render(); });
      g.appendChild(r);
    });
  }

  function renderInsp() {
    var p = R.insp; p.textContent = "";
    if (sel) {
      var c = byId(sel);
      p.appendChild(el("h4", "", "Commit"));
      p.appendChild(el("div", "gs-cm", c.msg));
      p.appendChild(el("div", "gs-meta", "Autor: Cuy García · " + (c.parents.length > 1 ? "Merge de " + c.parents.length + " padres" : c.parents.length ? "1 padre" : "commit raíz")));
      var b = el("button", "gs-btn ghost", "← Volver a tus cambios"); b.type = "button"; b.addEventListener("click", function () { sel = null; render(); }); p.appendChild(b);
      return;
    }
    p.appendChild(el("h4", "", "Cambios en " + S.head));
    var un = S.files.filter(function (f) { return !f.staged; }), st = S.files.filter(function (f) { return f.staged; });
    function list(title, arr, staged) {
      var h = el("div", "gs-lh"); h.appendChild(el("span", "", title + " (" + arr.length + ")"));
      if (arr.length) { var a = el("button", "gs-link", staged ? "Quitar todo" : "Preparar todo"); a.type = "button"; a.addEventListener("click", function () { push(); S.files.forEach(function (f) { f.staged = !staged; }); render(); }); h.appendChild(a); }
      p.appendChild(h);
      if (!arr.length) p.appendChild(el("div", "gs-none", staged ? "Nada preparado todavía" : "Sin cambios"));
      arr.forEach(function (f) {
        var r = el("button", "gs-file"); r.type = "button"; r.appendChild(el("b", "st-" + f.st, f.st)); r.appendChild(el("span", "", f.path));
        r.title = staged ? "Clic: quitar del commit" : "Clic: preparar para el commit";
        r.addEventListener("click", function () { push(); f.staged = !f.staged; render(); }); p.appendChild(r);
      });
    }
    list("Sin preparar", un, false); list("Preparados", st, true);
    var ta = el("textarea", "gs-ta"); ta.placeholder = "Resumen del commit"; ta.rows = 2; ta.value = S.draft || ""; ta.setAttribute("aria-label", "Mensaje del commit");
    ta.addEventListener("input", function () { S.draft = ta.value; }); p.appendChild(ta);
    var cb = el("button", "gs-btn", "Commit en " + S.head); cb.type = "button";
    cb.addEventListener("click", function () {
      var msg = (S.draft || "").trim();
      if (!st.length) { toast("Prepara al menos un archivo (clic en él)"); return; }
      if (!msg) { toast("Escribe un mensaje para el commit"); return; }
      push(); addCommit(msg, [S.branches[S.head].head], S.branches[S.head].lane);
      S.files = S.files.filter(function (f) { return !f.staged; }); S.draft = ""; render(); toast("Commit creado en " + S.head);
    });
    p.appendChild(cb);
    var sim = el("button", "gs-link", "+ Simular otro cambio en el disco"); sim.type = "button";
    sim.addEventListener("click", function () { push(); var names = ["src/utils.ts", "docs/guia.md", "src/grafo.tsx", "package.json", "src/cuy.ts"]; var n = names[Math.floor(Math.random() * names.length)]; if (!S.files.some(function (f) { return f.path === n; })) S.files.push({ path: n, st: "M", staged: false }); render(); });
    p.appendChild(sim);
  }

  function renderStatus() {
    var s = R.status; s.textContent = "";
    var n = Object.keys(S.branches).length;
    s.appendChild(el("span", "", "Repositorio: ")); s.appendChild(el("b", "", "mi-proyecto"));
    s.appendChild(el("span", "", S.commits.length + " commits · " + n + " ramas"));
    s.appendChild(el("span", "gs-demo", "Simulación — no toca tus archivos reales"));
  }

  function render() { R.headPill.textContent = "⑂ " + S.head; R.undoB.disabled = !undo.length; renderSide(); renderGraph(); renderInsp(); renderStatus(); }

  function doUndo() { if (!undo.length) return; S = JSON.parse(undo.pop()); sel = null; render(); toast("Acción deshecha"); }
  function checkout(n) { if (n === S.head) return; push(); S.head = n; render(); toast("Checkout a " + n); }

  /* ── modales ── */
  function closeModal() { R.modal.style.display = "none"; R.modal.textContent = ""; }
  function modalBox(title) {
    R.modal.textContent = ""; R.modal.style.display = "grid";
    var m = el("div", "gs-modal"); var h = el("div", "gs-mh"); h.appendChild(el("b", "", title));
    var x = el("button", "gs-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Cerrar"); x.addEventListener("click", closeModal); h.appendChild(x); m.appendChild(h);
    var b = el("div", "gs-mb"); m.appendChild(b); R.modal.appendChild(m); return b;
  }
  function openModal(kind) {
    if (kind === "branch") {
      var b = modalBox("Rama nueva desde " + S.head);
      var i = el("input", "gs-in"); i.placeholder = "p. ej. feature/cuy-cuy"; i.value = "feature/cuy-cuy"; i.setAttribute("aria-label", "Nombre de la rama"); b.appendChild(i);
      b.appendChild(el("p", "gs-hint", "Se creará y se cambiará a ella automáticamente."));
      var ok = el("button", "gs-btn", "Crear rama"); ok.type = "button";
      function go() {
        var n = i.value.trim().replace(/\s+/g, "-");
        if (!n) return; if (S.branches[n]) { toast("Esa rama ya existe"); return; }
        push(); S.branches[n] = { head: S.branches[S.head].head, lane: nextLane() }; S.head = n; closeModal(); render(); toast("Rama " + n + " creada y activa");
      }
      ok.addEventListener("click", go); i.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); }); b.appendChild(ok); i.focus(); i.select();
    } else if (kind === "merge") {
      var others = Object.keys(S.branches).filter(function (n) { return n !== S.head; });
      var bx = modalBox("Merge en " + S.head);
      if (!others.length) { bx.appendChild(el("p", "gs-hint", "No hay otras ramas. Crea una primero.")); return; }
      var sl = el("select", "gs-in"); others.forEach(function (n) { var o = el("option", "", n); o.value = n; sl.appendChild(o); }); sl.setAttribute("aria-label", "Rama a fusionar"); bx.appendChild(sl);
      var ok2 = el("button", "gs-btn", "Fusionar"); ok2.type = "button";
      ok2.addEventListener("click", function () { var src = sl.value; closeModal(); doMerge(src); }); bx.appendChild(ok2);
    }
  }
  function doMerge(src) {
    var h = S.branches[S.head].head, s = S.branches[src].head;
    if (isAnc(s, h)) { toast("Ya está al día: nada que fusionar"); return; }
    if (isAnc(h, s)) { push(); S.branches[S.head].head = s; render(); toast("Fast-forward: " + S.head + " avanza a " + src); return; }
    if (!S.conflictSeen && src === "feature/login") { showConflict(src); return; }
    push(); addCommit("Merge " + src + " en " + S.head, [h, s], S.branches[S.head].lane); render(); toast("Merge completado");
  }
  function showConflict(src) {
    var b = modalBox("Conflictos · 1 archivo");
    b.appendChild(el("p", "gs-hint", "src/auth.ts tiene cambios distintos en las dos ramas. Elige qué lado conservar:"));
    var pre = el("pre", "gs-conf");
    pre.innerHTML = '<span class="cur">&lt;&lt;&lt;&lt;&lt;&lt;&lt; Current (' + S.head + ')\nconst TIMEOUT = 30;</span>\n=======\n<span class="inc">const TIMEOUT = 60; // ' + src + '\n&gt;&gt;&gt;&gt;&gt;&gt;&gt; Incoming</span>';
    b.appendChild(pre);
    var row = el("div", "gs-btns");
    [["Usar Current", "Current"], ["Usar Incoming", "Incoming"], ["Ambos", "ambos"]].forEach(function (x) {
      var k = el("button", "gs-btn" + (x[1] === "ambos" ? " ghost" : ""), x[0]); k.type = "button";
      k.addEventListener("click", function () {
        var h = S.branches[S.head].head, s = S.branches[src].head; push(); S.conflictSeen = true;
        addCommit("Merge " + src + " en " + S.head + " (conflicto resuelto: " + x[1] + ")", [h, s], S.branches[S.head].lane); closeModal(); render(); toast("Conflicto resuelto y merge hecho");
      }); row.appendChild(k);
    }); b.appendChild(row);
  }

  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });
  render();
})();
