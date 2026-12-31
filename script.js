/* Vyomm Mehta — personal site. Vanilla JS, no dependencies. */
(function () {
  "use strict";
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Theme toggle ---------- */
  function getStoredTheme() {
    try { return localStorage.getItem("theme"); } catch (e) { return null; }
  }
  function setStoredTheme(theme) {
    try { localStorage.setItem("theme", theme); } catch (e) { /* ignore */ }
  }
  function updateThemeColor(theme) {
    var meta = document.getElementById("themeColorMeta");
    if (meta) {
      meta.setAttribute("content", theme === "dark" ? "#1c1a17" : "#faf6ee");
    }
  }
  
  var themeToggle = document.getElementById("themeToggle");
  if (themeToggle) {
    // Set initial ARIA state based on current theme
    var initialTheme = document.documentElement.getAttribute("data-theme") || "light";
    var isDark = initialTheme === "dark";
    themeToggle.setAttribute("aria-pressed", String(isDark));
    themeToggle.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    
    themeToggle.addEventListener("click", function () {
      var html = document.documentElement;
      var current = html.getAttribute("data-theme") || "light";
      var next = current === "light" ? "dark" : "light";
      
      // Add transition class for smooth color change
      if (!reducedMotion) {
        html.classList.add("theme-transition");
        setTimeout(function() {
          html.classList.remove("theme-transition");
        }, 400);
      }
      
      html.setAttribute("data-theme", next);
      setStoredTheme(next);
      updateThemeColor(next);
      var isDark = next === "dark";
      themeToggle.setAttribute("aria-pressed", String(isDark));
      themeToggle.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    });
  }

  /* ---------- Year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Nav: shrink on scroll + mobile menu ---------- */
  var nav = document.getElementById("siteNav");
  var navToggle = document.getElementById("navToggle");
  var navLinks = document.getElementById("navLinks");
  function onScrollNav() {
    if (nav) nav.classList.toggle("is-scrolled", window.scrollY > 40);
  }
  window.addEventListener("scroll", onScrollNav, { passive: true });
  onScrollNav();
  if (navToggle && navLinks) {
    navToggle.addEventListener("click", function () {
      var open = navLinks.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    navLinks.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        navLinks.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealEls = document.querySelectorAll(".reveal");
  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  } else {
    var revealObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    revealEls.forEach(function (el, i) {
      el.style.transitionDelay = Math.min(i % 4, 3) * 70 + "ms";
      revealObs.observe(el);
    });
  }

  /* ---------- Count-up proof numbers ---------- */
  function countUp(el) {
    var target = parseInt(el.getAttribute("data-count"), 10);
    if (reducedMotion) { el.textContent = target; return; }
    var start = null, duration = 1300;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var counters = document.querySelectorAll(".count");
  if ("IntersectionObserver" in window) {
    var countObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { countUp(entry.target); countObs.unobserve(entry.target); }
      });
    }, { threshold: 0.5 });
    counters.forEach(function (el) { countObs.observe(el); });
  } else {
    counters.forEach(countUp);
  }

  /* ---------- Case-study filter pills + expandable cards ---------- */
  var pills = document.querySelectorAll(".pill");
  var caseCards = document.querySelectorAll(".case-card");
  pills.forEach(function (pill) {
    pill.addEventListener("click", function () {
      pills.forEach(function (p) { p.classList.remove("is-active"); });
      pill.classList.add("is-active");
      var f = pill.getAttribute("data-filter");
      caseCards.forEach(function (card) {
        var show = f === "all" || card.getAttribute("data-standard") === f;
        card.classList.toggle("is-filtered-out", !show);
      });
    });
  });
  document.querySelectorAll(".case-toggle").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var body = btn.nextElementSibling;
      var open = body.hidden;
      body.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.firstChild.textContent = open ? "Hide the short version " : "The short version ";
    });
  });

  /* ---------- Avatar v3: 8-direction gaze, blink, lip-sync ----------
     REVERT SWITCH: AVATAR_V3=false restores still avatar instantly.
     Round 3: gaze blends adjacent direction frames by cursor angle
     around the face (smooth follow, no segment snap); intensity by
     distance. Lip-sync: syllable-peak viseme timeline from Vyomm's
     headphone-mic intro recording. */
  var AVATAR_V3 = false; /* Launch: still photo on main; avatar continues on avatar-dev branch */
  var hero = document.getElementById("hero");
  var avatar = document.getElementById("heroAvatar");
  var avatarFrames = {};
  var avatarSpeaking = false;
  var avatarSetSpeaking = function () {};
  if (AVATAR_V3 && hero && avatar && !reducedMotion) {
    var DIRS = ["right","down-right","down","down-left","left","up-left","up","up-right"];
    var FRAME_NAMES = DIRS.concat(["blink","mouth-small","mouth-wide","mouth-smile","mouth-round","mouth-teeth","mouth-closed"]);
    FRAME_NAMES.forEach(function (name) {
      var img = new Image();
      img.className = "avatar-frame"; img.alt = ""; img.decoding = "async";
      img.src = "assets/avatar-" + name + ".jpg";
      if (img.decode) img.decode().catch(function () {});
      avatar.appendChild(img); avatarFrames[name] = img;
    });
    function setOp(name, v) { avatarFrames[name].style.opacity = v.toFixed(3); }
    function clearAll() { FRAME_NAMES.forEach(function (n) { setOp(n, 0); }); }

    /* Angle -> adjacent-frame weights. Angle 0 = right, clockwise
       (screen coords, y down). Returns [[dir,weight],...] sum=1. */
    function gazeWeights(dx, dy) {
      var dist = Math.sqrt(dx*dx + dy*dy);
      var intensity = Math.max(0, Math.min(1, (dist - 90) / (320 - 90)));
      intensity = intensity * intensity * (3 - 2 * intensity); /* smoothstep */
      if (intensity <= 0) return [];
      var ang = Math.atan2(dy, dx); if (ang < 0) ang += Math.PI * 2;
      var pos = ang / (Math.PI / 4);
      var i = Math.floor(pos) % 8, frac = pos - Math.floor(pos);
      /* Sharpen (round 4): steep sigmoid + power curve so the dominant
         frame wins sooner and the comparable-opacity band (double-eyes
         ghosting) is narrow; secondary capped, dropped when negligible. */
      var w2 = 1 / (1 + Math.exp(-7 * (frac - 0.5)));
      var a = Math.pow(1 - w2, 1.8), b = Math.pow(w2, 1.8);
      var wa = a / (a + b), wb = b / (a + b);
      /* No hard cap on wb: it becomes the dominant frame at the next
         sector, and capping it caused a visible pop at the boundary
         (unit-tested). The sigmoid+power curve does the sharpening. */
      if (wb < 0.08) wb = 0;
      var out = [[DIRS[i], wa * intensity]];
      if (wb > 0.001) out.push([DIRS[(i + 1) % 8], wb * intensity]);
      return out;
    }
    var FACE_X = 0.50, FACE_Y = 0.40;
    var avatarRect = null, blinking = false, lastGaze = [];
    function refreshRect() { avatarRect = avatar.getBoundingClientRect(); }
    refreshRect();
    window.addEventListener("resize", refreshRect, { passive: true });
    window.addEventListener("scroll", refreshRect, { passive: true });
    var pending = null, raf = null, curTX = 0, curTY = 0, tgtTX = 0, tgtTY = 0;
    function applyGaze() {
      raf = null;
      if (!pending || avatarSpeaking || !avatarRect) return;
      var dx = pending.x - (avatarRect.left + avatarRect.width * FACE_X);
      var dy = pending.y - (avatarRect.top + avatarRect.height * FACE_Y);
      lastGaze = gazeWeights(dx, dy);
      if (!blinking) {
        DIRS.forEach(function (d) { setOp(d, 0); });
        lastGaze.forEach(function (p) { setOp(p[0], p[1]); });
      }
      /* micro head-shift toward cursor, max 3px, eased, no rotation */
      var dist = Math.sqrt(dx*dx + dy*dy) || 1;
      var m = Math.min(1, dist / 320) * 3;
      tgtTX = dx / dist * m; tgtTY = dy / dist * m;
      curTX += (tgtTX - curTX) * 0.35; curTY += (tgtTY - curTY) * 0.35;
      avatar.style.transform = "translate(" + curTX.toFixed(2) + "px," + curTY.toFixed(2) + "px)";
      if (Math.abs(tgtTX - curTX) > 0.05 || Math.abs(tgtTY - curTY) > 0.05)
        raf = requestAnimationFrame(applyGaze);
    }
    window.addEventListener("pointermove", function (e) {
      if (avatarSpeaking || e.pointerType === "touch") return;
      pending = { x: e.clientX, y: e.clientY };
      if (!raf) raf = requestAnimationFrame(applyGaze);
    }, { passive: true });
    document.addEventListener("pointerleave", function () {
      lastGaze = []; tgtTX = 0; tgtTY = 0;
      if (!avatarSpeaking && !blinking) DIRS.forEach(function (d) { setOp(d, 0); });
      avatar.style.transform = "";
    });
    (function scheduleBlink() {
      setTimeout(function () {
        if (!document.hidden && !avatarSpeaking) {
          blinking = true; clearAll(); setOp("blink", 1);
          setTimeout(function () {
            blinking = false;
            if (!avatarSpeaking) { setOp("blink", 0); lastGaze.forEach(function (p) { setOp(p[0], p[1]); }); }
          }, 160);
        }
        scheduleBlink();
      }, 4500 + Math.random() * 1000);
    })();

    /* Lip-sync viseme timeline: [time, shape] from syllable peaks of
       the intro recording; shapes map to mouth-* frames. */
    var VISEMES = [[0.28,"wide"],[0.55,"closed"],[1.44,"closed"],[1.68,"small"],[1.84,"teeth"],[2.08,"small"],[2.36,"wide"],[2.5,"closed"],[3.04,"small"],[3.32,"teeth"],[3.52,"small"],[3.72,"small"],[4.0,"teeth"],[4.28,"small"],[4.64,"teeth"],[4.76,"teeth"],[5.04,"teeth"],[5.16,"teeth"],[5.36,"small"],[5.52,"small"],[5.72,"small"],[6.0,"teeth"],[6.36,"small"],[6.52,"teeth"],[6.64,"teeth"],[6.88,"teeth"],[7.1,"closed"],[7.96,"teeth"],[8.16,"small"],[8.52,"round"],[8.76,"small"],[8.96,"teeth"],[9.32,"small"],[9.56,"small"],[9.8,"small"],[10.0,"teeth"],[10.4,"teeth"],[10.8,"teeth"],[11.0,"small"],[11.32,"closed"],[12.12,"teeth"],[12.32,"teeth"],[12.44,"small"],[12.56,"small"],[12.72,"small"],[12.88,"small"],[13.0,"round"],[13.3,"closed"],[13.56,"small"],[13.8,"round"],[14.08,"small"],[14.28,"small"],[14.56,"small"],[14.75,"closed"],[15.4,"round"],[15.68,"small"],[15.8,"small"],[16.0,"round"],[16.2,"closed"],[16.64,"small"],[16.84,"smile"],[17.04,"small"],[17.44,"small"],[17.55,"smile"]];
    var lipRaf = null, mouthFrame = null, mouthSince = 0;
    avatarSetSpeaking = function (on, audioEl) {
      avatarSpeaking = on;
      if (!on) {
        mouthFrame = null; clearAll();
        lastGaze.forEach(function (p) { setOp(p[0], p[1]); });
        if (lipRaf) { cancelAnimationFrame(lipRaf); lipRaf = null; }
        return;
      }
      clearAll(); avatar.style.transform = ""; curTX = curTY = 0;
      (function lipLoop() {
        if (!avatarSpeaking) return;
        var t = audioEl ? audioEl.currentTime : 0;
        var shape = "closed";
        for (var i = 0; i < VISEMES.length; i++) {
          if (VISEMES[i][0] <= t) shape = VISEMES[i][1]; else break;
        }
        var want = "mouth-" + shape;
        var now = performance.now();
        if (want !== mouthFrame && now - mouthSince >= 80) {
          mouthFrame = want; mouthSince = now;
          FRAME_NAMES.forEach(function (n) { if (n.indexOf("mouth-") === 0) setOp(n, n === want ? 1 : 0); });
        }
        lipRaf = requestAnimationFrame(lipLoop);
      })();
    };
  }

  /* ---------- Tap-to-hear intro ----------
     Tries assets/intro.mp3 first (Vyomm's own recording, dropped in
     later); falls back to speechSynthesis reading the approved script.
     Never autoplays. */
  var introWidget = document.getElementById("introWidget");
  var introBtn = document.getElementById("introBtn");
  var introIcon = document.getElementById("introIcon");
  var progressBar = document.getElementById("introProgressBar");
  var transcriptToggle = document.getElementById("transcriptToggle");
  var transcript = document.getElementById("introTranscript");
  var SCRIPT = "Hi, I'm Vyomm Mehta, a Chartered Accountant in IFRS advisory at KPMG. " +
    "I turn complex accounting into clear decisions — and repetitive work into automation. " +
    "Scroll down, I'll show you.";

  if (transcriptToggle && transcript) {
    transcriptToggle.addEventListener("click", function () {
      var show = transcript.hidden;
      transcript.hidden = !show;
      transcriptToggle.setAttribute("aria-expanded", String(show));
    });
  }
  /* Fade the intro widget out once the hero is scrolled past */
  if (introWidget && hero && "IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      introWidget.classList.toggle("is-hidden", !entries[0].isIntersecting);
    }, { threshold: 0.18 }).observe(hero);
  }

  var audio = null, audioFailed = false, playing = false, usingTTS = false;
  var ttsTimer = null, ttsElapsed = 0, TTS_DURATION = 13000;

  function setPlayingUI(isPlaying) {
    playing = isPlaying;
    if (!introBtn) return;
    introBtn.classList.toggle("is-playing", isPlaying);
    introBtn.setAttribute("aria-pressed", String(isPlaying));
    introBtn.setAttribute("aria-label", isPlaying ? "Pause Vyomm's spoken introduction" : "Play Vyomm's spoken introduction");
    introIcon.textContent = isPlaying ? "❚❚" : "▶";
    if (!isPlaying && progressBar) progressBar.style.width = "0%";
  }
  function stopTTSProgress() { if (ttsTimer) { clearInterval(ttsTimer); ttsTimer = null; } }
  function startTTSProgress() {
    stopTTSProgress();
    var last = Date.now();
    ttsTimer = setInterval(function () {
      var now = Date.now();
      ttsElapsed += now - last; last = now;
      if (progressBar) progressBar.style.width = Math.min(100, (ttsElapsed / TTS_DURATION) * 100) + "%";
    }, 200);
  }
  function speakScript() {
    if (!("speechSynthesis" in window)) { setPlayingUI(false); return; }
    usingTTS = true;
    window.speechSynthesis.cancel();
    var utter = new SpeechSynthesisUtterance(SCRIPT);
    utter.rate = 0.98;
    var voices = window.speechSynthesis.getVoices();
    var preferred = voices.filter(function (v) { return /en[-_]IN/i.test(v.lang); })[0] ||
                    voices.filter(function (v) { return /^en/i.test(v.lang); })[0];
    if (preferred) utter.voice = preferred;
    utter.onend = function () { stopTTSProgress(); ttsElapsed = 0; setPlayingUI(false); };
    utter.onerror = utter.onend;
    ttsElapsed = 0;
    window.speechSynthesis.speak(utter);
    setPlayingUI(true);
    startTTSProgress();
  }
  function playIntro() {
    if (audioFailed) { speakScript(); return; }
    if (!audio) {
      audio = new Audio("assets/intro.mp3");
      audio.preload = "auto";
      audio.addEventListener("timeupdate", function () {
        if (audio.duration && progressBar) {
          progressBar.style.width = (audio.currentTime / audio.duration) * 100 + "%";
        }
      });
      audio.addEventListener("ended", function () { setPlayingUI(false); avatarSetSpeaking(false); });
      audio.addEventListener("error", function () {
        if (!audioFailed) { audioFailed = true; if (playing && !usingTTS) speakScript(); }
      });
    }
    usingTTS = false;
    var promise = audio.play();
    avatarSetSpeaking(true, audio);
    setPlayingUI(true);
    if (promise && promise.catch) {
      promise.catch(function () { audioFailed = true; if (!usingTTS) speakScript(); });
    }
  }
  function pauseIntro() {
    if (usingTTS && "speechSynthesis" in window) {
      window.speechSynthesis.pause();
      stopTTSProgress();
    } else if (audio) {
      audio.pause();
      avatarSetSpeaking(false);
    }
    setPlayingUI(false);
    /* keep progress where it paused */
    if (usingTTS && progressBar) {
      progressBar.style.width = Math.min(100, (ttsElapsed / TTS_DURATION) * 100) + "%";
    }
  }
  function resumeIntro() {
    if (usingTTS && "speechSynthesis" in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setPlayingUI(true);
      startTTSProgress();
    } else {
      playIntro();
    }
  }
  var introStarted = false;
  if (introBtn) {
    introBtn.addEventListener("click", function () {
      if (playing) { pauseIntro(); return; }
      if (introStarted) { resumeIntro(); return; }
      introStarted = true;
      playIntro();
    });
  }

  /* ---------- Chess Puzzle Ladder ----------
     10 puzzles, all from Vyomm's own Chess.com rapid games (mined and
     verified with Stockfish: unique best move, MultiPV depth 16-18),
     White to move, rated
     300-1600 ELO by puzzle difficulty, increasing difficulty.
     Each puzzle: placement {square: piece} (uppercase = White),
     solutions = list of accepted lines, moves in UCI (e2e4),
     alternating White / Black. Opponent replies auto-play. */
  /* cburnett piece set by Colin M.L. Burnett (see README credits) */
  function pieceSrc(pc) { return "assets/pieces/" + (pc === pc.toUpperCase() ? "w" : "b") + pc.toUpperCase() + ".svg"; }
  var PUZZLES = [
    { title: "Puzzle 1 · 300 ELO — Find the move I missed", hint: "Mate in one. The king is boxed in by his own pieces — one rook move along the back rank ends it.",
      placement: { d1: "R", c1: "K", h2: "P", b2: "P", a2: "P", g3: "P", e3: "P", c3: "P", f4: "b", g5: "R", h7: "p", f7: "p", e7: "r", c7: "p", b7: "p", a7: "p", e8: "k", d8: "r" },
      solutions: [["g5g8"]],
      personal: { badge: "From my games",
        story: "From my game against ABOALHADI99 on 20 December 2026. I played Rxd1+ and won material — but Rg1 was checkmate on the spot, and the game still ended drawn by repetition. Lesson: when a king is boxed in by his own pieces, check the back rank before grabbing material.",
        link: "https://www.chess.com/game/live/190225131946" } },
    { title: "Puzzle 2 · 450 ELO — I found this. Can you?", hint: "One knight check forks the queen on a6 and the rook on a8. Take the queen.",
      placement: { h8: "r", f8: "b", e8: "k", c8: "b", b8: "n", a8: "r", h7: "p", g7: "p", f7: "p", e7: "p", b7: "p", a7: "p", f6: "n", a6: "q", d5: "N", c5: "p", d3: "P", h2: "P", g2: "P", f2: "P", d2: "B", c2: "P", b2: "P", a2: "P", h1: "R", g1: "N", f1: "B", e1: "K", d1: "Q", a1: "R" },
      solutions: [["d5c7", "e8d8", "c7a6"]],
      personal: { badge: "From my games",
        story: "From my game against nabiesp on 9 December 2026 — this one I found. Nc7+ forks the king, the queen on a6 and the rook on a8; after Kd8, Nxa6 wins the queen for the knight. Lesson: a knight check near an uncastled king often comes with a fork attached.",
        link: "https://www.chess.com/game/live/189153148308" } },
    { title: "Puzzle 3 · 600 ELO — I found this. Can you?", hint: "The queen on d3 is hanging to a knight. Take her — then your bishop takes on b7, skewering the rook on a8.",
      placement: { g1: "K", e1: "R", d1: "b", c1: "B", b1: "N", a1: "R", h2: "P", g2: "B", f2: "P", d2: "P", b2: "P", a2: "P", g3: "P", d3: "q", e5: "N", h7: "p", g7: "p", f7: "p", e7: "p", b7: "p", a7: "p", h8: "r", g8: "n", f8: "b", e8: "k", b8: "n", a8: "r" },
      solutions: [["e5d3", "d1a4", "g2b7"]],
      personal: { badge: "From my games",
        story: "From my game against MahmoudYahia86 on 17 December 2026 — this one I found. The queen wandered to d6 and my knight simply took her: Nxd6, and after Ba5 the bishop grabbed b2, skewering the rook on a1. Lesson: before every move, check what the enemy knights attack — queens make tempting targets.",
        link: "https://www.chess.com/game/live/189951251316" } },
    { title: "Puzzle 4 · 750 ELO — I found this. Can you?", hint: "Bishop takes on f7 with check. The king is driven into the corner — then the rook on e8 falls, to bishop or queen.",
      placement: { h1: "R", g1: "N", e1: "K", b1: "R", h2: "P", g2: "P", f2: "P", d3: "P", c3: "P", c4: "B", a4: "q", g6: "p", h7: "p", f7: "p", e7: "Q", b7: "p", a7: "p", g8: "k", e8: "r", c8: "b", b8: "n", a8: "r" },
      solutions: [["c4f7", "g8h8", "f7e8"], ["c4f7", "g8h8", "e7e8"]],
      personal: { badge: "From my games",
        story: "From my game against Akhadkhon456 on 7 December 2026 — this one I found. Bxf2+ drove the king into the corner on h1, and the rook on e1 fell next. Lesson: a checking bishop can attack the king and a rook at the same time.",
        link: "https://www.chess.com/game/live/188967052934" } },
    { title: "Puzzle 5 · 950 ELO — I found this. Can you?", hint: "Sacrifice the rook on d5. After the recapture, swing your other rook to f1 — the advanced pawns and the open f-file do the rest.",
      placement: { c8: "k", c7: "p", b7: "p", a7: "p", h6: "b", e6: "p", f5: "p", e5: "P", d5: "r", c5: "P", g4: "p", h2: "P", e2: "K", b2: "P", a2: "P", g1: "R", d1: "R" },
      solutions: [["d1d5", "e6d5", "g1f1"]],
      personal: { badge: "From my games",
        story: "From my game against KnightMcFly88 on 11 December 2026 — this one I found. Rxd5! gives up the exchange; after exd5 the c- and e-pawns are far advanced, and Rf1 swings the last rook at the f5 and g4 pawns while the bishop on h6 has nowhere useful to go. Lesson: an exchange sacrifice is cheap when it buys advanced pawns, an open file and an active rook.",
        link: "https://www.chess.com/game/live/189350789506" } },
    { title: "Puzzle 6 · 1100 ELO — Find the move I missed", hint: "Queen takes the rook on e8 with check. The knight blocks on g8 — then queen to f7 traps it: every escape square is covered.",
      placement: { e1: "R", d1: "R", h2: "P", f2: "P", c2: "K", b2: "P", a2: "P", f4: "b", d4: "p", g5: "q", c5: "p", f6: "n", e6: "Q", h7: "p", g7: "p", a7: "p", h8: "k", e8: "r" },
      solutions: [["e6e8", "f6g8", "e8f7"]],
      personal: { badge: "From my games",
        story: "From my game against dstphns1 on 19 November 2026. I played Qf2 immediately and got checkmated. Qxe1+ first — and only then Qf2, trapping the knight on g1 with every escape square covered. Lesson: the same move can be a blunder or a winner depending on move order.",
        link: "https://www.chess.com/game/live/187566243332" } },
    { title: "Puzzle 7 · 1250 ELO — I found this. Can you?", hint: "Sacrifice the rook on g8 to decoy the king there — then your bishop takes the long diagonal, the knight on c8 is attacked, and the b6 pawn falls.",
      placement: { g8: "r", c8: "n", h7: "p", f7: "k", f6: "p", d6: "b", b6: "p", c5: "p", c4: "P", a4: "p", g3: "R", f3: "p", a3: "P", h2: "P", f2: "P", g1: "K", f1: "B", b1: "R" },
      solutions: [["g3g8", "f7g8", "f1h3"]],
      personal: { badge: "From my games",
        story: "From my game against alfares90 on 12 December 2026 — this one I found. Rxg8! decoys the king onto g8, and Bh3 then attacks the knight on c8 along the diagonal; the b6 pawn falls next. The game still ended drawn by repetition. Lesson: a decoy is only as good as the line it opens.",
        link: "https://www.chess.com/game/live/189405717470" } },
    { title: "Puzzle 8 · 1400 ELO — Find the move I missed", hint: "One queen capture wins a rook: take the pawn on c5, and if the rook recaptures on d5, your queen takes it. I played something far worse.",
      placement: { g1: "K", f1: "R", h2: "P", f2: "P", c2: "P", g3: "P", a3: "P", g4: "p", e4: "p", h5: "p", f5: "r", d5: "R", c5: "p", b5: "p", h6: "r", d6: "Q", a6: "p", g7: "k", f7: "p", d7: "P", d8: "q" },
      solutions: [["d6c5", "f5d5", "c5d5"]],
      personal: { badge: "From my games",
        story: "From my game against StayStoicAndHappy on 20 December 2026. I played Qe2 and went from winning to losing in one move, though I recovered to win. Qxc4! was there: the capture also attacks the rook, and after Rxd4, Qxd4 wins it. Lesson: a capture that creates a second threat is the hardest move to answer.",
        link: "https://www.chess.com/game/live/190207287870" } },
    { title: "Puzzle 9 · 1500 ELO — Find the move I missed", hint: "Mate in one. The king on d8 is smothered by his own army — one knight move finishes it.",
      placement: { h8: "r", e8: "q", d8: "k", c8: "b", a8: "r", h7: "p", g7: "p", e7: "b", d7: "n", b7: "p", a7: "p", d6: "n", c6: "p", f5: "p", c5: "B", f4: "N", f3: "N", d3: "B", h2: "P", g2: "P", f2: "P", c2: "P", b2: "P", a2: "P", g1: "K", e1: "R", d1: "Q", a1: "R" },
      solutions: [["f4e6"]],
      personal: { badge: "From my games",
        story: "From my game against mmehta2410 on 15 November 2026. Ne6 was checkmate on the spot — the king on d8 is smothered by his own queen, bishops and knights. I played Ne5 instead and got checkmated myself. Lesson: when a king's own pieces fill every escape square, look for the quiet knight move.",
        link: "https://www.chess.com/game/live/187269474958" } },
    { title: "Puzzle 10 · 1600 ELO — Find the move I missed", hint: "Mate in three. A pawn capture with check starts it; then sacrifice the rook to drag the queen away from h7.",
      placement: { g1: "K", f2: "R", g3: "P", h4: "P", a4: "P", h5: "r", f5: "P", b5: "P", h6: "p", g6: "p", b6: "p", h7: "k", g7: "q", b7: "Q" },
      solutions: [["f5g6", "h7h8", "f2f8", "g7f8", "b7h7"]],
      personal: { badge: "From my games",
        story: "From my game against Oldaly on 28 November 2026. I played Qxg2+, won the queen — and the game still ended in stalemate. fxg3+ was mate in three: Kh1, Rf1+ Qxf1, Qh2#. Lesson: before grabbing the queen, check whether the pawn moves are mate.",
        link: "https://www.chess.com/game/live/188195125002" } }
  ];

  var boardEl = document.getElementById("chessBoard");
  if (boardEl) {
    var msgEl = document.getElementById("chessMessage");
    var titleEl = document.getElementById("puzzleTitle");
    var numEl = document.getElementById("puzzleNum");
    var scoreEl = document.getElementById("chessScore");
    var streakEl = document.getElementById("chessStreak");
    var bestEl = document.getElementById("chessBest");
    var dotsEl = document.getElementById("chessDots");
    var nextBtn = document.getElementById("nextBtn");
    var shareWrap = document.getElementById("chessShare");
    var shareBtn = document.getElementById("shareBtn");
    var shareFeedback = document.getElementById("shareFeedback");
    var storyEl = document.getElementById("puzzleStory");
    var badgeEl = document.getElementById("puzzleBadge");

    var FILES = "abcdefgh";
    function getLadderBest() {
      try { return parseInt(localStorage.getItem("vyomm-ladder-best") || "0", 10) || 0; } catch (e) { return 0; }
    }
    function setLadderBest(val) {
      try { localStorage.setItem("vyomm-ladder-best", String(val)); } catch (e) { /* ignore */ }
    }
    var state = {
      idx: 0, placement: {}, step: 0, candidates: [], selected: null,
      solved: {}, score: 0, streak: 0, flawed: false, finished: false, busy: false,
      best: getLadderBest()
    };
    bestEl.textContent = state.best;

    PUZZLES.forEach(function () {
      var d = document.createElement("span");
      d.className = "chess-dot";
      dotsEl.appendChild(d);
    });
    var dots = dotsEl.children;

    function squareName(file, rank) { return FILES[file] + (rank + 1); }


    /* move-gen:start — legal move generation for the selected piece,
       including blocking, captures, and king-safety filtering. */
    function coords(sq) { return { f: FILES.indexOf(sq[0]), r: parseInt(sq[1], 10) - 1 }; }
    function onBoard(f, r) { return f >= 0 && f < 8 && r >= 0 && r < 8; }
    function isWhitePiece(pc) { return pc && pc === pc.toUpperCase(); }

    function isAttacked(board, sq, byWhite) {
      var c = coords(sq), f, r, pc, i, df, dr;
      /* Pawns */
      var pawnRank = byWhite ? c.r - 1 : c.r + 1;
      [-1, 1].forEach(function (d) {
        if (onBoard(c.f + d, pawnRank)) {
          pc = board[squareName(c.f + d, pawnRank)];
          if (pc === (byWhite ? "P" : "p")) c.hit = true;
        }
      });
      if (c.hit) return true;
      /* Knights and king */
      var jumps = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
      for (i = 0; i < jumps.length; i++) {
        f = c.f + jumps[i][0]; r = c.r + jumps[i][1];
        if (onBoard(f, r) && board[squareName(f, r)] === (byWhite ? "N" : "n")) return true;
      }
      for (df = -1; df <= 1; df++) for (dr = -1; dr <= 1; dr++) {
        if (!df && !dr) continue;
        f = c.f + df; r = c.r + dr;
        if (onBoard(f, r) && board[squareName(f, r)] === (byWhite ? "K" : "k")) return true;
      }
      /* Sliders: rook/queen on lines, bishop/queen on diagonals */
      var lines = [[1,0],[-1,0],[0,1],[0,-1]], diags = [[1,1],[1,-1],[-1,1],[-1,-1]];
      function scan(dirs, types) {
        for (var d = 0; d < dirs.length; d++) {
          f = c.f; r = c.r;
          while (true) {
            f += dirs[d][0]; r += dirs[d][1];
            if (!onBoard(f, r)) break;
            pc = board[squareName(f, r)];
            if (pc) {
              if (isWhitePiece(pc) === byWhite && types.indexOf(pc.toUpperCase()) !== -1) return true;
              break;
            }
          }
        }
        return false;
      }
      return scan(lines, "RQ") || scan(diags, "BQ");
    }

    function legalMovesFrom(board, sq) {
      var piece = board[sq];
      if (!piece) return [];
      var white = isWhitePiece(piece), type = piece.toUpperCase(), c = coords(sq);
      var moves = [];
      function tryAdd(f, r) {
        if (!onBoard(f, r)) return false;
        var dest = squareName(f, r), occ = board[dest];
        if (occ && isWhitePiece(occ) === white) return false;
        moves.push(dest);
        return !occ; /* sliders continue only through empty squares */
      }
      var i, df, dr;
      if (type === "P") {
        var dir = white ? 1 : -1, startRank = white ? 1 : 6;
        if (onBoard(c.f, c.r + dir) && !board[squareName(c.f, c.r + dir)]) {
          moves.push(squareName(c.f, c.r + dir));
          if (c.r === startRank && !board[squareName(c.f, c.r + 2 * dir)]) {
            moves.push(squareName(c.f, c.r + 2 * dir));
          }
        }
        [-1, 1].forEach(function (d) {
          if (!onBoard(c.f + d, c.r + dir)) return;
          var dest = squareName(c.f + d, c.r + dir), occ = board[dest];
          if (occ && isWhitePiece(occ) !== white) moves.push(dest);
        });
      } else if (type === "N" || type === "K") {
        var offs = type === "N"
          ? [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]
          : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
        for (i = 0; i < offs.length; i++) tryAdd(c.f + offs[i][0], c.r + offs[i][1]);
      } else {
        var dirs = [];
        if (type === "R" || type === "Q") dirs = dirs.concat([[1,0],[-1,0],[0,1],[0,-1]]);
        if (type === "B" || type === "Q") dirs = dirs.concat([[1,1],[1,-1],[-1,1],[-1,-1]]);
        dirs.forEach(function (d) {
          var f = c.f, r = c.r;
          while (true) { f += d[0]; r += d[1]; if (!tryAdd(f, r)) break; }
        });
      }
      /* Filter out moves that leave the mover's king in check */
      return moves.filter(function (dest) {
        var next = Object.assign({}, board);
        next[dest] = next[sq]; delete next[sq];
        var kingSq = null;
        for (var s in next) if (next[s] === (white ? "K" : "k")) kingSq = s;
        return !kingSq || !isAttacked(next, kingSq, !white);
      });
    }
    /* move-gen:end */

    function render(lastMove, hintSquare, wrongMove) {
      var targets = state.selected ? legalMovesFrom(state.placement, state.selected) : [];
      boardEl.innerHTML = "";
      for (var rank = 7; rank >= 0; rank--) {
        for (var file = 0; file < 8; file++) {
          var sq = squareName(file, rank);
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "sq " + ((file + rank) % 2 === 1 ? "sq-light" : "sq-dark");
          btn.setAttribute("role", "gridcell");
          btn.dataset.square = sq;
          if (state.selected === sq) btn.classList.add("is-selected");
          if (targets.indexOf(sq) !== -1) {
            btn.classList.add(state.placement[sq] ? "is-target-capture" : "is-target");
          }
          if (lastMove && (lastMove.slice(0, 2) === sq || lastMove.slice(2, 4) === sq)) btn.classList.add("is-last");
          if (hintSquare === sq) btn.classList.add("is-hint");
          if (wrongMove && (wrongMove.slice(0, 2) === sq || wrongMove.slice(2, 4) === sq)) btn.classList.add("is-wrong-square");
          var piece = state.placement[sq];
          var label = sq + (piece ? ", " + (piece === piece.toUpperCase() ? "white " : "black ") + piece.toUpperCase() : ", empty");
          btn.setAttribute("aria-label", label);
          if (piece) {
            var img = document.createElement("img");
            img.className = "piece-img";
            img.src = pieceSrc(piece);
            img.alt = ""; img.draggable = false;
            btn.appendChild(img);
          }
          if (file === 0) {
            var rc = document.createElement("span");
            rc.className = "sq-coord sq-coord-rank";
            rc.textContent = rank + 1;
            btn.appendChild(rc);
          }
          if (rank === 0) {
            var fc = document.createElement("span");
            fc.className = "sq-coord sq-coord-file";
            fc.textContent = FILES[file];
            btn.appendChild(fc);
          }
          btn.addEventListener("click", onSquareClick);
          boardEl.appendChild(btn);
        }
      }
    }

    function setMessage(text, kind) {
      msgEl.textContent = text;
      msgEl.className = "chess-message" + (kind ? " is-" + kind : "");
    }

    function updatePanel() {
      numEl.textContent = (state.idx + 1) + " / " + PUZZLES.length;
      scoreEl.textContent = state.score;
      streakEl.textContent = state.streak;
      bestEl.textContent = state.best;
      titleEl.textContent = PUZZLES[state.idx].title + " — White to move";
      if (badgeEl) {
        var personal = PUZZLES[state.idx].personal;
        badgeEl.hidden = !personal;
        badgeEl.textContent = personal ? personal.badge : "";
      }
      for (var i = 0; i < dots.length; i++) {
        dots[i].classList.toggle("is-solved", !!state.solved[i]);
        dots[i].classList.toggle("is-current", i === state.idx);
      }
    }

    function loadPuzzle(idx) {
      state.idx = idx;
      state.placement = Object.assign({}, PUZZLES[idx].placement);
      state.step = 0;
      state.candidates = PUZZLES[idx].solutions.map(function (line) { return line.slice(); });
      state.selected = null;
      state.flawed = false;
      state.finished = false;
      state.busy = false;
      nextBtn.hidden = true;
      shareWrap.hidden = true;
      if (storyEl) { storyEl.hidden = true; storyEl.innerHTML = ""; }
      boardEl.classList.remove("is-solved", "is-wrong", "shake");
      hideWrongStamp();
      var conf = document.getElementById("chessConfetti");
      if (conf) conf.innerHTML = "";
      setMessage("White to move. Find the best move.");
      render(null, null);
      updatePanel();
    }

    function applyMove(uci) {
      var from = uci.slice(0, 2), to = uci.slice(2, 4);
      state.placement[to] = state.placement[from];
      delete state.placement[from];
    }

    var wrongStampEl = document.getElementById("chessWrongStamp");
    var wrongStampTimer = null;
    function hideWrongStamp() {
      if (wrongStampTimer) { clearTimeout(wrongStampTimer); wrongStampTimer = null; }
      if (wrongStampEl) { wrongStampEl.hidden = true; wrongStampEl.classList.remove("is-leaving"); }
    }
    function showWrongStamp() {
      if (!wrongStampEl) return;
      hideWrongStamp();
      wrongStampEl.hidden = false;
      /* restart stamp animation */
      wrongStampEl.classList.remove("is-leaving");
      var x = wrongStampEl.querySelector(".stamp-x");
      if (x && !reducedMotion) { x.style.animation = "none"; void x.offsetWidth; x.style.animation = ""; }
      wrongStampTimer = setTimeout(function () {
        wrongStampEl.classList.add("is-leaving");
        wrongStampTimer = setTimeout(hideWrongStamp, reducedMotion ? 0 : 260);
      }, 1200);
    }

    var confettiEl = document.getElementById("chessConfetti");
    function celebrate() {
      boardEl.classList.remove("is-solved");
      void boardEl.offsetWidth;
      boardEl.classList.add("is-solved");
      if (reducedMotion || !confettiEl) return;
      confettiEl.innerHTML = "";
      var colours = ["#0f5e5c", "#c4a25c", "#7fb5ad", "#f0e6d2", "#9fd3cd"];
      for (var i = 0; i < 30; i++) {
        var bit = document.createElement("span");
        bit.style.left = (Math.random() * 96) + "%";
        bit.style.background = colours[i % colours.length];
        bit.style.animationDelay = (Math.random() * 0.35) + "s";
        bit.style.transform = "rotate(" + Math.round(Math.random() * 180) + "deg)";
        confettiEl.appendChild(bit);
      }
      setTimeout(function () { confettiEl.innerHTML = ""; }, 2200);
    }

    function solvePuzzle() {
      celebrate();
      state.finished = true;
      var firstSolve = !state.solved[state.idx];
      state.solved[state.idx] = true;
      if (firstSolve) {
        state.score += state.flawed ? 40 : 100;
        if (!state.flawed) {
          state.streak += 1;
          if (state.streak > state.best) {
            state.best = state.streak;
            setLadderBest(state.best);
          }
        } else {
          state.streak = 0;
        }
      }
      var personal = PUZZLES[state.idx].personal;
      if (personal && storyEl) {
        storyEl.innerHTML = "";
        storyEl.appendChild(document.createTextNode(personal.story + " "));
        var a = document.createElement("a");
        a.href = personal.link; a.target = "_blank"; a.rel = "noopener";
        a.textContent = "See the game on Chess.com \u2192";
        storyEl.appendChild(a);
        storyEl.hidden = false;
      }
      var solvedCount = Object.keys(state.solved).length;
      if (state.idx === PUZZLES.length - 1) {
        setMessage("Solved \u2713 Ladder complete — you solved " + solvedCount + " of " + PUZZLES.length +
          " for " + state.score + " points. Vyomm would be impressed.", "good");
        shareWrap.hidden = false;
      } else {
        setMessage("Solved \u2713 " + (state.flawed ? "Onwards — a clean solve earns more." : "Clean solve, full points."), "good");
        nextBtn.hidden = false;
      }
      updatePanel();
    }

    function onSquareClick(e) {
      if (state.finished || state.busy) return;
      var sq = e.currentTarget.dataset.square;
      var piece = state.placement[sq];
      if (!state.selected) {
        if (piece && piece === piece.toUpperCase()) {
          state.selected = sq;
          render(null, null);
        }
        return;
      }
      if (sq === state.selected) {
        state.selected = null;
        render(null, null);
        return;
      }
      if (piece && piece === piece.toUpperCase()) {
        state.selected = sq;
        render(null, null);
        return;
      }
      var uci = state.selected + sq;
      var matching = state.candidates.filter(function (line) { return line[state.step] === uci; });
      state.selected = null;
      if (!matching.length) {
        state.flawed = true;
        state.score = Math.max(0, state.score - 10);
        setMessage("\u2717 Not that one — try again. (\u221210 points)", "bad");
        boardEl.classList.remove("shake", "is-wrong", "is-solved");
        void boardEl.offsetWidth;
        boardEl.classList.add("shake", "is-wrong");
        showWrongStamp();
        render(null, null, uci);
        updatePanel();
        return;
      }
      state.candidates = matching;
      hideWrongStamp();
      boardEl.classList.remove("shake", "is-wrong");
      applyMove(uci);
      state.step += 1;
      render(uci, null);
      if (state.step >= state.candidates[0].length) { solvePuzzle(); return; }
      /* Opponent reply */
      state.busy = true;
      setMessage("Good. Black replies…");
      setTimeout(function () {
        var reply = state.candidates[0][state.step];
        applyMove(reply);
        state.step += 1;
        state.busy = false;
        render(reply, null);
        if (state.step >= state.candidates[0].length) { solvePuzzle(); return; }
        setMessage("Your move again — finish it.");
      }, reducedMotion ? 60 : 520);
    }

    document.getElementById("hintBtn").addEventListener("click", function () {
      if (state.finished) return;
      state.flawed = true;
      state.score = Math.max(0, state.score - 20);
      var next = state.candidates[0][state.step];
      setMessage("Hint: " + PUZZLES[state.idx].hint, "");
      render(null, next ? next.slice(0, 2) : null);
      updatePanel();
    });

    document.getElementById("solutionBtn").addEventListener("click", function () {
      if (state.finished) return;
      state.flawed = true;
      state.busy = true;
      var line = state.candidates[0].slice(state.step);
      setMessage("Solution: " + state.candidates[0].join(" · "));
      var i = 0;
      (function playNext() {
        if (i >= line.length) { state.busy = false; solvePuzzle(); return; }
        applyMove(line[i]);
        render(line[i], null);
        i += 1;
        setTimeout(playNext, reducedMotion ? 80 : 650);
      })();
    });

    document.getElementById("resetBtn").addEventListener("click", function () {
      var keepSolved = state.solved, keepScore = state.score, keepStreak = state.streak;
      loadPuzzle(state.idx);
      state.solved = keepSolved; state.score = keepScore; state.streak = keepStreak;
      updatePanel();
    });

    nextBtn.addEventListener("click", function () {
      if (state.idx < PUZZLES.length - 1) loadPuzzle(state.idx + 1);
    });

    shareBtn.addEventListener("click", function () {
      var personal = PUZZLES[state.idx].personal;
      if (personal && storyEl) {
        storyEl.innerHTML = "";
        storyEl.appendChild(document.createTextNode(personal.story + " "));
        var a = document.createElement("a");
        a.href = personal.link; a.target = "_blank"; a.rel = "noopener";
        a.textContent = "See the game on Chess.com \u2192";
        storyEl.appendChild(a);
        storyEl.hidden = false;
      }
      var solvedCount = Object.keys(state.solved).length;
      var text = "I climbed Vyomm Mehta's Chess Puzzle Ladder: " + solvedCount + "/" +
        PUZZLES.length + " puzzles solved, " + state.score + " points, best streak " +
        state.best + ". Can you reach the top?";
      function done() { shareFeedback.textContent = "Copied — paste it anywhere."; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () {
          shareFeedback.textContent = text;
        });
      } else {
        shareFeedback.textContent = text;
      }
    });

    loadPuzzle(0);
  }
})();
