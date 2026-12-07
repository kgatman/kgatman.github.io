/* ============================================================
   Terminal experience
   0. First visit each day: GRUB menu + systemd boot log.
   1. Boot: types each command in .block, then prints its output.
   2. Live prompt: visitors type commands (help, about, contact…).
   3. Window: tabs, find, menu & themes, minimise/maximise/close,
      Activities overview.
   Without JavaScript the page shows all the boot output as-is.
   ============================================================ */
(function () {
  "use strict";

  var body = document.getElementById("term-body");
  var historyEl = document.getElementById("history");
  var form = document.getElementById("prompt");
  var input = document.getElementById("cmd-input");
  var mirror = document.getElementById("mirror");
  var psLabel = document.getElementById("ps-label");
  var term = document.querySelector(".terminal");
  if (!body || !form || !input || !term) return;

  var PS1_INNER = '<span class="ps1">visitor@kgatman</span>:<span class="ps-path">~</span>$';
  var PS1 = '<span class="ps">' + PS1_INNER + "</span>";
  var PY_PS = "&gt;&gt;&gt;";
  var PY_PS2 = "...";
  var finePointer = window.matchMedia("(pointer: fine)").matches;
  var SITE = "https://kgatman.github.io/";
  var CV_PATH = "assets/makhate-makhate-cv.pdf";
  var DOCS = "https://eregister.github.io/docs/";
  var TB_DOCS = "https://eregister.github.io/docs/dhis2/tb-indicators/";
  var PAGE_LOADED = Date.now();

  // The contact address lives in one place: the mailto link in index.html.
  var mailLink = document.querySelector('a[href^="mailto:"]');
  var EMAIL = mailLink ? mailLink.getAttribute("href").replace(/^mailto:/, "") : "";

  /* ---------- Small persistent settings ---------- */
  var store = {
    get: function (k, d) {
      try { var v = localStorage.getItem("kg." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set: function (k, v) { try { localStorage.setItem("kg." + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  var settings = {
    theme: store.get("theme", "ubuntu"),
    crt: store.get("crt", false),
    sound: store.get("sound", true)
  };

  /* ---------- Helpers ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function scrollDown() { body.scrollTop = body.scrollHeight; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function pre(text) { return "<pre>" + esc(text) + "</pre>"; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function rpad(s, n) { s = String(s); return s.length >= n ? s : s + new Array(n - s.length + 1).join(" "); }
  function lpad(s, n) { s = String(s); return s.length >= n ? s : new Array(n - s.length + 1).join(" ") + s; }
  function repeat(ch, n) { return n > 0 ? new Array(Math.floor(n) + 1).join(ch) : ""; }
  function cmdLink(cmd, label) { return '<span class="c-inline" data-run="' + esc(cmd) + '">' + esc(label || cmd) + "</span>"; }

  // Small deterministic random generator, so demo data is the same every visit.
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  function ago(when) {
    var s = (Date.now() - new Date(when).getTime()) / 1000;
    var units = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
    for (var i = 0; i < units.length; i++) {
      if (s >= units[i][1]) { var n = Math.floor(s / units[i][1]); return n + " " + units[i][0] + (n > 1 ? "s" : "") + " ago"; }
    }
    return "just now";
  }

  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  // "Sun Dec  6 18:05" (the format `last` uses)
  function fmtShort(d) {
    d = new Date(d);
    return DAYS[d.getDay()] + " " + MONTHS[d.getMonth()] + " " + (d.getDate() < 10 ? " " : "") + d.getDate() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function fmtLong(d) { d = new Date(d); return fmtShort(d) + ":" + pad(d.getSeconds()) + " " + d.getFullYear(); }

  function browserInfo() {
    var ua = navigator.userAgent, b = "Browser", m;
    if ((m = ua.match(/Edg\/(\d+)/))) b = "Edge " + m[1];
    else if ((m = ua.match(/OPR\/(\d+)/))) b = "Opera " + m[1];
    else if ((m = ua.match(/Firefox\/(\d+)/))) b = "Firefox " + m[1];
    else if ((m = ua.match(/Chrome\/(\d+)/))) b = "Chrome " + m[1];
    else if ((m = ua.match(/Version\/(\d+).*Safari/))) b = "Safari " + m[1];
    var os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" :
      /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "unknown OS";
    return { browser: b, os: os };
  }
  var BROWSER = browserInfo();

  /* ---------- Visits (for "Last login" and `last`) ---------- */
  var VISITS = store.get("visits", []);
  if (!Array.isArray(VISITS)) VISITS = [];
  var PREV_VISIT = VISITS.length ? VISITS[VISITS.length - 1] : null;
  VISITS.push({ t: PAGE_LOADED, b: BROWSER.browser.split(" ")[0] + "/" + BROWSER.os });
  VISITS = VISITS.slice(-10);
  store.set("visits", VISITS);

  var lastLogin = document.getElementById("last-login");
  if (lastLogin) {
    lastLogin.textContent = PREV_VISIT
      ? "Last login: " + fmtLong(PREV_VISIT.t) + " from 127.0.0.1"
      : "Welcome to kgatman OS 26.04.1 LTS (GNU/Linux 7.0.0-44-generic x86_64)";
  }

  /* ---------- GNOME top bar clock ---------- */
  var clock = document.getElementById("gb-clock");
  function tick() {
    if (!clock) return;
    var d = new Date();
    var day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    var time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    clock.textContent = day.replace(",", "") + "  " + time;
  }
  tick();
  setInterval(tick, 15000);

  /* ---------- Themes ---------- */
  var THEMES = {
    ubuntu: "Ubuntu",
    dracula: "Dracula",
    solarized: "Solarized Dark",
    gruvbox: "Gruvbox",
    phosphor: "Green phosphor"
  };
  function applyTheme(name) {
    if (!THEMES[name]) name = "ubuntu";
    Object.keys(THEMES).forEach(function (k) { document.body.classList.remove("theme-" + k); });
    document.body.classList.add("theme-" + name);
    settings.theme = name;
    store.set("theme", name);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", getComputedStyle(document.body).getPropertyValue("--ub-bg").trim() || "#300a24");
  }
  function applyCrt(on) {
    settings.crt = !!on;
    document.body.classList.toggle("crt", settings.crt);
    store.set("crt", settings.crt);
  }
  applyTheme(settings.theme);
  applyCrt(settings.crt);

  /* ---------- Drag, maximise, minimise, close ---------- */
  var winApi = (function windowManager() {
    var win = term;
    var bar = win.querySelector(".term-bar");
    var TOP_BAR = 28;          // GNOME top bar height
    var KEEP_VISIBLE = 120;    // px of the window that must stay on screen
    var small = window.matchMedia("(max-width: 700px)");
    var start = null;

    function clamp(left, top) {
      var w = win.offsetWidth;
      var maxLeft = window.innerWidth - KEEP_VISIBLE;
      var minLeft = KEEP_VISIBLE - w;
      var maxTop = window.innerHeight - bar.offsetHeight;
      return {
        left: Math.min(Math.max(left, minLeft), maxLeft),
        top: Math.min(Math.max(top, TOP_BAR), maxTop)
      };
    }

    // Switch from the CSS-centred layout to explicit pixel coordinates.
    function detach() {
      if (win.classList.contains("floating")) return;
      var r = win.getBoundingClientRect();
      win.style.width = r.width + "px";
      win.style.height = r.height + "px";
      win.style.left = r.left + "px";
      win.style.top = r.top + "px";
      win.classList.add("floating");
    }

    function reset() {
      win.classList.remove("floating");
      ["width", "height", "left", "top"].forEach(function (p) { win.style[p] = ""; });
    }

    bar.addEventListener("pointerdown", function (e) {
      if (small.matches || e.button !== 0 || win.classList.contains("maximized")) return;
      if (e.target.closest("button, .tb-btn, .wb")) return;
      detach();
      start = { x: e.clientX, y: e.clientY, left: win.offsetLeft, top: win.offsetTop };
      bar.setPointerCapture(e.pointerId);
      document.body.classList.add("dragging");
      e.preventDefault();
    });

    bar.addEventListener("pointermove", function (e) {
      if (!start) return;
      var p = clamp(start.left + e.clientX - start.x, start.top + e.clientY - start.y);
      win.style.left = p.left + "px";
      win.style.top = p.top + "px";
    });

    function end(e) {
      if (!start) return;
      start = null;
      document.body.classList.remove("dragging");
      if (bar.hasPointerCapture(e.pointerId)) bar.releasePointerCapture(e.pointerId);
    }
    bar.addEventListener("pointerup", end);
    bar.addEventListener("pointercancel", end);

    // Double-click the title bar: un-maximise, or put the window back in the middle.
    bar.addEventListener("dblclick", function (e) {
      if (e.target.closest("button, .tb-btn, .wb")) return;
      if (win.classList.contains("maximized")) toggleMax();
      else reset();
    });

    // Keep a moved window on screen when the browser is resized.
    window.addEventListener("resize", function () {
      if (small.matches) { reset(); return; }
      if (!win.classList.contains("floating")) return;
      var p = clamp(win.offsetLeft, win.offsetTop);
      win.style.left = p.left + "px";
      win.style.top = p.top + "px";
    });

    /* Maximise / restore */
    var saved = null;
    function toggleMax() {
      if (!win.classList.contains("maximized")) {
        saved = { style: win.getAttribute("style") || "", floating: win.classList.contains("floating") };
        win.removeAttribute("style");
        win.classList.remove("floating");
        win.classList.add("maximized");
      } else {
        win.classList.remove("maximized");
        if (saved) {
          if (saved.style) win.setAttribute("style", saved.style);
          if (saved.floating) win.classList.add("floating");
        }
        saved = null;
      }
      var btn = document.getElementById("wb-max");
      if (btn) btn.setAttribute("aria-label", win.classList.contains("maximized") ? "Restore" : "Maximise");
    }

    /* Minimise / close, and the dock that brings the window back */
    var dock = document.getElementById("dock");
    function showDock(running) {
      if (!dock) return;
      dock.hidden = false;
      dock.classList.toggle("running", running);
    }
    function minimise() {
      closeMenu();
      input.blur();
      win.classList.add("minimized");
      showDock(true);
      Scare.maybe();
    }
    function close() {
      if (busy) return;
      closeMenu();
      closeFind();
      input.blur();
      win.classList.add("closed");
      showDock(false);
    }
    function restore() {
      var wasClosed = win.classList.contains("closed");
      if (wasClosed) freshSession();
      win.classList.remove("minimized", "closed");
      if (dock) dock.hidden = true;
      if (finePointer && !booting) setTimeout(function () { input.focus(); }, 50);
    }
    if (dock) document.getElementById("dock-term").addEventListener("click", restore);

    function on(id, fn) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("click", function (e) { e.stopPropagation(); if (!booting) fn(); });
    }
    on("wb-max", toggleMax);
    on("wb-min", minimise);
    on("wb-close", close);

    return {
      reset: reset,
      hidden: function () { return win.classList.contains("minimized") || win.classList.contains("closed"); },
      restore: restore,
      minimise: minimise
    };
  })();

  /* ---------- Tabs ---------- */
  // Tab 1 owns everything that is already in the terminal body.
  var pane1 = document.createElement("div");
  pane1.className = "pane";
  while (body.firstChild && body.firstChild !== form) pane1.appendChild(body.firstChild);
  body.insertBefore(pane1, form);

  var tabs = [];
  var past = [];
  var pastIdx = 0;
  function makeTab(pane, hist) {
    var t = { pane: pane, hist: hist, past: [], pastIdx: 0, repl: null, pyBuf: [] };
    tabs.push(t);
    return t;
  }
  var cur = makeTab(pane1, historyEl);
  past = cur.past;

  var strip = document.getElementById("tab-strip");
  var titleEl = term.querySelector(".term-title");
  function tabTitle(t) { return t.repl ? "python3" : "visitor@kgatman: ~"; }

  function renderTabs() {
    if (titleEl) titleEl.textContent = tabTitle(cur);
    if (!strip) return;
    strip.innerHTML = "";
    strip.hidden = tabs.length < 2;
    tabs.forEach(function (t) {
      var el = document.createElement("div");
      el.className = "tab" + (t === cur ? " active" : "");
      el.setAttribute("role", "tab");
      el.setAttribute("aria-selected", t === cur ? "true" : "false");
      el.innerHTML = '<span class="tab-title">' + esc(tabTitle(t)) + '</span><button type="button" class="tab-close" aria-label="Close tab">' +
        '<svg viewBox="0 0 16 16"><path d="m5 5 6 6m0-6-6 6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>';
      el.addEventListener("click", function (e) {
        if (e.target.closest(".tab-close")) closeTab(t);
        else switchTab(t);
      });
      el.addEventListener("auxclick", function (e) { if (e.button === 1) closeTab(t); });
      strip.appendChild(el);
    });
  }

  function setPrompt() {
    if (!psLabel) return;
    psLabel.innerHTML = cur.repl ? (cur.pyBuf.length ? PY_PS2 : PY_PS) : PS1_INNER;
    psLabel.classList.toggle("py", !!cur.repl);
  }

  function switchTab(t) {
    if (busy || t === cur) return;
    cur.pastIdx = pastIdx;
    cur.pane.hidden = true;
    cur = t;
    cur.pane.hidden = false;
    historyEl = cur.hist;
    past = cur.past;
    pastIdx = cur.pastIdx;
    input.value = "";
    syncMirror();
    setPrompt();
    renderTabs();
    if (findOpen) runFind();
    scrollDown();
    if (finePointer) input.focus();
  }

  function newTab() {
    if (booting || busy || tabs.length >= 8) return;
    if (winApi.hidden()) winApi.restore();
    var pane = document.createElement("div");
    pane.className = "pane";
    var hist = document.createElement("div");
    pane.appendChild(hist);
    body.insertBefore(pane, form);
    switchTab(makeTab(pane, hist));
  }

  function closeTab(t) {
    if (busy) return;
    if (tabs.length === 1) { document.getElementById("wb-close").click(); return; }
    var i = tabs.indexOf(t);
    tabs.splice(i, 1);
    t.pane.remove();
    if (t === cur) {
      var next = tabs[Math.max(0, i - 1)];
      // switchTab expects a current tab; give it a throwaway one.
      cur = { pane: document.createElement("div"), past: [], pastIdx: 0 };
      switchTab(next);
    }
    renderTabs();
  }

  // Used when the window is reopened after being closed.
  function freshSession() {
    tabs.slice(1).forEach(function (t) { t.pane.remove(); });
    tabs = [tabs[0]];
    var first = tabs[0];
    first.pane.hidden = false;
    first.repl = null;
    first.pyBuf = [];
    first.past.length = 0;
    first.pastIdx = 0;
    cur = first;
    historyEl = first.hist;
    past = first.past;
    pastIdx = 0;
    vimMode = false;
    clearScreen();
    var p = document.createElement("p");
    p.className = "sys";
    p.innerHTML = "Last login: " + esc(fmtLong(Date.now())) + " on pts/0<br />Type " + cmdLink("help") + " to see what you can do.";
    historyEl.appendChild(p);
    setPrompt();
    renderTabs();
  }

  var btnNew = document.getElementById("btn-new-tab");
  if (btnNew) btnNew.addEventListener("click", function (e) { e.stopPropagation(); newTab(); });

  /* ---------- Find bar ---------- */
  var findBar = document.getElementById("find-bar");
  var findInput = document.getElementById("find-input");
  var findCount = document.getElementById("find-count");
  var findOpen = false;
  var hits = [];
  var hitIdx = -1;

  function clearMarks() {
    hits.forEach(function (m) {
      var parent = m.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(m.textContent), m);
      parent.normalize();
    });
    hits = [];
    hitIdx = -1;
  }

  function runFind() {
    clearMarks();
    var q = findInput.value;
    if (!q) { findCount.textContent = ""; return; }
    var lower = q.toLowerCase();
    var walker = document.createTreeWalker(cur.pane, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (n.parentNode.closest("[hidden]")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var text = node.nodeValue, low = text.toLowerCase(), at = low.indexOf(lower);
      if (at === -1) return;
      var frag = document.createDocumentFragment(), from = 0;
      while (at !== -1) {
        if (at > from) frag.appendChild(document.createTextNode(text.slice(from, at)));
        var m = document.createElement("mark");
        m.className = "hit";
        m.textContent = text.slice(at, at + q.length);
        frag.appendChild(m);
        hits.push(m);
        from = at + q.length;
        at = low.indexOf(lower, from);
      }
      if (from < text.length) frag.appendChild(document.createTextNode(text.slice(from)));
      node.parentNode.replaceChild(frag, node);
    });
    if (hits.length) focusHit(hits.length - 1); // start at the newest output, like GNOME Terminal
    else findCount.textContent = "No results";
  }

  function focusHit(i) {
    if (!hits.length) return;
    if (hitIdx >= 0 && hits[hitIdx]) hits[hitIdx].classList.remove("current");
    hitIdx = (i + hits.length) % hits.length;
    hits[hitIdx].classList.add("current");
    hits[hitIdx].scrollIntoView({ block: "nearest" });
    findCount.textContent = (hitIdx + 1) + " of " + hits.length;
  }

  function openFind() {
    if (!findBar || booting) return;
    if (winApi.hidden()) winApi.restore();
    closeMenu();
    findBar.style.top = (body.offsetTop + 6) + "px";
    findBar.hidden = false;
    findOpen = true;
    findInput.focus();
    findInput.select();
    if (findInput.value) runFind();
  }
  function closeFind() {
    if (!findBar || !findOpen) return;
    clearMarks();
    findBar.hidden = true;
    findOpen = false;
    findCount.textContent = "";
    if (finePointer) input.focus();
  }

  if (findBar) {
    findInput.addEventListener("input", runFind);
    findInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); focusHit(hitIdx + (e.shiftKey ? 1 : -1)); }
      else if (e.key === "Escape") { e.preventDefault(); closeFind(); }
    });
    document.getElementById("find-next").addEventListener("click", function () { focusHit(hitIdx - 1); });
    document.getElementById("find-prev").addEventListener("click", function () { focusHit(hitIdx + 1); });
    document.getElementById("find-close").addEventListener("click", closeFind);
    document.getElementById("btn-find").addEventListener("click", function (e) {
      e.stopPropagation();
      if (findOpen) closeFind(); else openFind();
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey && e.shiftKey && (e.key === "F" || e.key === "f")) { e.preventDefault(); openFind(); }
  });

  /* ---------- Hamburger menu ---------- */
  var menu = document.getElementById("term-menu");
  var menuBtn = document.getElementById("btn-menu");
  function check(on) { return '<span class="mi-check">' + (on ? "✓" : "") + "</span>"; }
  function renderMenu() {
    var h = '<button type="button" class="mi" data-act="newtab" role="menuitem">' + check(false) + "New Tab</button>" +
      '<button type="button" class="mi" data-act="find" role="menuitem">' + check(false) + 'Find…<span class="mi-key">Ctrl+Shift+F</span></button>' +
      '<div class="mi-sep"></div><div class="mi-head">Theme</div>';
    Object.keys(THEMES).forEach(function (k) {
      h += '<button type="button" class="mi" data-theme="' + k + '" role="menuitemradio" aria-checked="' + (settings.theme === k) + '">' + check(settings.theme === k) + THEMES[k] + "</button>";
    });
    h += '<div class="mi-sep"></div>' +
      '<button type="button" class="mi" data-act="crt" role="menuitemcheckbox" aria-checked="' + settings.crt + '">' + check(settings.crt) + "CRT effect</button>" +
      '<button type="button" class="mi" data-act="sound" role="menuitemcheckbox" aria-checked="' + settings.sound + '">' + check(settings.sound) + "Keyboard sounds</button>" +
      '<div class="mi-sep"></div>' +
      '<button type="button" class="mi" data-act="about" role="menuitem">' + check(false) + "About kgatman OS</button>";
    menu.innerHTML = h;
  }
  function openMenu() {
    if (!menu || booting) return;
    renderMenu();
    var tr = term.getBoundingClientRect(), br = menuBtn.getBoundingClientRect();
    menu.style.top = (br.bottom - tr.top + 4) + "px";
    menu.style.right = Math.max(8, tr.right - br.right) + "px";
    menu.hidden = false;
  }
  function closeMenu() { if (menu) menu.hidden = true; }
  if (menu && menuBtn) {
    menuBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (menu.hidden) openMenu(); else closeMenu();
    });
    menu.addEventListener("click", function (e) {
      e.stopPropagation();
      var b = e.target.closest(".mi");
      if (!b) return;
      if (b.dataset.theme) { applyTheme(b.dataset.theme); renderMenu(); return; }
      var act = b.dataset.act;
      if (act === "crt") { applyCrt(!settings.crt); renderMenu(); return; }
      if (act === "sound") { settings.sound = !settings.sound; store.set("sound", settings.sound); renderMenu(); return; }
      closeMenu();
      if (act === "newtab") newTab();
      else if (act === "find") openFind();
      else if (act === "about") { run("neofetch"); if (finePointer) input.focus(); }
    });
    document.addEventListener("click", function (e) { if (!e.target.closest("#term-menu")) closeMenu(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
  }

  /* ---------- Outputs of the boot commands, reused by the live commands ---------- */
  var bootBlocks = Array.prototype.slice.call(document.querySelectorAll(".block"));
  function bootOut(i) { return bootBlocks[i] ? bootBlocks[i].querySelector(".out").innerHTML : ""; }

  /* ============================================================
     Synthetic health data (clearly labelled demo data, fictional districts)
     ============================================================ */
  var DEMO = (function () {
    var r = rng(26);
    var districts = [
      ["Riverside", 240], ["Highlands", 170], ["Lowlands", 150], ["Foothills", 115], ["Lakeside", 95],
      ["Northern", 70], ["Southern", 80], ["Plateau", 55], ["Valley", 65], ["Eastern", 85]
    ];
    var quarters = [];
    for (var y = 2024; y <= 2026; y++) for (var q = 1; q <= 4; q++) if (!(y === 2026 && q === 4)) quarters.push(y + "Q" + q);
    var rows = [];
    districts.forEach(function (d) {
      var base = 0.68 + r() * 0.07;
      quarters.forEach(function (p, i) {
        var notified = Math.round(d[1] * (0.88 + r() * 0.26));
        var rate = Math.min(0.94, base + i * 0.011 + (r() - 0.5) * 0.04);
        var cured = Math.round(notified * rate);
        var completed = Math.round(notified * (0.03 + r() * 0.03));
        rows.push({ district: d[0], period: p, notified: notified, cured: cured, completed: completed });
      });
    });
    function csv() {
      var lines = ["district,quarter,notified,cured,completed,cure_rate,success_rate"];
      rows.forEach(function (x) {
        lines.push([x.district, x.period, x.notified, x.cured, x.completed,
          (x.cured / x.notified * 100).toFixed(1), ((x.cured + x.completed) / x.notified * 100).toFixed(1)].join(","));
      });
      return lines.join("\n") + "\n";
    }
    return { rows: rows, quarters: quarters, districts: districts.map(function (d) { return d[0]; }), csv: csv };
  })();

  var INDICATORS = {
    "tb-cure-rate": {
      uid: "TbCureRt01", name: "TB cure rate", unit: "%", formula: "cured ÷ notified × 100",
      calc: function (rs) { var n = 0, c = 0; rs.forEach(function (x) { n += x.notified; c += x.cured; }); return c / n * 100; }
    },
    "tb-treatment-success": {
      uid: "TbTxSucc01", name: "TB treatment success rate", unit: "%", formula: "(cured + completed) ÷ notified × 100",
      calc: function (rs) { var n = 0, c = 0; rs.forEach(function (x) { n += x.notified; c += x.cured + x.completed; }); return c / n * 100; }
    },
    "tb-notifications": {
      uid: "TbNotif001", name: "TB cases notified", unit: "", formula: "count of notified TB cases",
      calc: function (rs) { var n = 0; rs.forEach(function (x) { n += x.notified; }); return n; }
    }
  };

  /* ---------- JSON with syntax colours ---------- */
  function hlJSON(obj) {
    var s = esc(JSON.stringify(obj, null, 2));
    return '<pre class="json">' + s.replace(/(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g,
      function (m, str, colon, lit) {
        if (str) return colon ? '<span class="j-key">' + str + "</span>" + colon : '<span class="j-str">' + str + "</span>";
        if (lit) return '<span class="j-lit">' + m + "</span>";
        return '<span class="j-num">' + m + "</span>";
      }) + "</pre>";
  }

  /* ---------- FHIR (pretend local HAPI server, synthetic records) ---------- */
  var FHIR_BASE = "http://localhost:8080/fhir";
  var TEST_TAG = [{ system: "http://terminology.hl7.org/CodeSystem/v3-ActReason", code: "HTEST", display: "test health data" }];

  function fhirPatient(id) {
    var r = rng(hashStr("patient-" + id));
    var female = r() < 0.5;
    var given = female ? ["Lerato", "Palesa", "Mpho", "Nthabiseng", "Lineo", "Refiloe"] : ["Thabo", "Tumelo", "Teboho", "Katleho", "Neo", "Tshepo"];
    var family = ["Mokoena", "Mofokeng", "Nthako", "Phafane", "Ramohlanka", "Sello"];
    var pick = function (a) { return a[Math.floor(r() * a.length)]; };
    var year = 1960 + Math.floor(r() * 45);
    var district = pick(DEMO.districts);
    return {
      resourceType: "Patient",
      id: String(id),
      meta: { versionId: "3", lastUpdated: new Date(Date.now() - 86400000 * 3).toISOString().replace(/\.\d+Z$/, "Z"), tag: TEST_TAG },
      identifier: [{ use: "usual", type: { text: "Medical Record Number" }, system: "urn:demo:mrn", value: "MRN-" + lpad(String(id).replace(/\D/g, "") || "1", 6).replace(/ /g, "0") }],
      active: true,
      name: [{ use: "official", family: pick(family), given: [pick(given)] }],
      gender: female ? "female" : "male",
      birthDate: year + "-" + pad(1 + Math.floor(r() * 12)) + "-" + pad(1 + Math.floor(r() * 28)),
      address: [{ use: "home", district: district, text: district + " District" }],
      managingOrganization: { reference: "Organization/" + district.toLowerCase() + "-district-hospital", display: district + " District Hospital" }
    };
  }

  function fhirObservations(subject) {
    var r = rng(hashStr("obs-" + subject));
    var results = ["Negative", "Negative", "Presumptive TB", "Negative"];
    var entries = [];
    for (var i = 0; i < 3; i++) {
      var id = "tbscreen-" + (100 + Math.floor(r() * 900));
      var when = new Date(Date.now() - (i * 90 + Math.floor(r() * 30)) * 86400000).toISOString().slice(0, 10);
      entries.push({
        fullUrl: FHIR_BASE + "/Observation/" + id,
        resource: {
          resourceType: "Observation", id: id, meta: { tag: TEST_TAG }, status: "final",
          category: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "survey", display: "Survey" }] }],
          code: { coding: [{ system: "urn:demo:codes", code: "tb-screen", display: "TB symptom screen" }], text: "TB symptom screen" },
          subject: { reference: subject },
          effectiveDateTime: when,
          valueCodeableConcept: { text: results[Math.floor(r() * results.length)] }
        },
        search: { mode: "match" }
      });
    }
    return entries;
  }

  function fhirResponse(path) {
    var clean = path.replace(/^\/+/, "").replace(/^fhir\//, "");
    var m, qs = {};
    var parts = clean.split("?");
    (parts[1] || "").split("&").forEach(function (kv) {
      var p = kv.split("=");
      if (!p[0]) return;
      try { qs[p[0]] = decodeURIComponent(p[1] || ""); } catch (e) { qs[p[0]] = p[1] || ""; }
    });
    var res = parts[0];
    if (res === "metadata") {
      return { status: "200 OK", body: {
        resourceType: "CapabilityStatement", status: "active", date: new Date().toISOString().slice(0, 10), kind: "instance",
        software: { name: "kgatman demo FHIR server", version: "26.04" }, fhirVersion: "4.0.1", format: ["application/fhir+json"],
        rest: [{ mode: "server", resource: [
          { type: "Patient", interaction: [{ code: "read" }, { code: "search-type" }] },
          { type: "Observation", interaction: [{ code: "read" }, { code: "search-type" }], searchParam: [{ name: "subject", type: "reference" }, { name: "code", type: "token" }] }
        ] }]
      } };
    }
    if ((m = res.match(/^Patient\/([A-Za-z0-9\-.]{1,64})$/))) return { status: "200 OK", body: fhirPatient(m[1]) };
    if (res === "Patient") {
      var pts = ["101", "102", "103"].map(function (id) { return { fullUrl: FHIR_BASE + "/Patient/" + id, resource: fhirPatient(id), search: { mode: "match" } }; });
      return { status: "200 OK", body: { resourceType: "Bundle", type: "searchset", total: pts.length, link: [{ relation: "self", url: FHIR_BASE + "/" + clean }], entry: pts } };
    }
    if (res === "Observation") {
      var subject = qs.subject || qs.patient || "Patient/123";
      if (!/^Patient\//.test(subject)) subject = "Patient/" + subject;
      var entries = fhirObservations(subject);
      return { status: "200 OK", body: { resourceType: "Bundle", type: "searchset", total: entries.length, link: [{ relation: "self", url: FHIR_BASE + "/" + clean }], entry: entries } };
    }
    if ((m = res.match(/^Observation\/([A-Za-z0-9\-.]{1,64})$/))) {
      var one = fhirObservations("Patient/123")[0].resource;
      one.id = m[1];
      return { status: "200 OK", body: one };
    }
    return { status: "404 Not Found", body: {
      resourceType: "OperationOutcome",
      issue: [{ severity: "error", code: "not-found", diagnostics: "Unknown resource or path: " + res + ". Try Patient/123, Observation?subject=Patient/123 or metadata." }]
    } };
  }

  /* ---------- DHIS2 analytics (synthetic) ---------- */
  function hbar(value, max, width) {
    // Whole blocks only: the partial-block glyphs come from fallback fonts and break alignment.
    var n = Math.round(Math.max(0, value / max * width));
    return repeat("█", n) + repeat(" ", width - n);
  }
  function spark(values) {
    var ticks = "▁▂▃▄▅▆▇█", lo = Math.min.apply(null, values), hi = Math.max.apply(null, values);
    return values.map(function (v) { return ticks[hi === lo ? 3 : Math.round((v - lo) / (hi - lo) * 7)]; }).join("");
  }
  function fmtVal(ind, v) { return ind.unit === "%" ? v.toFixed(1) + "%" : String(Math.round(v)); }

  function dhis2Analytics(args) {
    var name = "tb-cure-rate", by = "quarter";
    for (var i = 0; i < args.length; i++) {
      var a = args[i], m;
      if ((m = a.match(/^--indicator=(.+)$/))) name = m[1];
      else if (a === "--indicator" && args[i + 1]) name = args[++i];
      else if ((m = a.match(/^--by=(.+)$/))) by = m[1];
      else if (a === "--by" && args[i + 1]) by = args[++i];
      else if (INDICATORS[a]) name = a;
    }
    var ind = Object.prototype.hasOwnProperty.call(INDICATORS, name) ? INDICATORS[name] : null;
    if (!ind) {
      return '<p class="err">dhis2: unknown indicator \'' + esc(name) + "'</p><p>Available: " +
        Object.keys(INDICATORS).map(function (k) { return cmdLink("dhis2 analytics --indicator " + k, k); }).join(" · ") + "</p>";
    }
    var byDistrict = by === "district" || by === "ou";
    var rows = [], header, api;
    if (byDistrict) {
      var latest = DEMO.quarters[DEMO.quarters.length - 1];
      DEMO.districts.forEach(function (d) {
        rows.push({ label: d, v: ind.calc(DEMO.rows.filter(function (x) { return x.district === d && x.period === latest; })) });
      });
      rows.sort(function (a, b) { return b.v - a.v; });
      header = ind.name + " · by district · " + latest;
      api = "/api/analytics?dimension=dx:" + ind.uid + "&dimension=ou:LEVEL-2&filter=pe:" + latest;
    } else {
      DEMO.quarters.forEach(function (p) {
        rows.push({ label: p, v: ind.calc(DEMO.rows.filter(function (x) { return x.period === p; })) });
      });
      header = ind.name + " · national · by quarter";
      api = "/api/analytics?dimension=dx:" + ind.uid + "&dimension=pe:LAST_12_QUARTERS&filter=ou:ROOT";
    }
    var max = ind.unit === "%" ? 100 : Math.max.apply(null, rows.map(function (r) { return r.v; }));
    var labelW = Math.max.apply(null, rows.map(function (r) { return r.label.length; }));
    var width = window.innerWidth < 700 ? 16 : 36;
    var lines = rows.map(function (r) {
      return '<span class="t-dim">' + esc(rpad(r.label, labelW)) + " │</span>" + '<span class="t-green">' + hbar(r.v, max, width) + "</span> " + esc(fmtVal(ind, r.v));
    });
    var tail = "";
    if (!byDistrict) {
      var vals = rows.map(function (r) { return r.v; });
      var delta = vals[vals.length - 1] - vals[0];
      tail = '<span class="t-cyan">trend ' + spark(vals) + "</span>  " + (delta >= 0 ? "+" : "") +
        (ind.unit === "%" ? delta.toFixed(1) + " pts" : Math.round(delta) + " cases") + " over " + vals.length + " quarters";
    }
    return {
      html: '<p class="t-dim">GET ' + esc(api) + "</p>",
      then: function (out, done) {
        setTimeout(function () {
          out.insertAdjacentHTML("beforeend", '<p class="t-dim">200 OK · ' + rows.length + " rows · " + (40 + Math.floor(Math.random() * 90)) + " ms</p>" +
            '<p class="t-bold">' + esc(header) + "</p>");
          var chart = document.createElement("pre");
          chart.className = "chart";
          out.appendChild(chart);
          var k = 0;
          (function next() {
            if (k < lines.length) { chart.insertAdjacentHTML("beforeend", lines[k++] + "\n"); scrollDown(); setTimeout(next, 45); return; }
            out.insertAdjacentHTML("beforeend", (tail ? "<p>" + tail + "</p>" : "") +
              '<p class="t-dim">formula: ' + esc(ind.formula) + " · synthetic demo data, fictional districts</p>" +
              '<p class="t-dim">real indicator docs: <a href="' + TB_DOCS + '" target="_blank" rel="noopener">' + TB_DOCS.replace("https://", "") + "</a></p>");
            scrollDown();
            done();
          })();
        }, 350 + Math.random() * 300);
      }
    };
  }

  /* ---------- HL7 v2 parser ---------- */
  var HL7_SAMPLE = [
    "MSH|^~\\&|OPENMRS|RIVERSIDE_HOSP|DHIS2|MOH_DEMO|20261206101500||ADT^A01^ADT_A01|MSG00042|P|2.5",
    "EVN|A01|20261206101500",
    "PID|1||000123^^^MRN||MOKOENA^LERATO||19900412|F|||12 Kingsway^^Riverside^^100^ZZ",
    "PV1|1|I|TB^WARD 3^BED 7||||1234^SELLO^PALESA|||MED",
    "OBX|1|CE|TB-SCREEN^TB symptom screen^L||PRESUMPTIVE^Presumptive TB^L||||||F"
  ];
  var HL7_SEGS = {
    MSH: ["Message Header", ["Field Separator", "Encoding Characters", "Sending Application", "Sending Facility", "Receiving Application", "Receiving Facility", "Date/Time of Message", "Security", "Message Type", "Message Control ID", "Processing ID", "Version ID"]],
    EVN: ["Event Type", ["Event Type Code", "Recorded Date/Time", "Planned Event Date/Time", "Event Reason Code"]],
    PID: ["Patient Identification", ["Set ID", "Patient ID", "Patient Identifier List", "Alternate Patient ID", "Patient Name", "Mother's Maiden Name", "Date/Time of Birth", "Administrative Sex", "Patient Alias", "Race", "Patient Address"]],
    PV1: ["Patient Visit", ["Set ID", "Patient Class", "Assigned Patient Location", "Admission Type", "Preadmit Number", "Prior Patient Location", "Attending Doctor", "Referring Doctor", "Consulting Doctor", "Hospital Service"]],
    OBX: ["Observation/Result", ["Set ID", "Value Type", "Observation Identifier", "Observation Sub-ID", "Observation Value", "Units", "Reference Range", "Abnormal Flags", "Probability", "Nature of Abnormal Test", "Observation Result Status"]],
    OBR: ["Observation Request", ["Set ID", "Placer Order Number", "Filler Order Number", "Universal Service Identifier"]],
    NK1: ["Next of Kin", ["Set ID", "Name", "Relationship", "Address", "Phone Number"]],
    PD1: ["Patient Additional Demographic", ["Living Dependency", "Living Arrangement", "Patient Primary Facility"]]
  };
  var HL7_EVENTS = { A01: "Admit/visit notification", A02: "Transfer a patient", A03: "Discharge/end visit", A04: "Register a patient", A08: "Update patient information", R01: "Unsolicited observation result", O01: "Order message" };
  var PATIENT_CLASS = { I: "Inpatient", O: "Outpatient", E: "Emergency" };

  function hl7Explain(seg, n, val) {
    var fieldName = (HL7_SEGS[seg] ? HL7_SEGS[seg][1][n - 1] : "") || "";
    if (/^\d{8,14}$/.test(val) && /(Date|Time)/.test(fieldName)) {
      return val.slice(0, 4) + "-" + val.slice(4, 6) + "-" + val.slice(6, 8) + (val.length >= 12 ? " " + val.slice(8, 10) + ":" + val.slice(10, 12) : "");
    }
    if (seg === "MSH" && n === 9) { var ev = val.split("^")[1]; if (HL7_EVENTS[ev]) return HL7_EVENTS[ev]; }
    if (seg === "PV1" && n === 2 && PATIENT_CLASS[val]) return PATIENT_CLASS[val];
    if (seg === "PID" && n === 8) return { F: "Female", M: "Male", O: "Other", U: "Unknown" }[val] || "";
    if (seg !== "MSH" && val.indexOf("^") !== -1) return val.split("^").filter(Boolean).join(" · ");
    return "";
  }

  function hl7Parse(raw) {
    var text = raw && raw.trim() ? raw : HL7_SAMPLE.join("\r");
    var segs = text.split(/\s*(?:\\r|\r\n|\r|\n)\s*|\s+(?=[A-Z][A-Z0-9]{2}\|)/).filter(Boolean);
    if (!segs.length || segs[0].slice(0, 4) !== "MSH|") return { error: "hl7: a message must start with an MSH segment (try: hl7 parse)" };
    var blocks = segs.map(function (s) {
      var id = s.slice(0, 3), info = HL7_SEGS[id] || ["Segment", []];
      var fields = s.split("|"), rows = [];
      var count = id === "MSH" ? fields.length : fields.length - 1;
      for (var n = 1; n <= count; n++) {
        var val = id === "MSH" ? (n === 1 ? "|" : fields[n - 1]) : fields[n];
        if (val === undefined || val === "") continue;
        rows.push({ ref: id + "-" + n, name: info[1][n - 1] || "", val: val, note: hl7Explain(id, n, val) });
      }
      return { id: id, title: info[0], rows: rows };
    });
    return { raw: segs, blocks: blocks };
  }

  /* ---------- GitHub (live) ---------- */
  var ghCache = {};
  function ghFetch(url) {
    if (ghCache[url]) return Promise.resolve(ghCache[url]);
    return fetch(url, { headers: { Accept: "application/vnd.github+json" } }).then(function (res) {
      if (!res.ok) throw new Error(res.status === 403 || res.status === 429 ? "GitHub API rate limit reached, try again in a while" : "HTTP " + res.status);
      return res.json();
    }).then(function (data) { ghCache[url] = data; return data; });
  }
  function spinner(out, label) {
    var p = document.createElement("p");
    p.className = "t-dim";
    out.appendChild(p);
    var frames = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏", i = 0;
    var t = setInterval(function () { p.textContent = frames[i++ % frames.length] + " " + label; }, 80);
    p.textContent = frames[0] + " " + label;
    return function () { clearInterval(t); p.remove(); };
  }

  /* ---------- neofetch ---------- */
  var LOGO = [
    "██╗  ██╗ ██████╗ ",
    "██║ ██╔╝██╔════╝ ",
    "█████╔╝ ██║  ███╗",
    "██╔═██╗ ██║   ██║",
    "██║  ██╗╚██████╔╝",
    "╚═╝  ╚═╝ ╚═════╝ "
  ];
  function uptime() {
    var m = Math.floor((Date.now() - PAGE_LOADED) / 60000), h = Math.floor(m / 60);
    m = m % 60;
    if (!h) return m + " min" + (m === 1 ? "" : "s");
    return h + " hour" + (h > 1 ? "s" : "") + ", " + m + " min" + (m === 1 ? "" : "s");
  }
  function neofetch() {
    var info = [
      ["", '<span class="t-green t-bold">visitor</span>@<span class="t-green t-bold">kgatman</span>'],
      ["", "---------------"],
      ["OS", "kgatman OS 26.04.1 LTS x86_64"],
      ["Host", "Makhate G. Makhate, Senior Software Engineer"],
      ["Kernel", "7.0.0-44-generic"],
      ["Uptime", uptime()],
      ["Packages", "dhis2, openmrs, bahmni, fhir, python3 (pyodide)"],
      ["Shell", "bash 5.2.37"],
      ["Resolution", screen.width + "x" + screen.height],
      ["Terminal", "gnome-terminal"],
      ["Theme", THEMES[settings.theme] + (settings.crt ? " + CRT" : "")],
      ["Browser", BROWSER.browser + " on " + BROWSER.os],
      ["CPU", (navigator.hardwareConcurrency || "?") + " cores"],
      ["Memory", navigator.deviceMemory ? "≥ " + navigator.deviceMemory + " GiB" : "enough"],
      ["Location", "Southern Africa"]
    ];
    var right = info.map(function (row) {
      return row[0] ? '<span class="t-orange t-bold">' + row[0] + "</span>: " + esc(row[1]) : row[1];
    });
    right.push("");
    right.push(["red", "green", "yellow", "blue", "magenta", "cyan", "fg"].map(function (c) { return '<span class="swatch sw-' + c + '"></span>'; }).join(""));
    return '<div class="neofetch"><pre class="nf-logo">' + LOGO.map(esc).join("\n") + '</pre><pre class="nf-info">' + right.join("\n") + "</pre></div>";
  }

  /* ---------- man pages ---------- */
  function manMakhate() {
    var b = function (s) { return '<b class="t-bold">' + esc(s) + "</b>"; };
    var u = function (s) { return "<u>" + esc(s) + "</u>"; };
    var date = new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    return '<pre class="man">' + [
      "MAKHATE(1)                   User Commands                  MAKHATE(1)",
      "",
      b("NAME"),
      "       makhate - senior software engineer and technical lead",
      "",
      b("SYNOPSIS"),
      "       " + b("makhate") + " [" + b("--build") + " " + u("digital-health-systems") + "] [" + b("--clean") + " " + u("messy-data") + "]",
      "               [" + b("--lead") + " " + u("team") + "]",
      "",
      b("DESCRIPTION"),
      "       Makhate Makhate is a Senior Software Engineer and technical lead",
      "       based in Southern Africa. He builds digital health systems on",
      "       DHIS2, OpenMRS and Bahmni, and turns messy health data into",
      "       decisions programs can trust.",
      "",
      b("OPTIONS"),
      "       " + b("--dhis2") + ", " + b("--openmrs") + ", " + b("--bahmni"),
      "              The platforms he builds on.",
      "       " + b("--fhir"),
      "              Interoperability between them. See " + cmdLink("fhir GET Patient/123", "fhir(1)") + ".",
      "       " + b("--data"),
      "              Cleaning, modelling and visualisation. See " + cmdLink("python3", "python3(1)") + ".",
      "       " + b("--lead"),
      "              Technical lead for digital health teams.",
      "",
      b("EXIT STATUS"),
      "       Returns 0 when there is coffee. See " + cmdLink("coffee", "coffee(6)") + ".",
      "",
      b("BUGS"),
      "       Obsessed with computers. Builds cool stuff unprompted.",
      "",
      b("SEE ALSO"),
      "       " + cmdLink("contact", "contact(1)") + ", " + cmdLink("github", "github(1)") + ", " + cmdLink("linkedin", "linkedin(1)") + ", " +
        cmdLink("dhis2 analytics --indicator tb-cure-rate", "dhis2(1)") + ", " + cmdLink("hl7 parse", "hl7(1)"),
      "",
      b("AUTHOR"),
      "       Makhate Makhate &lt;" + cmdLink("email", EMAIL) + "&gt;",
      "",
      "kgatman OS 26.04              " + esc(rpad(date, 17)) + "              MAKHATE(1)"
    ].join("\n") + "</pre>";
  }

  /* ---------- apt ---------- */
  function apt(args, root) {
    var sub = args[0], pkgs = args.slice(1).filter(function (a) { return a.charAt(0) !== "-"; });
    if (!sub) return pre("apt 2.9.8 (amd64)\nUsage: apt [options] command\n\nMost used commands:\n  install - install packages\n  update  - update list of available packages");
    if (!root && (sub === "install" || sub === "update" || sub === "remove" || sub === "upgrade")) {
      return '<p class="err">E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)</p>' +
        '<p class="err">E: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?</p>' +
        (sub === "install" ? '<p class="t-dim">hint: ' + cmdLink("sudo apt install " + (pkgs[0] || "resume")) + "</p>" : "");
    }
    var lines = [];
    var go = function (out, done) { printLines(out, lines, 120, done); };
    if (sub === "update") {
      lines = ["Hit:1 https://kgatman.github.io stable InRelease", "Hit:2 https://eregister.github.io/docs stable InRelease",
        "Reading package lists... Done", "Building dependency tree... Done", "All packages are up to date."];
      return { html: "", then: go };
    }
    if (sub === "remove" || sub === "purge") {
      return '<p class="err">E: Removing \'' + esc(pkgs[0] || "") + "' would break kgatman OS. Refusing.</p>";
    }
    if (sub !== "install") return '<p class="err">E: Invalid operation ' + esc(sub) + "</p>";
    if (!pkgs.length) return "<p>0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.</p>";
    var pkg = pkgs[0].toLowerCase();
    var head = ["Reading package lists... Done", "Building dependency tree... Done", "Reading state information... Done"];
    if (pkg === "resume" || pkg === "cv") return aptResume(head);
    if (pkg === "hire-me" || pkg === "hireme") {
      lines = head.concat(["The following NEW packages will be installed:", "  hire-me", "0 upgraded, 1 newly installed, 0 to remove and 0 not upgraded.",
        "Get:1 https://kgatman.github.io stable/main amd64 hire-me all 1.0 [1 kB]", "Unpacking hire-me (1.0) ...", "Setting up hire-me (1.0) ...",
        "Opening your mail client..."]);
      return { html: "", then: function (out, done) {
        go(out, function () {
          if (mailLink) window.location.href = mailLink.href + "?subject=" + encodeURIComponent("Let's build something");
          done();
        });
      } };
    }
    if (pkg === "coffee") return { html: "", then: function (out, done) { printLines(out, head.concat(["coffee is already the newest version (∞)."]), 120, done); } };
    lines = head.concat(["E: Unable to locate package " + pkg]);
    return { html: "", then: function (out, done) {
      printLines(out, lines, 120, function () { out.lastChild.className = "err"; done(); });
    } };
  }

  function progressBar(out, label, ms, done) {
    var p = document.createElement("p");
    out.appendChild(p);
    var startT = Date.now();
    (function step() {
      var f = Math.min(1, (Date.now() - startT) / ms);
      var w = 30, n = Math.round(f * w);
      p.textContent = label + " [" + repeat("#", n) + repeat(".", w - n) + "] " + lpad(Math.round(f * 100), 3) + "%";
      scrollDown();
      if (f < 1) setTimeout(step, 40); else done();
    })();
  }

  function aptResume(head) {
    return { html: "", then: function (out, done) {
      printLines(out, ["[sudo] password for visitor: ********"].concat(head), 140, function () {
        fetch(CV_PATH, { method: "HEAD", cache: "no-store" }).then(function (res) {
          if (!res.ok) throw new Error("missing");
          var size = Number(res.headers.get("content-length")) || 0;
          var kb = size ? Math.max(1, Math.round(size / 1024)) + " kB" : "? kB";
          var ver = new Date().getFullYear() + "." + (new Date().getMonth() + 1);
          printLines(out, ["The following NEW packages will be installed:", "  resume", "0 upgraded, 1 newly installed, 0 to remove and 0 not upgraded.",
            "Need to get " + kb + " of archives.", "Get:1 " + SITE + " stable/main amd64 resume all " + ver + " [" + kb + "]"], 120, function () {
            progressBar(out, "Progress:", 1400, function () {
              printLines(out, ["Unpacking resume (" + ver + ") ...", "Setting up resume (" + ver + ") ..."], 200, function () {
                var a = document.createElement("a");
                a.href = CV_PATH;
                a.download = "Makhate-Makhate-CV.pdf";
                document.body.appendChild(a);
                a.click();
                a.remove();
                out.insertAdjacentHTML("beforeend", '<p>Done. Saved <a href="' + CV_PATH + '" download="Makhate-Makhate-CV.pdf">Makhate-Makhate-CV.pdf</a> to your Downloads.</p>');
                done();
              });
            });
          });
        }).catch(function () {
          out.insertAdjacentHTML("beforeend", '<p class="err">E: Package \'resume\' has no installation candidate</p>' +
            "<p>The maintainer is still packaging it. Meanwhile: " + cmdLink("linkedin") + " or " + cmdLink("contact") + ".</p>");
          done();
        });
      });
    } };
  }

  /* ---------- `last` ---------- */
  function lastCmd() {
    var lines = [];
    tabs.forEach(function (t, i) {
      lines.push(rpad("visitor", 9) + rpad("pts/" + i, 13) + rpad(VISITS[VISITS.length - 1].b, 17) + fmtShort(PAGE_LOADED) + "   still logged in");
    });
    VISITS.slice(0, -1).reverse().forEach(function (v) {
      lines.push(rpad("visitor", 9) + rpad("pts/0", 13) + rpad(v.b, 17) + fmtShort(v.t) + " - gone - no logout");
    });
    lines.push(rpad("reboot", 9) + rpad("system boot", 13) + rpad("7.0.0-44-generic", 17) + fmtShort(PAGE_LOADED) + "   still running");
    lines.push("");
    lines.push("wtmp begins " + fmtLong(VISITS[0].t));
    return pre(lines.join("\n"));
  }

  /* ============================================================
     Python (Pyodide, loaded only when someone types python3)
     ============================================================ */
  var PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v0.29.0/full/";
  var PY = { py: null, loading: null, sink: null, run: null, incomplete: null, version: "" };
  var PY_SETUP = [
    "import ast, sys, traceback, codeop",
    "_ns = {'__name__': '__main__'}",
    "def _incomplete(src):",
    "    try:",
    "        return codeop.compile_command(src, '<stdin>', 'single') is None",
    "    except Exception:",
    "        return False",
    "def _run(src):",
    "    try:",
    "        tree = ast.parse(src, '<stdin>', 'exec')",
    "    except SyntaxError:",
    "        et, ev = sys.exc_info()[:2]",
    "        sys.stderr.write(''.join(traceback.format_exception_only(et, ev)))",
    "        return None",
    "    last = None",
    "    if tree.body and isinstance(tree.body[-1], ast.Expr):",
    "        last = ast.Expression(tree.body.pop().value)",
    "    try:",
    "        exec(compile(tree, '<stdin>', 'exec'), _ns)",
    "        if last is not None:",
    "            r = eval(compile(last, '<stdin>', 'eval'), _ns)",
    "            if r is not None:",
    "                _ns['_'] = r",
    "                print(repr(r))",
    "    except SystemExit:",
    "        return 'exit'",
    "    except BaseException:",
    "        et, ev, tb = sys.exc_info()",
    "        traceback.print_exception(et, ev, tb.tb_next)",
    "    return None",
    "sys.version.split()[0]"
  ].join("\n");

  function pyWrite(text, cls) {
    var sink = PY.sink;
    if (!sink) return;
    cls = cls || "py-out";
    var last = sink.lastElementChild;
    if (!last || last.tagName !== "PRE" || last.className !== cls) {
      last = document.createElement("pre");
      last.className = cls;
      sink.appendChild(last);
    }
    last.textContent += text + "\n";
    scrollDown();
  }

  function loadPython() {
    if (PY.loading) return PY.loading;
    PY.loading = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = PYODIDE_URL + "pyodide.js";
      s.onload = resolve;
      s.onerror = function () { s.remove(); reject(new Error("could not download Pyodide")); };
      document.head.appendChild(s);
    }).then(function () {
      return window.loadPyodide({ indexURL: PYODIDE_URL });
    }).then(function (py) {
      PY.py = py;
      py.setStdout({ batched: function (s) { pyWrite(s); } });
      py.setStderr({ batched: function (s) { pyWrite(s, "py-err"); } });
      py.setStdin({ stdin: function () { return null; } }); // input() gets EOF instead of a browser prompt
      py.FS.writeFile("tb_demo.csv", DEMO.csv());
      PY.version = py.runPython(PY_SETUP);
      PY.run = py.globals.get("_run");
      PY.incomplete = py.globals.get("_incomplete");
      return py;
    });
    PY.loading.catch(function () { PY.loading = null; });
    return PY.loading;
  }

  function pythonCmd() {
    return {
      html: "",
      then: function (out, done) {
        var stop = PY.py ? function () {} : spinner(out, "Downloading CPython compiled to WebAssembly (about 10 MB, first time only)…");
        loadPython().then(function () {
          stop();
          var tries = [
            "import pandas as pd",
            'df = pd.read_csv("tb_demo.csv")',
            'df.groupby("district").cure_rate.mean().round(1).sort_values()',
            "df.describe()"
          ];
          out.insertAdjacentHTML("beforeend",
            "<p>Python " + esc(PY.version) + " (Pyodide 0.29.0) on emscripten, running in your browser via WebAssembly.</p>" +
            '<p class="t-dim">Nothing leaves your machine. tb_demo.csv holds synthetic TB data for fictional districts. Try:</p>' +
            "<p>" + tries.map(function (t) { return "&nbsp;&nbsp;" + cmdLink(t); }).join("<br />") + "</p>" +
            '<p class="t-dim">Type exit() or press Ctrl+D to leave.</p>');
          cur.repl = "python";
          cur.pyBuf = [];
          setPrompt();
          renderTabs();
          done();
        }).catch(function (err) {
          stop();
          out.insertAdjacentHTML("beforeend", '<p class="err">python3: ' + esc(err.message || String(err)) + ". Check your connection and try again.</p>");
          done();
        });
      }
    };
  }

  function leavePython() {
    cur.repl = null;
    cur.pyBuf = [];
    setPrompt();
    renderTabs();
  }

  function pyHandle(raw) {
    var t = cur;
    var entry = printEntry(raw, "", true, '<span class="ps py">' + (t.pyBuf.length ? PY_PS2 : PY_PS) + "</span>");
    var out = entry.querySelector(".out");
    if (!t.pyBuf.length && /^\s*(exit|quit)\s*(\(\s*\))?\s*$/.test(raw)) { out.remove(); leavePython(); scrollDown(); return; }
    if (!t.pyBuf.length && !raw.trim()) { out.remove(); scrollDown(); return; }
    t.pyBuf.push(raw);
    var src = t.pyBuf.join("\n");
    if (raw.trim() && PY.incomplete(src)) { out.remove(); setPrompt(); scrollDown(); return; }
    t.pyBuf = [];
    setPrompt();
    busy = true;
    form.classList.add("busy");
    PY.sink = out;
    var finish = function (result) {
      PY.sink = null;
      if (!out.childNodes.length) out.remove();
      busy = false;
      form.classList.remove("busy");
      if (result === "exit") leavePython();
      scrollDown();
      if (finePointer) input.focus();
    };
    PY.py.loadPackagesFromImports(src, {
      messageCallback: function (m) { if (/^Loading|^Loaded/.test(m)) pyWrite(m, "py-msg"); },
      errorCallback: function (m) { pyWrite(m, "py-err"); }
    }).then(function () {
      // Let the browser paint before running synchronous Python.
      return wait(10);
    }).then(function () {
      var r;
      try { r = PY.run(src); } catch (e) { pyWrite(String(e && e.message || e), "py-err"); }
      finish(r);
    }).catch(function (e) { pyWrite(String(e && e.message || e), "py-err"); finish(); });
  }

  /* ============================================================
     Commands
     ============================================================ */
  var LINKS = {
    github: "https://github.com/kgatman",
    linkedin: "https://www.linkedin.com/in/makhate/",
    medium: "https://medium.com/@makhatemg",
    datascience: "https://kgatman.github.io/datascience/"
  };
  var FILES = { "about.txt": "about", "work.txt": "work", "contact.txt": "contact", "skills.txt": "skills" };

  function openLink(name, url) {
    window.open(url, "_blank", "noopener");
    return '<p>Opening <a href="' + url + '" target="_blank" rel="noopener">' + name + "</a>…</p>";
  }

  var COMMANDS = {
    help: {
      desc: "list available commands",
      run: function () {
        var rows = Object.keys(COMMANDS).filter(function (k) { return !COMMANDS[k].hidden; }).map(function (k) {
          return '<span class="c" data-run="' + esc(COMMANDS[k].example || k) + '">' + k + "</span><span>" + COMMANDS[k].desc + "</span>";
        });
        return '<div class="help">' + rows.join("") + '</div><p class="muted">Tip: Tab completes, ↑/↓ browse history. You can also click a command.</p>' +
          '<p class="muted">psst... a few commands are not on this list.</p>';
      }
    },
    whoami:   { desc: "who am I?", run: function () { return bootOut(0); } },
    about:    { desc: "what I do", run: function () { return bootOut(0) + bootOut(1); } },
    work:     { desc: "what I build", run: function () { return bootOut(2); } },
    skills:   {
      desc: "tools & platforms",
      run: function () {
        return '<div class="help">' +
          "<strong>Health informatics</strong><span>DHIS2 · OpenMRS · Bahmni · FHIR</span>" +
          "<strong>Data science</strong><span>cleaning · modelling · visualisation</span>" +
          "<strong>Leadership</strong><span>tech lead for digital health teams</span>" +
          "</div>";
      }
    },
    contact:  { desc: "email & phone", run: function () { return bootOut(3); } },
    socials:  {
      desc: "where else to find me",
      run: function () {
        return '<div class="help">' + Object.keys(LINKS).map(function (k) {
          return '<span class="orange">' + k + '</span><a href="' + LINKS[k] + '" target="_blank" rel="noopener">' + LINKS[k] + "</a>";
        }).join("") + "</div>";
      }
    },
    email:    {
      desc: "send me an email",
      run: function () {
        if (!mailLink) return "<p>Type " + cmdLink("contact") + " to reach me.</p>";
        window.location.href = mailLink.href;
        return '<p>Opening your mail app… <a href="' + esc(mailLink.href) + '">' + esc(EMAIL) + "</a></p>";
      }
    },
    github:   { desc: "open GitHub", run: function () { return openLink("GitHub", LINKS.github); } },
    linkedin: { desc: "open LinkedIn", run: function () { return openLink("LinkedIn", LINKS.linkedin); } },
    medium:   { desc: "open Medium", run: function () { return openLink("Medium", LINKS.medium); } },
    ls:       { desc: "list files", run: function () { return "<p>" + Object.keys(FILES).join("   ") + "</p>"; } },
    cat:      {
      desc: "read a file, e.g. cat about.txt",
      run: function (args) {
        if (!args[0]) return '<p class="err">usage: cat &lt;file&gt;  (try: ls)</p>';
        var f = FILES[args[0]];
        return f ? COMMANDS[f].run([]) : '<p class="err">cat: ' + esc(args[0]) + ": No such file or directory</p>";
      }
    },

    /* ----- Health informatics ----- */
    fhir: {
      desc: "query a FHIR R4 server, e.g. fhir GET Patient/123",
      example: "fhir GET Patient/123",
      run: function (args) {
        var method = (args[0] || "").toUpperCase(), path = args[1];
        if (!method || !path) {
          return "<p>usage: fhir GET &lt;path&gt;</p><p>" + ["fhir GET Patient/123", "fhir GET Observation?subject=Patient/123", "fhir GET Patient", "fhir GET metadata"]
            .map(function (c) { return "&nbsp;&nbsp;" + cmdLink(c); }).join("<br />") + '</p><p class="t-dim">A pretend HAPI FHIR server with synthetic records.</p>';
        }
        if (method !== "GET") {
          return '<p class="t-dim">' + esc(method) + " " + esc(FHIR_BASE + "/" + path) + '</p><p class="err">HTTP/1.1 405 Method Not Allowed</p><p>This server is read-only. It is a portfolio, after all.</p>';
        }
        var url = FHIR_BASE + "/" + path.replace(/^\/+/, "");
        var res = fhirResponse(path);
        var ms = 60 + Math.floor(Math.random() * 140);
        return {
          html: '<p class="t-dim">→ GET ' + esc(url) + '</p><p class="t-dim">&nbsp;&nbsp;Accept: application/fhir+json</p>',
          then: function (out, done) {
            setTimeout(function () {
              var ok = res.status.charAt(0) === "2";
              out.insertAdjacentHTML("beforeend", '<p class="' + (ok ? "t-green" : "err") + '">← HTTP/1.1 ' + res.status + '</p><p class="t-dim">&nbsp;&nbsp;Content-Type: application/fhir+json · ' + ms + " ms</p>" + hlJSON(res.body) +
                (ok ? '<p class="t-dim">synthetic record, tagged HTEST (test health data)</p>' : ""));
              done();
            }, ms + 250);
          }
        };
      }
    },
    dhis2: {
      desc: "DHIS2 analytics as ASCII charts",
      example: "dhis2 analytics --indicator tb-cure-rate",
      run: function (args) {
        var sub = args[0];
        if (sub === "analytics") return dhis2Analytics(args.slice(1));
        if (sub === "indicators") {
          return '<div class="help">' + Object.keys(INDICATORS).map(function (k) {
            return '<span class="c" data-run="dhis2 analytics --indicator ' + k + '">' + k + "</span><span>" + esc(INDICATORS[k].name) + ' <span class="t-dim">= ' + esc(INDICATORS[k].formula) + "</span></span>";
          }).join("") + "</div>";
        }
        return "<p>usage: dhis2 analytics --indicator &lt;name&gt; [--by quarter|district]</p><p>" + [
          "dhis2 analytics --indicator tb-cure-rate",
          "dhis2 analytics --indicator tb-treatment-success --by district",
          "dhis2 analytics --indicator tb-notifications",
          "dhis2 indicators"
        ].map(function (c) { return "&nbsp;&nbsp;" + cmdLink(c); }).join("<br />") + "</p>";
      }
    },
    hl7: {
      desc: "parse an HL7 v2 message",
      example: "hl7 parse",
      run: function (args, rest) {
        if (args[0] !== "parse") return "<p>usage: hl7 parse [message]</p><p>With no message it parses a sample ADT^A01. " + cmdLink("hl7 parse", "try it") + ".</p>";
        var r = hl7Parse(rest.replace(/^parse\s*/i, ""));
        if (r.error) return '<p class="err">' + esc(r.error) + "</p>";
        var html = '<pre class="hl7raw">' + r.raw.map(function (s) {
          return '<span class="t-yellow">' + esc(s.slice(0, 3)) + "</span>" + esc(s.slice(3)).replace(/\|/g, '<span class="t-dim">|</span>').replace(/\^/g, '<span class="t-magenta">^</span>');
        }).join("\n") + "</pre>";
        var blocks = r.blocks.map(function (b) {
          var nameW = 26;
          return '<p><span class="t-yellow t-bold">' + esc(b.id) + "</span>  " + esc(b.title) + "</p><pre>" + b.rows.map(function (row) {
            return "  " + '<span class="t-cyan">' + esc(rpad(row.ref, 7)) + "</span> " + esc(rpad(row.name, nameW)) + " " + esc(row.val) +
              (row.note ? '  <span class="t-dim">→ ' + esc(row.note) + "</span>" : "");
          }).join("\n") + "</pre>";
        });
        return {
          html: html,
          then: function (out, done) {
            var k = 0;
            (function next() {
              if (k >= blocks.length) {
                out.insertAdjacentHTML("beforeend", '<p class="t-dim">' + r.blocks.length + " segments · HL7 v2.5 · sample data is synthetic</p>");
                scrollDown(); done(); return;
              }
              out.insertAdjacentHTML("beforeend", blocks[k++]);
              scrollDown();
              setTimeout(next, 160);
            })();
          }
        };
      }
    },
    python3: { desc: "real Python in your browser (WebAssembly)", run: function () { return pythonCmd(); } },

    /* ----- System ----- */
    neofetch: { desc: "system info", run: function () { return neofetch(); } },
    htop:     { desc: "process viewer (q to quit)", run: function () { return { html: "", then: function (out, done) { startHtop(done); } }; } },
    git: {
      desc: "git log of this very site (live)",
      example: "git log",
      run: function (args) {
        var sub = args[0];
        if (sub === "log") {
          return { html: "", then: function (out, done) {
            var stop = spinner(out, "fetching commits from github.com/kgatman/kgatman.github.io…");
            ghFetch("https://api.github.com/repos/kgatman/kgatman.github.io/commits?per_page=10").then(function (list) {
              stop();
              out.insertAdjacentHTML("beforeend", '<pre class="gitlog">' + list.map(function (c, i) {
                var msg = (c.commit.message || "").split("\n")[0];
                return '<span class="t-red">*</span> <a class="t-yellow" href="' + esc(c.html_url) + '" target="_blank" rel="noopener">' + esc(c.sha.slice(0, 7)) + "</a>" +
                  (i === 0 ? ' <span class="t-yellow">(</span><span class="t-cyan t-bold">HEAD -&gt; main</span><span class="t-yellow">, </span><span class="t-red t-bold">origin/main</span><span class="t-yellow">)</span>' : "") +
                  " " + esc(msg) + ' <span class="t-green">(' + esc(ago(c.commit.author.date)) + ')</span> <span class="t-blue t-bold">&lt;' + esc(c.author ? c.author.login : "kgatman") + "&gt;</span>";
              }).join("\n") + "</pre>");
              done();
            }).catch(function (e) { stop(); out.insertAdjacentHTML("beforeend", '<p class="err">fatal: ' + esc(e.message) + "</p>"); done(); });
          } };
        }
        if (sub === "status") return pre("On branch main\nYour branch is up to date with 'origin/main'.\n\nnothing to commit, working tree clean");
        if (sub === "blame") return "<p>It was me. It's always me.</p>";
        if (sub === "push") return args.indexOf("--force") !== -1 || args.indexOf("-f") !== -1
          ? '<p class="err">remote: rejected. Force-pushing to main? Not on my watch.</p>'
          : "<p>Everything up-to-date</p>";
        if (sub === "commit") return "<p>[main " + Math.random().toString(16).slice(2, 9) + '] wip</p><p class="t-dim"> 1 file changed, 1 insertion(+), 1 deletion(-)</p>';
        if (!sub) return "<p>usage: git &lt;command&gt;</p><p>&nbsp;&nbsp;" + cmdLink("git log") + "<br />&nbsp;&nbsp;" + cmdLink("git status") + "</p>";
        return "<p>git: '" + esc(sub) + "' is not a git command. See 'git --help'.</p>";
      }
    },
    gh: {
      desc: "my GitHub repos (live)",
      example: "gh repo list",
      run: function (args) {
        var sub = args.join(" ");
        if (sub !== "repo list" && sub !== "repos" && sub !== "repo ls") {
          return "<p>usage: gh repo list</p><p>&nbsp;&nbsp;" + cmdLink("gh repo list") + "</p>";
        }
        return { html: "", then: function (out, done) {
          var stop = spinner(out, "fetching repositories for kgatman…");
          ghFetch("https://api.github.com/users/kgatman/repos?sort=updated&per_page=12").then(function (list) {
            stop();
            var rows = list.map(function (r) {
              return '<a href="' + esc(r.html_url) + '" target="_blank" rel="noopener">' + esc(r.full_name) + "</a>" +
                '<span class="t-dim">' + esc(r.description || "") + "</span>" +
                '<span class="t-cyan">' + esc(r.language || "") + "</span>" +
                '<span class="t-yellow">★ ' + r.stargazers_count + "</span>" +
                '<span class="t-dim">' + esc(ago(r.pushed_at || r.updated_at)) + "</span>";
            });
            out.insertAdjacentHTML("beforeend", "<p>Showing " + list.length + " of kgatman's public repositories, most recently updated first</p>" +
              '<div class="ghgrid">' + rows.join("") + "</div>");
            done();
          }).catch(function (e) { stop(); out.insertAdjacentHTML("beforeend", '<p class="err">gh: ' + esc(e.message) + "</p>"); done(); });
        } };
      }
    },
    man: {
      desc: "manual pages, e.g. man makhate",
      example: "man makhate",
      run: function (args) {
        var page = (args[0] || "").toLowerCase();
        if (!page) return "<p>What manual page do you want?<br />For example, try '" + cmdLink("man makhate") + "'.</p>";
        if (page === "makhate" || page === "kgatman") return manMakhate();
        if (Object.prototype.hasOwnProperty.call(COMMANDS, page) && COMMANDS[page].desc) {
          return '<pre class="man"><b class="t-bold">NAME</b>\n       ' + esc(page) + " - " + esc(COMMANDS[page].desc) + "</pre>";
        }
        return "<p>No manual entry for " + esc(page) + "</p>";
      }
    },
    theme: {
      desc: "change colours, e.g. theme dracula",
      run: function (args) {
        var t = (args[0] || "").toLowerCase();
        if (t === "crt") { applyCrt(!settings.crt); return "<p>CRT effect " + (settings.crt ? "on" : "off") + ".</p>"; }
        if (!t) {
          return "<p>" + Object.keys(THEMES).map(function (k) {
            return (k === settings.theme ? "* " : "&nbsp;&nbsp;") + cmdLink("theme " + k, k) + ' <span class="t-dim">' + THEMES[k] + "</span>";
          }).join("<br />") + "<br />&nbsp;&nbsp;" + cmdLink("theme crt", "crt") + ' <span class="t-dim">toggle the CRT effect</span></p>';
        }
        if (!Object.prototype.hasOwnProperty.call(THEMES, t)) return '<p class="err">theme: unknown theme \'' + esc(t) + "'. Type " + cmdLink("theme") + " to list them.</p>";
        applyTheme(t);
        return "<p>Theme set to " + THEMES[t] + ".</p>";
      }
    },
    history:  { desc: "commands you've run", run: function () { return "<p>" + past.map(function (c, i) { return (i + 1) + "  " + esc(c); }).join("<br />") + "</p>"; } },
    clear:    { desc: "clear the screen", run: function () { clearScreen(); return null; } },
    date:     { hidden: true, run: function () { return "<p>" + new Date().toString() + "</p>"; } },
    pwd:      { hidden: true, run: function () { return "<p>/home/visitor</p>"; } },
    echo:     { hidden: true, run: function (args) { return "<p>" + esc(args.join(" ")) + "</p>"; } },
    last:     { hidden: true, run: function () { return lastCmd(); } },
    share:    {
      hidden: true,
      run: function (args, rest) {
        var url = SITE + (rest ? "?run=" + encodeURIComponent(rest) : "");
        if (navigator.clipboard) navigator.clipboard.writeText(url).catch(function () {});
        return '<p>Copied: <a href="' + esc(url) + '">' + esc(url) + "</a></p>" + (rest ? '<p class="t-dim">Opening that link runs `' + esc(rest) + "` straight away.</p>" : "");
      }
    },
    apt:      { hidden: true, run: function (args) { return apt(args, false); } },
    sudo:     {
      hidden: true,
      run: function (args) {
        var rest = args.join(" ");
        if (/^rm\s+-(rf|fr)\s+\/\*?$/.test(rest)) return EGGS.rmrf();
        if (rest === "make me a sandwich") return "<p>Okay.</p>";
        if (args[0] === "apt" || args[0] === "apt-get") return apt(args.slice(1), true);
        return '<p class="err">visitor is not in the sudoers file. This incident will be reported.</p>';
      }
    },
    exit:     { hidden: true, run: function () { return "<p>There's no escape. Type <span class=\"orange\">contact</span> to reach me instead.</p>"; } },

    /* ----- System info (hidden from help) ----- */
    uname: {
      hidden: true,
      run: function (args) {
        // Kernel build date is "now", in uname's format: "Fri Nov  6 02:38:04 UTC 2026"
        var d = new Date();
        var date = DAYS[d.getUTCDay()] + " " + MONTHS[d.getUTCMonth()] + " " +
          (d.getUTCDate() < 10 ? " " : "") + d.getUTCDate() + " " +
          pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + ":" + pad(d.getUTCSeconds()) +
          " UTC " + d.getUTCFullYear();
        var F = {
          s: "Linux",
          n: "kgatman-universe",
          r: "7.0.0-44-generic",
          v: "#44-Ubuntu SMP PREEMPT_DYNAMIC " + date,
          m: "x86_64",
          o: "GNU/Linux"
        };
        var flags = args.join("").replace(/-/g, "");
        if (!flags) return pre(F.s);
        if (flags.indexOf("a") !== -1) return pre([F.s, F.n, F.r, F.v, F.m, F.o].join(" "));
        var out = [];
        for (var i = 0; i < flags.length; i++) {
          if (!F[flags[i]]) return '<p class="err">uname: invalid option -- \'' + esc(flags[i]) + "'</p>";
          out.push(F[flags[i]]);
        }
        return pre(out.join(" "));
      }
    },
    lsb_release: {
      hidden: true,
      run: function (args) {
        var F = {
          i: "Distributor ID:\tkgatman",
          d: "Description:\tUbuntu 26.04.1 LTS",
          r: "Release:\t26.04",
          c: "Codename:\tkgatman"
        };
        var lines = ["No LSB modules are available."];
        var flags = args.join("").replace(/-/g, "");
        if (flags.indexOf("a") !== -1) flags = "idrc";
        for (var i = 0; i < flags.length; i++) {
          if (F[flags[i]]) lines.push(F[flags[i]]);
        }
        return pre(lines.join("\n"));
      }
    },

    /* ----- Easter eggs (hidden from help) ----- */
    make:     { hidden: true, run: function (args) { return args.join(" ") === "me a sandwich" ? "<p>What? Make it yourself.</p>" : "<p>make: *** No targets specified and no makefile found.  Stop.</p>"; } },
    ping:     { hidden: true, run: function () { return "<p>pong</p>"; } },
    tea:      { hidden: true, run: function () { return "<p>418 I'm a teapot.</p>"; } },
    coffee:   { hidden: true, run: function () { return EGGS.coffee(); } },
    fortune:  { hidden: true, run: function () { return "<p>" + esc(FORTUNES[Math.floor(Math.random() * FORTUNES.length)]) + "</p>"; } },
    cowsay:   { hidden: true, run: function (args) { return EGGS.cowsay(args.join(" ") || "Moo. Hire Makhate."); } },
    hack:     { hidden: true, run: function () { return EGGS.hack(); } },
    matrix:   { hidden: true, run: function () { return EGGS.matrix(); } },
    vim:      { hidden: true, run: function () { return EGGS.vim(); } },
    vi:       { hidden: true, run: function () { return EGGS.vim(); } },
    nano:     { hidden: true, run: function () { return "<p>nano? Real programmers use <span class=\"c-inline\" data-run=\"vim\">vim</span>.</p>"; } },
    scare: {
      hidden: true,
      run: function (args) {
        var a = args[0] || "";
        if (a === "off") { store.set("scare", false); return "<p>Fine. It will stay in the dark. For now.</p>"; }
        if (a === "on") { store.set("scare", true); return "<p>Armed. Minimise the window if you dare.</p>"; }
        if (a === "now") {
          setTimeout(function () { winApi.minimise(); Scare.fire(); }, 400);
          return "<p class=\"err\">Don't say I didn't warn you.</p>";
        }
        return "<p>usage: scare on | off | now  (currently " + (Scare.enabled() ? "on" : "off") + ")</p>";
      }
    },
    rm:       { hidden: true, run: function () { return '<p class="err">rm: permission denied. Maybe try sudo? (Please don\'t.)</p>'; } }
  };

  /* ---------- Easter egg implementations ---------- */
  var FORTUNES = [
    "It works on my machine.",
    "There are two hard things in computer science: cache invalidation, naming things, and off-by-one errors.",
    "Weeks of coding can save you hours of planning.",
    "99 little bugs in the code. Take one down, patch it around. 127 little bugs in the code.",
    "A good programmer looks both ways before crossing a one-way street.",
    "Have you tried turning it off and on again?",
    "The best code is the code you never had to write.",
    "Commit early, commit often, and write a better message than 'fix'.",
    "Debugging: being the detective in a crime movie where you are also the murderer.",
    "It's not a bug, it's an undocumented feature."
  ];

  var EGGS = {
    coffee: function () {
      return pre([
        "      ( (",
        "       ) )",
        "    ........",
        "    |      |]",
        "    \\      /",
        "     `----'"
      ].join("\n")) + "<p>Brewing... done. Here's your coffee. Now let's build something.</p>";
    },

    cowsay: function (msg) {
      msg = msg.slice(0, 60);
      var line = new Array(msg.length + 3).join("-");
      var top = new Array(msg.length + 3).join("_");
      return pre([
        " " + top,
        "< " + msg + " >",
        " " + line,
        "        \\   ^__^",
        "         \\  (oo)\\_______",
        "            (__)\\       )\\/\\",
        "                ||----w |",
        "                ||     ||"
      ].join("\n"));
    },

    // Prints lines one by one; returns {html, then} so run() can animate it.
    hack: function () {
      var steps = [
        "Connecting to mainframe...",
        "Bypassing firewall [##########] 100%",
        "Decrypting passwords [##########] 100%",
        "Downloading the internet [###.......] 31%",
        "Downloading the internet [##########] 100%",
        "ACCESS GRANTED.",
        "...just kidding. If you need something built (legally), type contact."
      ];
      return { html: "", then: function (out, done) { printLines(out, steps, 450, done); } };
    },

    rmrf: function () {
      var paths = ["/bin", "/boot", "/dev", "/etc", "/home/visitor", "/lib", "/opt", "/usr", "/var", "/home/makhate/projects", "/home/makhate/coffee"];
      var lines = paths.map(function (p) { return "removed '" + p + "'"; });
      return {
        html: "",
        then: function (out, done) {
          printLines(out, lines, 110, function () {
            body.classList.add("blackout");
            setTimeout(function () {
              body.classList.remove("blackout");
              out.insertAdjacentHTML("beforeend", "<p>...just kidding. Everything is fine. Please don't do that on a real machine.</p>");
              scrollDown(); done();
            }, 1600);
          });
        }
      };
    },

    vim: function () {
      vimMode = true;
      var tildes = new Array(8).join("~\n");
      return pre(tildes) + "<p>You are now stuck in vim. Good luck. (Hint: :q)</p>";
    },

    matrix: function () {
      return { html: "<p>Wake up, visitor... (press any key to exit)</p>", then: function (out, done) { startMatrix(done); } };
    }
  };

  function printLines(out, lines, delay, done) {
    var k = 0;
    (function next() {
      if (k >= lines.length) { done(); return; }
      var p = document.createElement("p");
      p.textContent = lines[k++];
      out.appendChild(p);
      scrollDown();
      setTimeout(next, delay);
    })();
  }

  function startMatrix(done) {
    var canvas = document.createElement("canvas");
    canvas.className = "matrix";
    term.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var w = canvas.width = term.clientWidth;
    var h = canvas.height = term.clientHeight;
    var size = 16;
    var cols = Math.floor(w / size);
    var drops = [];
    for (var c = 0; c < cols; c++) drops[c] = Math.random() * -50;
    var glyphs = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789MAKHATE";
    var timer = setInterval(function () {
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#00ff18";
      ctx.font = size + "px monospace";
      for (var i = 0; i < cols; i++) {
        ctx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], i * size, drops[i] * size);
        if (drops[i] * size > h && Math.random() > 0.975) drops[i] = 0;
        drops[i]++;
      }
    }, 45);
    function stop() {
      clearInterval(timer);
      canvas.remove();
      document.removeEventListener("keydown", stop, true);
      document.removeEventListener("click", stop, true);
      done();
    }
    // Let the Enter that launched it finish before listening.
    setTimeout(function () {
      document.addEventListener("keydown", stop, true);
      document.addEventListener("click", stop, true);
    }, 300);
    setTimeout(function () { if (canvas.isConnected) stop(); }, 15000);
  }

  /* ---------- htop ---------- */
  function startHtop(done) {
    var el = document.createElement("div");
    el.className = "htop";
    el.style.top = body.offsetTop + "px";
    term.appendChild(el);
    var ncpu = Math.min(Math.max(navigator.hardwareConcurrency || 4, 2), 8);
    var procs = [
      ["makhate", "dhis2-analytics --indicator tb-cure-rate", 18, 6.1],
      ["tomcat", "java -Xmx4g -jar openmrs-core.war", 12, 14.2],
      ["bahmni", "bahmni-emr --hospital riverside", 9, 8.4],
      ["hapi", "hapi-fhir-jpaserver --fhir-version R4", 7, 9.8],
      ["makhate", "python3 clean_health_data.py --strict", 15, 3.2],
      ["postgres", "postgres: dhis2 analytics_table_2026", 6, 5.6],
      ["makhate", "mentor --team digital-health", 4, 1.1],
      ["makhate", "coffee --refill --strength=strong", 3, 0.4],
      ["www-data", "nginx: worker process", 1, 0.3],
      ["makhate", "code-review --kind --thorough", 5, 0.9],
      ["root", "systemd --user", 0.3, 0.2],
      ["visitor", "gnome-terminal-server", 1.5, 0.7]
    ].map(function (p, i) {
      return { pid: 1200 + i * 37 + Math.floor(Math.random() * 30), user: p[0], cmd: p[1], base: p[2], mem: p[3], cpu: 0, time: Math.random() * 600 };
    });

    function bar(label, pct, width, extra) {
      var n = Math.min(width, Math.round(pct / 100 * width)), g = Math.round(n * 0.7);
      return '<span class="h-cyan">' + label + '</span><span class="h-bold">[</span><span class="h-green">' + repeat("|", g) + '</span><span class="h-red">' + repeat("|", n - g) +
        "</span>" + repeat(" ", width - n) + '<span class="h-dim">' + lpad(extra || pct.toFixed(1) + "%", 9) + '</span><span class="h-bold">]</span>';
    }
    function fmtTime(s) { var m = Math.floor(s / 60); return m + ":" + pad(Math.floor(s % 60)) + "." + pad(Math.floor(s * 100 % 100)); }

    function render() {
      procs.forEach(function (p) {
        p.cpu = Math.max(0, p.base + (Math.random() - 0.5) * p.base * 0.9);
        p.time += p.cpu / 100;
      });
      var cpus = [];
      for (var i = 0; i < ncpu; i++) cpus.push(bar(lpad(i + 1, 3), 8 + Math.random() * 70, 22));
      var memUsed = 5.2 + Math.random() * 0.4;
      var right = [
        bar("Mem", memUsed / 16 * 100, 22, memUsed.toFixed(2) + "G/16G"),
        bar("Swp", 1.5, 22, "0K/2.00G"),
        '<span class="h-cyan">Tasks: </span><span class="h-bold">' + (100 + procs.length) + '</span>, 412 thr; <span class="h-green">' + (2 + Math.floor(Math.random() * 3)) + "</span> running",
        '<span class="h-cyan">Load average: </span><span class="h-bold">' + (0.8 + Math.random()).toFixed(2) + "</span> " + (0.9 + Math.random() * 0.5).toFixed(2) + " " + (1 + Math.random() * 0.3).toFixed(2),
        '<span class="h-cyan">Uptime: </span><span class="h-bold">' + esc(uptime()) + "</span>"
      ].join("\n");
      var sorted = procs.slice().sort(function (a, b) { return b.cpu - a.cpu; });
      var rows = sorted.map(function (p, i) {
        var line = lpad(p.pid, 6) + " " + rpad(p.user, 9) + "  20   0 " + lpad((p.mem * 160).toFixed(0) + "M", 6) + " " + lpad((p.mem * 120).toFixed(0) + "M", 6) +
          " " + (p.cpu > 2 ? "R" : "S") + " " + lpad(p.cpu.toFixed(1), 5) + " " + lpad(p.mem.toFixed(1), 4) + " " + lpad(fmtTime(p.time), 9) + "  " + p.cmd;
        return '<div class="h-row' + (i === 0 ? " h-sel" : "") + '">' + esc(line) + "</div>";
      }).join("");
      var keys = [["F1", "Help"], ["F2", "Setup"], ["F3", "Search"], ["F4", "Filter"], ["F5", "Tree"], ["F6", "SortBy"], ["F9", "Kill"], ["F10", "Quit"]];
      el.innerHTML = '<div class="h-meters"><pre>' + cpus.join("\n") + "</pre><pre>" + right + "</pre></div>" +
        '<div class="h-head">' + esc("   PID USER      PRI  NI   VIRT    RES S  CPU% MEM%     TIME+  Command") + "</div>" +
        '<div class="h-procs">' + rows + "</div>" +
        '<div class="h-keys">' + keys.map(function (k) { return '<span class="h-k">' + k[0] + '</span><span class="h-kl">' + k[1] + "</span>"; }).join("") +
        '<span class="h-hint">q to quit</span></div>';
    }
    render();
    var timer = setInterval(render, 1100);

    function stop() {
      clearInterval(timer);
      el.remove();
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("click", stop, true);
      done();
    }
    function onKey(e) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "q" || e.key === "Q" || e.key === "Escape" || e.key === "F10" || (e.key === "c" && e.ctrlKey)) stop();
    }
    setTimeout(function () {
      document.addEventListener("keydown", onKey, true);
      document.addEventListener("click", stop, true);
    }, 300);
  }

  COMMANDS.projects = { hidden: true, run: COMMANDS.work.run };
  COMMANDS.links = { hidden: true, run: COMMANDS.socials.run };
  COMMANDS.python = { hidden: true, run: COMMANDS.python3.run };
  COMMANDS.py = { hidden: true, run: COMMANDS.python3.run };
  COMMANDS.top = { hidden: true, run: COMMANDS.htop.run };
  COMMANDS["apt-get"] = COMMANDS.apt;

  /* ---------- Running commands ---------- */
  function clearScreen() {
    // Copy the list first: removing from a live collection skips elements.
    Array.prototype.slice.call(cur.pane.children).forEach(function (el) {
      if (el !== cur.hist) el.remove();
    });
    historyEl.innerHTML = "";
    if (findOpen) runFind();
  }

  function printEntry(raw, html, forceOut, ps) {
    var entry = document.createElement("div");
    entry.className = "entry";
    entry.innerHTML = '<div class="cmd">' + (ps || PS1) + ' <span class="typed">' + esc(raw) + "</span></div>" +
      (html || forceOut ? '<div class="out">' + (html || "") + "</div>" : "");
    historyEl.appendChild(entry);
    return entry;
  }

  var vimMode = false;
  var busy = false;   // true while an animated command is running

  function run(raw) {
    if (busy) return;
    var line = raw.trim();
    if (line) { past.push(cur.repl ? raw : line); }
    pastIdx = past.length;

    if (cur.repl) { pyHandle(raw); return; }
    if (!line) { printEntry("", ""); scrollDown(); return; }

    // Stuck in vim: only the quit commands work.
    if (vimMode) {
      if (/^:(q!?|wq!?|x)$/.test(line)) {
        vimMode = false;
        printEntry(raw, "<p>Phew. You escaped vim. Most people never do.</p>");
      } else {
        printEntry(raw, '<p class="err">E492: Not an editor command: ' + esc(line) + "  (try :q)</p>");
      }
      scrollDown();
      return;
    }
    if (/^:(q!?|wq!?|x)$/.test(line)) {
      printEntry(raw, "<p>You're not in vim, but I respect the reflex.</p>");
      scrollDown();
      return;
    }

    var parts = line.split(/\s+/);
    var name = parts[0].toLowerCase();
    var cmd = Object.prototype.hasOwnProperty.call(COMMANDS, name) ? COMMANDS[name] : null;
    var out;
    if (cmd) {
      out = cmd.run(parts.slice(1), line.slice(parts[0].length).trim());
      if (out === null) { scrollDown(); return; } // clear
    } else {
      out = '<p class="err">' + esc(parts[0]) + ': command not found</p><p class="muted">Type <span class="c-inline" data-run="help">help</span> to see what you can do.</p>';
    }

    // Animated output: {html, then(outEl, done)}
    if (out && typeof out === "object") {
      busy = true;
      form.classList.add("busy");
      var entry = printEntry(raw, out.html, true);
      scrollDown();
      out.then(entry.querySelector(".out"), function () {
        busy = false;
        form.classList.remove("busy");
        scrollDown();
        if (finePointer) input.focus();
      });
      return;
    }

    printEntry(raw, out);
    scrollDown();
  }

  /* ---------- Keyboard sounds (follow the volume slider) ---------- */
  var vol = document.getElementById("vol-slider");
  var Sound = (function () {
    var ctx = null, noise = null;
    function init() {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      var len = Math.floor(ctx.sampleRate * 0.035);
      noise = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noise.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
      return true;
    }
    function click(kind) {
      if (!settings.sound) return;
      var v = vol ? Number(vol.value) / 100 : 0.65;
      if (!v) return;
      if (!ctx && !init()) return;
      if (ctx.state === "suspended") ctx.resume();
      var src = ctx.createBufferSource();
      src.buffer = noise;
      src.playbackRate.value = kind === "enter" ? 0.55 : 0.85 + Math.random() * 0.35;
      var f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = kind === "enter" ? 1100 : 2400 + Math.random() * 1400;
      f.Q.value = 0.9;
      var g = ctx.createGain();
      g.gain.value = v * v * 0.6;
      src.connect(f);
      f.connect(g);
      g.connect(ctx.destination);
      src.start();
    }
    function audio() {
      if (!ctx && !init()) return null;
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    return { click: click, audio: audio };
  })();

  /* ---------- Jump scare: minimise the window and something comes out of the dark ----------
     First minimise of a session always fires; after that it's a 1-in-3 surprise.
     `scare off` turns it off, `scare now` fires it on demand. Reduced-motion users
     get the face without the shake, lunge or flash. */
  var Scare = (function () {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    var el = null, timers = [], nodes = [], running = false, phase = "";

    var FACE =
      '<svg viewBox="0 0 400 500" class="scare-face" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="sk" cx="50%" cy="42%" r="60%">' +
          '<stop offset="0" stop-color="#e9e2d0"/><stop offset=".45" stop-color="#a59c86"/>' +
          '<stop offset=".8" stop-color="#3b352b"/><stop offset="1" stop-color="#000"/></radialGradient>' +
        '<radialGradient id="ey" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0" stop-color="#ff2a1a"/><stop offset=".35" stop-color="#8a0000"/>' +
          '<stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
        '<filter id="warp"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="3" seed="7"/>' +
          '<feDisplacementMap in="SourceGraphic" scale="18"/></filter>' +
        '<filter id="soft"><feGaussianBlur stdDeviation="6"/></filter>' +
        '<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2"/>' +
          '<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0"/>' +
          '<feComposite in2="SourceGraphic" operator="in"/></filter>' +
      '</defs>' +
      '<g filter="url(#warp)">' +
        // hair
        '<path d="M60 210 C40 80 130 10 200 14 C280 10 370 80 340 220 C330 140 300 90 270 80 C290 130 280 170 250 120 ' +
          'C240 160 210 140 200 100 C185 150 160 150 150 120 C130 170 110 140 120 90 C90 120 70 160 60 210Z" fill="#050505"/>' +
        // skull
        '<path d="M92 170 C92 70 308 70 308 170 C316 260 300 330 270 400 C250 450 225 488 200 490 ' +
          'C175 488 150 450 130 400 C100 330 84 260 92 170Z" fill="url(#sk)"/>' +
        '<path d="M92 170 C92 70 308 70 308 170 C316 260 300 330 270 400 C250 450 225 488 200 490 ' +
          'C175 488 150 450 130 400 C100 330 84 260 92 170Z" fill="#fff" filter="url(#grain)" opacity=".5"/>' +
        // hollow cheeks
        '<ellipse cx="128" cy="318" rx="30" ry="60" fill="#1a1611" opacity=".7" filter="url(#soft)"/>' +
        '<ellipse cx="272" cy="318" rx="30" ry="60" fill="#1a1611" opacity=".7" filter="url(#soft)"/>' +
        // eye sockets
        '<ellipse cx="150" cy="208" rx="44" ry="36" fill="#000" filter="url(#soft)"/>' +
        '<ellipse cx="250" cy="208" rx="44" ry="36" fill="#000" filter="url(#soft)"/>' +
        '<ellipse cx="150" cy="210" rx="34" ry="28" fill="#000"/>' +
        '<ellipse cx="250" cy="210" rx="34" ry="28" fill="#000"/>' +
        // black tears
        '<path d="M138 232 C134 270 142 300 132 350 C146 300 152 270 152 234Z" fill="#000"/>' +
        '<path d="M262 232 C266 280 256 310 270 372 C252 310 248 270 248 234Z" fill="#000"/>' +
        // mouth: stretched far too wide
        '<path d="M120 352 C150 330 250 330 280 352 C292 420 250 478 200 480 C150 478 108 420 120 352Z" fill="#000"/>' +
        '<path d="M130 352 C160 340 240 340 270 352 L262 360 256 384 248 361 240 392 230 362 220 396 210 362 ' +
          '200 400 190 362 180 396 170 362 160 390 152 361 144 382 138 360Z" fill="#d9d2bd"/>' +
        '<path d="M150 462 L156 438 164 460 172 430 182 464 192 426 200 466 208 426 218 464 228 430 236 460 ' +
          '244 438 250 462 C230 474 170 474 150 462Z" fill="#c9c0a6"/>' +
        '<path d="M170 410 C190 420 212 420 232 410 C220 440 182 440 170 410Z" fill="#3a0000" opacity=".9"/>' +
        // cracks
        '<path d="M200 96 L192 130 206 150 196 178 M300 150 L282 168 290 190 M104 268 L120 280 112 300" ' +
          'stroke="#1a1611" stroke-width="2.5" fill="none"/>' +
      '</g>' +
      // eyes stay sharp, outside the warp
      '<circle class="scare-pupil" cx="150" cy="212" r="22" fill="url(#ey)"/>' +
      '<circle class="scare-pupil" cx="250" cy="212" r="22" fill="url(#ey)"/>' +
      '<circle cx="150" cy="212" r="3.5" fill="#fff4d0"/><circle cx="250" cy="212" r="3.5" fill="#fff4d0"/>' +
      '</svg>';

    var LINES = [
      "kernel: process 666 (it) escaped from /dev/null",
      "you minimised the terminal. you did not minimise me.",
      "segmentation fault (soul dumped)",
      "sudo: you are not in the sudoers file. this incident will be reported. to me."
    ];

    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

    /* ---- Audio, built on the fly so nothing has to load ---- */
    function out(ctx) {
      var v = vol ? Number(vol.value) / 100 : 0.65;
      if (!v) return null;
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10; comp.ratio.value = 8;
      var g = ctx.createGain();
      g.gain.value = Math.min(1, v * 1.2);
      comp.connect(g); g.connect(ctx.destination);
      nodes.push(g);
      return comp;
    }
    function drone(ctx, dest, secs) {
      var t = ctx.currentTime;
      [41, 43.5, 82.3].forEach(function (f) {
        var o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = "sawtooth"; o.frequency.value = f;
        lp.type = "lowpass"; lp.frequency.setValueAtTime(90, t); lp.frequency.linearRampToValueAtTime(380, t + secs);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + secs);
        g.gain.linearRampToValueAtTime(0, t + secs + 0.05);
        o.connect(lp); lp.connect(g); g.connect(dest);
        o.start(t); o.stop(t + secs + 0.1); nodes.push(o);
      });
      // heartbeat that speeds up
      var beat = 0, gap = 0.95;
      while (beat < secs - 0.3) {
        thump(ctx, dest, t + beat, 0.9); thump(ctx, dest, t + beat + 0.22, 0.6);
        beat += gap; gap = Math.max(0.42, gap * 0.82);
      }
    }
    function thump(ctx, dest, at, amp) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(70, at); o.frequency.exponentialRampToValueAtTime(30, at + 0.18);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(amp, at + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
      o.connect(g); g.connect(dest); o.start(at); o.stop(at + 0.3); nodes.push(o);
    }
    function scream(ctx, dest) {
      var t = ctx.currentTime, len = 1.7;
      var shaper = ctx.createWaveShaper(), curve = new Float32Array(1024);
      for (var i = 0; i < 1024; i++) { var x = i / 512 - 1; curve[i] = Math.tanh(x * 6); }
      shaper.curve = curve;
      var env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.9, t + 0.02);
      env.gain.setValueAtTime(0.9, t + len - 0.6);
      env.gain.exponentialRampToValueAtTime(0.0001, t + len);
      shaper.connect(env);
      [[1, 0], [1.5, 7], [2.02, -9], [0.5, 3]].forEach(function (p) {
        var o = ctx.createOscillator(), lfo = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(380 * p[0], t);
        o.frequency.exponentialRampToValueAtTime(1150 * p[0], t + 0.12);
        o.frequency.exponentialRampToValueAtTime(820 * p[0], t + len);
        o.detune.value = p[1];
        lfo.frequency.value = 22 + Math.random() * 10; depth.gain.value = 55 * p[0];
        lfo.connect(depth); depth.connect(o.frequency);
        g.gain.value = p[0] === 0.5 ? 0.35 : 0.22;
        o.connect(g); g.connect(shaper);
        o.start(t); lfo.start(t); o.stop(t + len); lfo.stop(t + len); nodes.push(o, lfo);
      });
      // noise rasp through two vocal-ish formants
      var n = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = n.getChannelData(0);
      for (var j = 0; j < d.length; j++) d[j] = Math.random() * 2 - 1;
      var src = ctx.createBufferSource(); src.buffer = n;
      [1300, 2700].forEach(function (f) {
        var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = 3;
        var g = ctx.createGain(); g.gain.value = 0.8;
        src.connect(bp); bp.connect(g); g.connect(env);
      });
      src.start(t); nodes.push(src);
      env.connect(dest);
      // the hit underneath
      var o = ctx.createOscillator(), g2 = ctx.createGain();
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.6);
      g2.gain.setValueAtTime(1, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g2); g2.connect(dest); o.start(t); o.stop(t + 1); nodes.push(o);
    }

    /* ---- Choreography ---- */
    function lure() {
      if (!winApi.hidden()) return stop();
      phase = "lure";
      el = document.createElement("div");
      el.className = "scare" + (reduced.matches ? " calm" : "");
      el.innerHTML = '<div class="scare-bait"><p class="sb-head">\u2605 achievement unlocked: <b>you found the hidden desktop</b></p>' +
        '<p class="sb-line">decrypting a secret message from Makhate\u2026</p><pre class="sb-bar"></pre><p class="sb-hint"></p></div>' +
        '<div class="scare-eyes"><i></i><i></i></div>' +
        '<div class="scare-stage">' + FACE + '</div><div class="scare-flash"></div><pre class="scare-log"></pre>';
      document.body.appendChild(el);
      // Trying to escape the dark (or claim the "reward") only brings it sooner.
      el.addEventListener("click", strike);
      document.addEventListener("keydown", onKey, true);
      requestAnimationFrame(function () { el.classList.add("dark"); });
      var ctx = Sound.audio(), dest = ctx && out(ctx);
      if (dest) drone(ctx, dest, 9);

      // The hook: a fake reward that crawls towards 100% and never gets there.
      var bar = el.querySelector(".sb-bar"), hint = el.querySelector(".sb-hint"), line = el.querySelector(".sb-line");
      function draw(pct) {
        var n = Math.round(pct / 100 * 30);
        bar.textContent = "[" + repeat("\u2588", n) + repeat("\u2591", 30 - n) + "] " + lpad(pct, 3) + "%";
      }
      draw(0);
      later(function () { el.classList.add("bait"); }, 600);
      var steps = [3, 9, 14, 22, 31, 38, 41, 52, 60, 64, 71, 78, 83, 88, 91, 94, 96, 97];
      steps.forEach(function (pct, i) { later(function () { draw(pct); }, 900 + i * 210 + (pct > 90 ? (pct - 90) * 60 : 0)); });
      later(function () {
        line.textContent = "message decrypted.";
        hint.innerHTML = "press any key to read it<span class=\"sb-cur\"></span>";
      }, 5000);
      later(function () {
        el.classList.add("rot");
        line.textContent = "too slow.";
        hint.textContent = "it already read you.";
      }, 7000);
      later(function () { el.classList.remove("bait"); el.classList.add("watching"); }, 7600);
      later(strike, 9400);
    }
    function onKey(e) { if (phase === "lure") { e.preventDefault(); strike(); } else if (phase === "strike") e.preventDefault(); }
    function strike() {
      if (phase !== "lure") return;
      phase = "strike";
      timers.forEach(clearTimeout); timers = [];
      el.classList.remove("watching", "bait");
      el.classList.add("strike");
      var ctx = Sound.audio(), dest = ctx && out(ctx);
      if (dest) scream(ctx, dest);
      if (navigator.vibrate) navigator.vibrate([300, 60, 500]);
      later(function () {
        el.classList.add("glitch");
        el.querySelector(".scare-log").textContent = "[  666.000000] " + LINES[Math.floor(Math.random() * LINES.length)];
      }, 1500);
      later(function () { el.classList.add("leave"); }, 3300);
      later(stop, 4300);
    }
    function stop() {
      timers.forEach(clearTimeout); timers = [];
      nodes.forEach(function (n) { try { n.stop ? n.stop() : n.disconnect(); } catch (e) { /* already stopped */ } });
      nodes = [];
      document.removeEventListener("keydown", onKey, true);
      if (el) el.remove();
      el = null; running = false; phase = "";
    }

    function enabled() { return store.get("scare", true); }
    function fire() {
      if (running) return;
      running = true;
      Sound.audio(); // unlock audio while we still have the click
      later(lure, 1200);
    }
    function maybe() {
      if (!enabled() || running) return;
      var seen = false;
      try { seen = sessionStorage.getItem("kg.scared") === "1"; sessionStorage.setItem("kg.scared", "1"); } catch (e) { /* private mode */ }
      if (!seen || Math.random() < 1 / 3) fire();
    }
    return { maybe: maybe, fire: fire, enabled: enabled, cancel: stop };
  })();

  /* ---------- Live prompt ---------- */
  function syncMirror() { mirror.textContent = input.value; }

  input.addEventListener("input", syncMirror);
  input.addEventListener("focus", function () { form.classList.add("focused"); });
  input.addEventListener("blur", function () { form.classList.remove("focused"); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;
    var v = input.value;
    input.value = "";
    syncMirror();
    run(v);
  });

  input.addEventListener("keydown", function (e) {
    if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key.length === 1 || e.key === "Backspace" || e.key === "Enter")) {
      Sound.click(e.key === "Enter" ? "enter" : "key");
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (pastIdx > 0) { pastIdx--; input.value = past[pastIdx]; syncMirror(); }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (pastIdx < past.length - 1) { pastIdx++; input.value = past[pastIdx]; }
      else { pastIdx = past.length; input.value = ""; }
      syncMirror();
    } else if (e.key === "Tab") {
      e.preventDefault();
      if (cur.repl) {
        var pos = input.selectionStart == null ? input.value.length : input.selectionStart;
        input.value = input.value.slice(0, pos) + "    " + input.value.slice(pos);
        input.setSelectionRange(pos + 4, pos + 4);
        syncMirror();
        return;
      }
      var v = input.value.trim().toLowerCase();
      if (!v) return;
      var parts = v.split(/\s+/);
      if (parts[0] === "cat" && parts.length === 2) {
        var files = Object.keys(FILES).filter(function (f) { return f.indexOf(parts[1]) === 0; });
        if (files.length === 1) { input.value = "cat " + files[0]; syncMirror(); }
        return;
      }
      if (parts[0] === "theme" && parts.length === 2) {
        var th = Object.keys(THEMES).filter(function (f) { return f.indexOf(parts[1]) === 0; });
        if (th.length === 1) { input.value = "theme " + th[0]; syncMirror(); }
        return;
      }
      var matches = Object.keys(COMMANDS).filter(function (k) { return k.indexOf(v) === 0 && !COMMANDS[k].hidden; });
      if (matches.length === 1) { input.value = matches[0] + " "; syncMirror(); }
      else if (matches.length > 1) { printEntry(input.value, "<p>" + matches.join("   ") + "</p>"); scrollDown(); }
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault(); clearScreen();
    } else if (e.key === "d" && e.ctrlKey && cur.repl) {
      e.preventDefault(); printEntry("", "", false, '<span class="ps py">' + PY_PS + "</span>"); leavePython(); scrollDown();
    } else if (e.key === "c" && e.ctrlKey && !window.getSelection().toString()) {
      e.preventDefault();
      if (cur.repl) {
        printEntry(input.value, '<pre class="py-err">KeyboardInterrupt</pre>', false, '<span class="ps py">' + (cur.pyBuf.length ? PY_PS2 : PY_PS) + "</span>");
        cur.pyBuf = [];
        setPrompt();
      } else {
        printEntry(input.value + "^C", "");
      }
      input.value = ""; syncMirror(); scrollDown();
    }
  });

  // Click a command name (in help output) to run it.
  body.addEventListener("click", function (e) {
    var t = e.target.closest("[data-run]");
    if (t && !booting) { run(t.getAttribute("data-run")); input.focus(); return; }
    // Otherwise clicking the terminal focuses the prompt, unless selecting text or following a link.
    if (!booting && !e.target.closest("a") && !window.getSelection().toString()) input.focus();
  });

  /* ---------- Activities overview ---------- */
  (function activities() {
    var btn = document.getElementById("gb-activities");
    if (!btn) return;
    var on = false, layer = null, card = null, capTerm = null, capWeb = null;

    function build() {
      layer = document.createElement("div");
      layer.className = "ov-backdrop";
      layer.innerHTML = '<div class="ov-search">Type to search</div>';
      card = document.createElement("div");
      card.className = "ov-window ov-browser";
      card.innerHTML = '<div class="ov-chrome"><span class="ov-dots"><i></i><i></i><i></i></span><span class="ov-url">eregister.github.io/docs/</span></div>' +
        '<div class="ov-frame"><iframe src="about:blank" title="eRegister docs preview" tabindex="-1" aria-hidden="true"></iframe></div>';
      capTerm = document.createElement("div");
      capWeb = document.createElement("div");
      capTerm.className = capWeb.className = "ov-caption";
      capTerm.textContent = "Terminal";
      capWeb.textContent = "Firefox · eRegister docs";
      [layer, card, capTerm, capWeb].forEach(function (n) { n.hidden = true; document.body.appendChild(n); });
    }

    function open() {
      if (on || booting || busy) return;
      if (!layer) build();
      if (winApi.hidden()) winApi.restore();
      closeMenu();
      on = true;
      var W = window.innerWidth, H = window.innerHeight;
      var top = 28 + 70, gap = Math.max(24, W * 0.04), bottom = 70;
      var slotW = (W - gap * 3) / 2, slotH = H - top - bottom;
      var r = term.getBoundingClientRect();
      var s = Math.min(slotW / r.width, slotH / r.height, 0.9);
      var tw = r.width * s, th = r.height * s;
      var tx = gap + (slotW - tw) / 2, ty = top + (slotH - th) / 2;
      term.style.transformOrigin = "0 0";
      term.style.transform = "translate(" + (tx - r.left) + "px," + (ty - r.top) + "px) scale(" + s + ")";

      // Browser window: same height as the scaled terminal, 16:10.
      var bw = Math.min(slotW, th * 1.6), bh = bw / 1.6;
      var bx = gap * 2 + slotW + (slotW - bw) / 2, by = top + (slotH - bh) / 2;
      card.style.left = bx + "px"; card.style.top = by + "px";
      card.style.width = bw + "px"; card.style.height = bh + "px";
      var frame = card.querySelector("iframe");
      if (frame.getAttribute("src") === "about:blank") frame.src = DOCS;
      frame.style.transform = "scale(" + (bw / 1280) + ")";

      capTerm.style.left = (tx + tw / 2) + "px"; capTerm.style.top = (ty + th + 12) + "px";
      capWeb.style.left = (bx + bw / 2) + "px"; capWeb.style.top = (by + bh + 12) + "px";
      [layer, card, capTerm, capWeb].forEach(function (n) { n.hidden = false; });
      requestAnimationFrame(function () { document.body.classList.add("overview"); });
      document.addEventListener("click", onClick, true);
      document.addEventListener("keydown", onKey, true);
    }

    function close() {
      if (!on) return;
      on = false;
      document.body.classList.remove("overview");
      term.style.transform = "";
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey, true);
      setTimeout(function () {
        if (on) return;
        [layer, card, capTerm, capWeb].forEach(function (n) { n.hidden = true; });
        term.style.transformOrigin = "";
        if (finePointer) input.focus();
      }, 350);
    }

    function onClick(e) {
      if (e.target.closest("#gb-activities")) return; // handled by the button itself
      e.preventDefault();
      e.stopPropagation();
      if (e.target.closest(".ov-browser")) window.open(DOCS, "_blank", "noopener");
      close();
    }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    }

    btn.addEventListener("click", function () { if (on) close(); else open(); });
  })();

  /* ---------- Power menu: Shutdown, Restart, Sleep ---------- */
  (function powerMenu() {
    var screenEl = document.getElementById("power-screen");
    if (!screenEl) return;
    var acting = false;

    function broadcast(what) {
      if (booting) return;
      var time = new Date().toTimeString().slice(0, 5);
      var p = document.createElement("div");
      p.className = "entry";
      p.innerHTML = "<p></p><p>Broadcast message from root@kgatman on pts/0 (" + new Date().toDateString() + " " + time + "):</p>" +
        "<p></p><p>The system will " + what + " now!</p><p></p>";
      historyEl.appendChild(p);
      scrollDown();
    }

    function show(mode) {
      screenEl.className = "power-screen mode-" + mode;
      screenEl.hidden = false;
      // next frame so the fade-in transition runs
      requestAnimationFrame(function () { requestAnimationFrame(function () { screenEl.classList.add("on"); }); });
    }

    function hide() {
      screenEl.classList.remove("on");
      setTimeout(function () { screenEl.hidden = true; acting = false; }, 600);
    }

    function restart() {
      show("boot");
      // Show GRUB and the boot log again after the reload.
      try { sessionStorage.setItem("kg.reboot", "1"); } catch (e) { /* ignore */ }
      setTimeout(function () { window.location.reload(); }, 2600);
    }

    var actions = {
      shutdown: function () {
        broadcast("power off");
        setTimeout(function () {
          show("halt");
          // Power on with a click, after a short pause so the menu click doesn't count.
          setTimeout(function () {
            screenEl.addEventListener("click", function onPower() {
              screenEl.removeEventListener("click", onPower);
              restart();
            });
          }, 800);
        }, 1200);
      },
      restart: function () {
        broadcast("reboot");
        setTimeout(restart, 1200);
      },
      sleep: function () {
        show("sleep");
        // Wake on any input, ignoring the click that opened it.
        setTimeout(function () {
          var evs = ["mousemove", "keydown", "pointerdown", "touchstart", "wheel"];
          function wake() {
            evs.forEach(function (ev) { document.removeEventListener(ev, wake, true); });
            hide();
            if (finePointer && !booting) input.focus();
          }
          evs.forEach(function (ev) { document.addEventListener(ev, wake, true); });
        }, 900);
      }
    };

    document.querySelectorAll("[data-power]").forEach(function (item) {
      item.addEventListener("click", function () {
        if (acting) return;
        acting = true;
        input.blur();
        actions[item.getAttribute("data-power")]();
      });
    });
  })();

  /* ---------- Volume slider updates the speaker icons ---------- */
  if (vol) {
    vol.value = store.get("volume", 65);
    var setVolIcon = function () {
      var v = Number(vol.value);
      var level = v === 0 ? "muted" : v <= 33 ? "low" : v <= 66 ? "medium" : "high";
      document.querySelectorAll(".vol-icon").forEach(function (icon) { icon.setAttribute("data-level", level); });
    };
    vol.addEventListener("input", function () { setVolIcon(); store.set("volume", Number(vol.value)); });
    vol.addEventListener("change", function () { Sound.click("key"); });
    setVolIcon();
  }

  /* ---------- Wi-Fi menu: click a network to "connect" ---------- */
  document.querySelectorAll(".wifi-net").forEach(function (net) {
    net.addEventListener("click", function () {
      document.querySelectorAll(".wifi-net").forEach(function (n) {
        n.classList.remove("connected");
        var c = n.querySelector(".check");
        if (c) c.remove();
      });
      net.classList.add("connected");
      var checkEl = document.createElement("span");
      checkEl.className = "check";
      checkEl.textContent = "✓";
      net.appendChild(checkEl);
    });
  });

  /* ---------- Konami code: toggles a retro CRT look ---------- */
  var KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  var konamiPos = 0;
  document.addEventListener("keydown", function (e) {
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    konamiPos = k === KONAMI[konamiPos] ? konamiPos + 1 : (k === KONAMI[0] ? 1 : 0);
    if (konamiPos === KONAMI.length) {
      konamiPos = 0;
      e.preventDefault(); // keep the final "a" out of the prompt
      applyCrt(!settings.crt);
      if (!booting) {
        input.value = "";
        syncMirror();
        printEntry("↑ ↑ ↓ ↓ ← → ← → B A", settings.crt
          ? "<p>Cheat code accepted. +30 lives. Welcome to 1986.</p>"
          : "<p>Cheat code disabled. Back to the present.</p>");
        scrollDown();
      }
    }
  });

  /* ---------- A note for people who open DevTools ---------- */
  if (window.console && console.log) {
    console.log(
      "%c visitor@kgatman %c\n\nOh hey, you opened the console. I like you already.\n" +
      "Try the Konami code, or type 'matrix' in the terminal.\n" +
      "Want to build something together? " + EMAIL + "\n",
      "background:#00ff18;color:#000;font-weight:bold;padding:2px 4px;",
      "color:inherit;"
    );
  }

  /* ============================================================
     GRUB + systemd boot (first visit, and after Restart)
     ============================================================ */
  var RUN_PARAM = (function () {
    try { return new URLSearchParams(window.location.search).get("run") || ""; } catch (e) { return ""; }
  })().trim();
  if (RUN_PARAM && !Object.prototype.hasOwnProperty.call(COMMANDS, RUN_PARAM.split(/\s+/)[0].toLowerCase())) RUN_PARAM = "";

  var grubActive = false;
  function shouldGrub() {
    var reboot = false;
    try { reboot = sessionStorage.getItem("kg.reboot") === "1"; sessionStorage.removeItem("kg.reboot"); } catch (e) { /* ignore */ }
    if (reboot) return true;
    if (RUN_PARAM) return false;
    // Once a day: returning visitors see the boot again on their first visit each day.
    return store.get("booted", "") !== today();
  }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  function grubBoot() {
    grubActive = true;
    return new Promise(function (resolve) {
      var el = document.createElement("div");
      el.className = "grub";
      el.innerHTML = '<div class="grub-menu"><div class="grub-title">GNU GRUB  version 2.12</div><div class="grub-box"></div>' +
        '<div class="grub-help">Use the ↑ and ↓ keys to select which entry is highlighted.<br />Press enter to boot the selected OS, `e\' to edit the commands<br />' +
        'before booting or `c\' for a command-line.<br /><span class="grub-count"></span></div></div>' +
        '<div class="grub-log" hidden></div><button type="button" class="grub-skip">Esc to skip</button>';
      document.body.appendChild(el);
      var box = el.querySelector(".grub-box"), count = el.querySelector(".grub-count");
      var logEl = el.querySelector(".grub-log"), menuEl = el.querySelector(".grub-menu");
      var entries = ["kgatman OS", "Advanced options for kgatman OS", "Memory test (memtest86+x64.efi)", "UEFI Firmware Settings"];
      var sel = 0, left = 3, phase = "menu", timers = [];

      function draw() {
        box.innerHTML = entries.map(function (e, i) {
          return '<div class="grub-item' + (i === sel ? " sel" : "") + '" data-i="' + i + '">' + (i === sel ? "*" : " ") + esc(e) + "</div>";
        }).join("");
        count.textContent = left === null ? "" : "The highlighted entry will be executed automatically in " + left + "s.";
      }
      draw();
      var countdown = setInterval(function () {
        if (left === null) return;
        left--;
        if (left <= 0) boot(); else draw();
      }, 1000);

      function boot() {
        if (phase !== "menu") return;
        phase = "log";
        clearInterval(countdown);
        menuEl.hidden = true;
        logEl.hidden = false;
        var ok = function (s) { return '[<span class="g-ok">  OK  </span>] ' + s; };
        var lines = ["Booting `" + esc(entries[sel]) + "'", "", "Loading Linux 7.0.0-44-generic ...", "Loading initial ramdisk ..."];
        if (sel === 2) lines.push("memtest86+: 16 GiB tested, 0 errors, 100% coffee. Booting normally.");
        if (sel === 3) lines.push("Firmware settings are locked by the administrator. Booting normally.");
        var k = 0.0;
        ["Linux version 7.0.0-44-generic (buildd@kgatman) #44-Ubuntu SMP PREEMPT_DYNAMIC",
          "Command line: BOOT_IMAGE=/boot/vmlinuz-7.0.0-44-generic root=/dev/mapper/kg-root ro quiet splash",
          "x86/fpu: Supporting XSAVE feature 0x001: 'x87 floating point registers'",
          "Memory: 16318412K/16777216K available"].forEach(function (s) {
          k += 0.0003 + Math.random() * 0.02;
          lines.push('<span class="g-dim">[' + lpad(k.toFixed(6), 12) + "]</span> " + esc(s));
        });
        lines = lines.concat([
          ok("Started Journal Service."),
          ok("Mounted /home/makhate."),
          ok("Reached target Local File Systems."),
          ok("Started Network Manager."),
          ok("Started PostgreSQL Cluster 16-main."),
          ok("Started DHIS2 Core (Tomcat)."),
          ok("Started OpenMRS Reference Application."),
          ok("Started Bahmni EMR."),
          ok("Started HAPI FHIR Server (R4)."),
          ok("Started Python 3 (WebAssembly) on demand."),
          '[<span class="g-warn"> WARN </span>] coffee.service: level low, refilling...',
          ok("Started coffee.service."),
          ok("Reached target Network is Online."),
          ok("Reached target Hire-able."),
          ok("Started GNOME Display Manager.")
        ]);
        var i = 0;
        (function next() {
          if (phase !== "log") return;
          if (i >= lines.length) { timers.push(setTimeout(finish, 450)); return; }
          logEl.insertAdjacentHTML("beforeend", "<div>" + (lines[i++] || "&nbsp;") + "</div>");
          timers.push(setTimeout(next, i < 5 ? 220 : 70 + Math.random() * 90));
        })();
      }

      function finish() {
        if (phase === "done") return;
        phase = "done";
        clearInterval(countdown);
        timers.forEach(clearTimeout);
        window.removeEventListener("keydown", onKey, true);
        el.removeEventListener("click", onClick);
        store.set("booted", today());
        grubActive = false;
        el.classList.add("fade");
        setTimeout(function () { el.remove(); }, 600);
        resolve();
      }

      function onKey(e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.key === "Escape") { finish(); return; }
        if (phase === "log") { finish(); return; }
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          sel = (sel + (e.key === "ArrowUp" ? -1 : 1) + entries.length) % entries.length;
          left = null;
          draw();
        } else if (e.key === "Enter") {
          boot();
        }
      }
      function onClick(e) {
        if (e.target.closest(".grub-skip")) { finish(); return; }
        if (phase === "log") { finish(); return; }
        var item = e.target.closest(".grub-item");
        if (item) { sel = Number(item.dataset.i); boot(); }
      }
      window.addEventListener("keydown", onKey, true);
      el.addEventListener("click", onClick);
    });
  }

  /* ---------- Boot sequence ---------- */
  var booting = true;
  var skip = false;

  function showPrompt() {
    booting = false;
    var hint = document.createElement("p");
    hint.className = "sys";
    hint.innerHTML = 'Type <span class="c-inline" data-run="help">help</span> to see what you can do.';
    historyEl.appendChild(hint);
    var wip = document.createElement("p");
    wip.className = "sys";
    wip.textContent = "site still a work in progress.....";
    historyEl.appendChild(wip);
    form.hidden = false;
    setPrompt();
    renderTabs();
    scrollDown();
    if (finePointer) input.focus();
    startHints();
  }

  /* ---------- Status bar: one rotating easter egg hint ---------- */
  var EGG_HINTS = ["matrix", "cowsay hello", "fortune", "hack", "vim", "coffee", "sudo rm -rf /", "sudo make me a sandwich", "↑↑↓↓←→←→BA",
    "sudo apt install resume", "man makhate", "last", "theme crt"];
  function startHints() {
    var bar = document.getElementById("status-bar");
    var hintEl = document.getElementById("egg-hint");
    if (!bar || !hintEl) return;
    var order = EGG_HINTS.slice().sort(function () { return Math.random() - 0.5; });
    var n = 0;
    function show() {
      var h = order[n++ % order.length];
      hintEl.textContent = h;
      // The Konami code is keys, not a command, so it isn't clickable.
      if (h.charAt(0) === "↑") hintEl.removeAttribute("data-run");
      else hintEl.setAttribute("data-run", h);
    }
    show();
    bar.hidden = false;
    setInterval(show, 10000);
    bar.addEventListener("click", function (e) {
      var t = e.target.closest("[data-run]");
      if (t) { run(t.getAttribute("data-run")); input.focus(); }
    });
  }

  function finishBoot() {
    skip = true;
    bootBlocks.forEach(function (b) {
      b.hidden = false;
      var t = b.querySelector(".typed");
      t.textContent = t.dataset.full;
      b.querySelector(".out").hidden = false;
    });
  }

  // Prepare: hide everything, remember each command's text.
  bootBlocks.forEach(function (b) {
    var t = b.querySelector(".typed");
    t.dataset.full = t.textContent;
    t.textContent = "";
    b.querySelector(".out").hidden = true;
    b.hidden = true;
  });

  // Any key or click during boot skips to the end.
  function skipHandler(e) {
    if (!booting || grubActive) return;
    if (e.type === "click" && e.target.closest("a, .term-bar, .gnome-bar")) return;
    finishBoot();
  }
  document.addEventListener("keydown", skipHandler);
  document.addEventListener("click", skipHandler);

  // A temporary cursor that follows the typing during boot.
  var bootCursor = document.createElement("span");
  bootCursor.className = "type-cursor";
  bootCursor.setAttribute("aria-hidden", "true");

  (async function boot() {
    if (shouldGrub()) await grubBoot();
    if (RUN_PARAM) skip = true; // shared link: get straight to the point
    await wait(skip ? 0 : 700);
    for (var i = 0; i < bootBlocks.length && !skip; i++) {
      var b = bootBlocks[i];
      var t = b.querySelector(".typed");
      b.hidden = false;
      t.after(bootCursor);
      await wait(350);
      var full = t.dataset.full;
      for (var j = 1; j <= full.length && !skip; j++) {
        t.textContent = full.slice(0, j);
        await wait(55 + Math.random() * 70);
      }
      if (skip) break;
      await wait(220);
      bootCursor.remove();
      b.querySelector(".out").hidden = false;
      scrollDown();
      await wait(550);
    }
    bootCursor.remove();
    if (skip) finishBoot();
    showPrompt();
    if (RUN_PARAM) run(RUN_PARAM);
  })();
})();
