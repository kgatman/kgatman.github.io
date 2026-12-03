/* ============================================================
   Terminal experience
   1. Boot: types each command in .block, then prints its output.
   2. Live prompt: visitors type commands (help, about, contact…).
   Without JavaScript the page shows all the boot output as-is.
   ============================================================ */
(function () {
  "use strict";

  var body = document.getElementById("term-body");
  var historyEl = document.getElementById("history");
  var form = document.getElementById("prompt");
  var input = document.getElementById("cmd-input");
  var mirror = document.getElementById("mirror");
  if (!body || !form || !input) return;

  var PS1 = '<span class="ps"><span class="ps1">visitor@kgatman</span>:<span class="ps-path">~</span>$</span>';
  var finePointer = window.matchMedia("(pointer: fine)").matches;

  /* ---------- Last login line ---------- */
  var lastLogin = document.getElementById("last-login");
  if (lastLogin) {
    // Ubuntu format: "Last login: Tue Dec  1 17:21:37 2026 from 127.0.0.1"
    var d = new Date(), s = d.toString(); // "Tue Dec 01 2026 17:21:37 GMT..."
    var dd = String(d.getDate());
    lastLogin.textContent = "Last login: " + s.slice(0, 8) + (dd.length < 2 ? " " + dd : dd) + " " +
      s.slice(16, 24) + " " + d.getFullYear() + " from 127.0.0.1";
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

  /* ---------- Drag the window by its title bar ---------- */
  (function draggableWindow() {
    var win = document.querySelector(".terminal");
    var bar = win && win.querySelector(".term-bar");
    if (!win || !bar) return;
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
      if (small.matches || e.button !== 0) return;
      if (e.target.closest(".tb-btn, .wb")) return;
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

    // Double-click the title bar to put the window back in the middle.
    bar.addEventListener("dblclick", function (e) {
      if (!e.target.closest(".tb-btn, .wb")) reset();
    });

    // Keep a moved window on screen when the browser is resized.
    window.addEventListener("resize", function () {
      if (small.matches) { reset(); return; }
      if (!win.classList.contains("floating")) return;
      var p = clamp(win.offsetLeft, win.offsetTop);
      win.style.left = p.left + "px";
      win.style.top = p.top + "px";
    });
  })();

  /* ---------- Helpers ---------- */
  function esc(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function scrollDown() { body.scrollTop = body.scrollHeight; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // Outputs of the boot commands, reused by the live commands.
  var bootBlocks = Array.prototype.slice.call(document.querySelectorAll(".block"));
  function bootOut(i) { return bootBlocks[i] ? bootBlocks[i].querySelector(".out").innerHTML : ""; }

  /* ---------- Commands ---------- */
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
          return '<span class="c" data-run="' + k + '">' + k + "</span><span>" + COMMANDS[k].desc + "</span>";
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
    email:    { desc: "send me an email", run: function () { window.location.href = "mailto:makhatemg@gmail.com"; return '<p>Opening your mail app… <a href="mailto:makhatemg@gmail.com">makhatemg@gmail.com</a></p>'; } },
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
    history:  { desc: "commands you've run", run: function () { return "<p>" + past.map(function (c, i) { return (i + 1) + "  " + esc(c); }).join("<br />") + "</p>"; } },
    clear:    { desc: "clear the screen", run: function () { clearScreen(); return null; } },
    date:     { hidden: true, run: function () { return "<p>" + new Date().toString() + "</p>"; } },
    pwd:      { hidden: true, run: function () { return "<p>/home/visitor</p>"; } },
    echo:     { hidden: true, run: function (args) { return "<p>" + esc(args.join(" ")) + "</p>"; } },
    sudo:     {
      hidden: true,
      run: function (args) {
        var rest = args.join(" ");
        if (/^rm\s+-(rf|fr)\s+\/\*?$/.test(rest)) return EGGS.rmrf();
        if (rest === "make me a sandwich") return "<p>Okay.</p>";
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
        var days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        var pad = function (n) { return (n < 10 ? "0" : "") + n; };
        var date = days[d.getUTCDay()] + " " + months[d.getUTCMonth()] + " " +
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

  function pre(text) { return "<pre>" + esc(text) + "</pre>"; }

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
    var term = document.querySelector(".terminal");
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
  COMMANDS.projects = { hidden: true, run: COMMANDS.work.run };
  COMMANDS.links = { hidden: true, run: COMMANDS.socials.run };

  /* ---------- Running commands ---------- */
  var past = [];
  var pastIdx = 0;

  function clearScreen() {
    // Copy the list first: removing from a live collection skips elements.
    Array.prototype.slice.call(body.children).forEach(function (el) {
      if (el !== form && el !== historyEl) el.remove();
    });
    historyEl.innerHTML = "";
  }

  function printEntry(raw, html, forceOut) {
    var entry = document.createElement("div");
    entry.className = "entry";
    entry.innerHTML = '<div class="cmd">' + PS1 + ' <span class="typed">' + esc(raw) + "</span></div>" +
      (html || forceOut ? '<div class="out">' + (html || "") + "</div>" : "");
    historyEl.appendChild(entry);
    return entry;
  }

  var vimMode = false;
  var busy = false;   // true while an animated easter egg is running

  function run(raw) {
    if (busy) return;
    var line = raw.trim();
    if (line) { past.push(line); }
    pastIdx = past.length;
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
    var cmd = COMMANDS[name];
    var out;
    if (cmd) {
      out = cmd.run(parts.slice(1));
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
      var v = input.value.trim().toLowerCase();
      if (!v) return;
      var parts = v.split(/\s+/);
      if (parts[0] === "cat" && parts.length === 2) {
        var files = Object.keys(FILES).filter(function (f) { return f.indexOf(parts[1]) === 0; });
        if (files.length === 1) { input.value = "cat " + files[0]; syncMirror(); }
        return;
      }
      var matches = Object.keys(COMMANDS).filter(function (k) { return k.indexOf(v) === 0 && !COMMANDS[k].hidden; });
      if (matches.length === 1) { input.value = matches[0] + " "; syncMirror(); }
      else if (matches.length > 1) { printEntry(input.value, "<p>" + matches.join("   ") + "</p>"); scrollDown(); }
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault(); clearScreen();
    } else if (e.key === "c" && e.ctrlKey && !window.getSelection().toString()) {
      e.preventDefault(); printEntry(input.value + "^C", ""); input.value = ""; syncMirror(); scrollDown();
    }
  });

  // Click a command name (in help output) to run it.
  body.addEventListener("click", function (e) {
    var t = e.target.closest("[data-run]");
    if (t && !booting) { run(t.getAttribute("data-run")); input.focus(); return; }
    // Otherwise clicking the terminal focuses the prompt, unless selecting text or following a link.
    if (!booting && !e.target.closest("a") && !window.getSelection().toString()) input.focus();
  });

  /* ---------- Power menu: Shutdown, Restart, Sleep ---------- */
  (function powerMenu() {
    var screen = document.getElementById("power-screen");
    if (!screen) return;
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
      screen.className = "power-screen mode-" + mode;
      screen.hidden = false;
      // next frame so the fade-in transition runs
      requestAnimationFrame(function () { requestAnimationFrame(function () { screen.classList.add("on"); }); });
    }

    function hide() {
      screen.classList.remove("on");
      setTimeout(function () { screen.hidden = true; acting = false; }, 600);
    }

    function restart() {
      show("boot");
      setTimeout(function () { window.location.reload(); }, 2600);
    }

    var actions = {
      shutdown: function () {
        broadcast("power off");
        setTimeout(function () {
          show("halt");
          // Power on with a click, after a short pause so the menu click doesn't count.
          setTimeout(function () {
            screen.addEventListener("click", function on() {
              screen.removeEventListener("click", on);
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
  var vol = document.getElementById("vol-slider");
  if (vol) {
    var setVolIcon = function () {
      var v = Number(vol.value);
      var level = v === 0 ? "muted" : v <= 33 ? "low" : v <= 66 ? "medium" : "high";
      document.querySelectorAll(".vol-icon").forEach(function (icon) { icon.setAttribute("data-level", level); });
    };
    vol.addEventListener("input", setVolIcon);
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
      var check = document.createElement("span");
      check.className = "check";
      check.textContent = "✓";
      net.appendChild(check);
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
      var on = document.body.classList.toggle("crt");
      if (!booting) {
        input.value = "";
        syncMirror();
        printEntry("↑ ↑ ↓ ↓ ← → ← → B A", on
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
      "Want to build something together? makhatemg@gmail.com\n",
      "background:#00ff18;color:#000;font-weight:bold;padding:2px 4px;",
      "color:inherit;"
    );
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
    scrollDown();
    if (finePointer) input.focus();
    startHints();
  }

  /* ---------- Status bar: one rotating easter egg hint ---------- */
  var EGG_HINTS = ["matrix", "cowsay hello", "fortune", "hack", "vim", "coffee", "sudo rm -rf /", "sudo make me a sandwich", "↑↑↓↓←→←→BA"];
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
    if (!booting) return;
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
    await wait(700);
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
  })();
})();
