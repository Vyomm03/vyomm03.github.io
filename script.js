/* Vyomm Mehta — personal site. Vanilla JS, no dependencies. */
(function () {
  "use strict";
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

  /* ---------- Avatar v3: gaze frames, blink, lip-sync ----------
     REVERT SWITCH: set AVATAR_V3 = false to restore the previous
     still-avatar behaviour instantly (no frames, no blink, no lip-sync;
     intro audio still plays). Flip + redeploy script.js only.

     Fix round (24 Dec): discrete gaze zones with a large centre
     deadzone and hysteresis. Exactly one frame is fully opaque at
     rest — no partial-opacity double-exposure (that read as blur),
     no container transform (that read as shake), no idle look-around.
     Zone changes crossfade in ~110ms. Touch: static centre + blink. */
  var AVATAR_V3 = true;
  var hero = document.getElementById("hero");
  var avatar = document.getElementById("heroAvatar");
  var avatarFrames = {};
  var avatarSpeaking = false;
  var avatarSetSpeaking = function () {};
  if (AVATAR_V3 && hero && avatar && !reducedMotion) {
    var FRAME_NAMES = ["left", "right", "up", "down", "blink",
                       "mouth-small", "mouth-wide", "mouth-smile"];
    FRAME_NAMES.forEach(function (name) {
      var img = new Image();
      img.className = "avatar-frame";
      img.alt = "";
      img.decoding = "async";
      if (img.decode) img.decode().catch(function () {});
      img.src = "assets/avatar-" + name + ".jpg";
      avatar.appendChild(img);
      avatarFrames[name] = img;
    });

    /* Show exactly one overlay frame (or none = centre base image).
       Opacity is only ever 0 or 1; the 110ms CSS transition on
       .avatar-frame provides the brief crossfade during a swap. */
    var currentFrame = null;
    function showFrame(name) {
      if (name === currentFrame) return;
      FRAME_NAMES.forEach(function (n) {
        avatarFrames[n].style.opacity = n === name ? "1" : "0";
      });
      currentFrame = name;
    }

    /* Gaze follows the cursor relative to the avatar's FACE.
       Face sits at ~50% width / ~37% height of the avatar box
       (frames padded so elbows clear the CSS feather). Small
       deadzone around the face = looking at the visitor; beyond
       it, dominant axis picks the frame, with hysteresis on the
       deadzone edge. Cursor anywhere left of his face -> looks
       left, right -> right, above -> up, below -> down.
       Frame check (24 Dec): avatar-left.jpg eyes point screen-left,
       avatar-right.jpg screen-right — not mirrored, no swap. */
    var FACE_X = 0.50, FACE_Y = 0.37;
    var DEAD_ENTER = 110, DEAD_EXIT = 70; /* px from face centre */
    var gazeZone = "centre";
    function zoneFor(dx, dy, current) {
      var dist = Math.sqrt(dx * dx + dy * dy);
      var limit = current === "centre" ? DEAD_ENTER : DEAD_EXIT;
      if (dist < limit) return "centre";
      if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? "left" : "right";
      return dy < 0 ? "up" : "down";
    }
    /* Cache avatar rect; refresh on resize/scroll only (no layout
       read per pointermove = less lag). */
    var avatarRect = null;
    function refreshRect() { avatarRect = avatar.getBoundingClientRect(); }
    refreshRect();
    window.addEventListener("resize", refreshRect, { passive: true });
    window.addEventListener("scroll", refreshRect, { passive: true });
    var pendingMove = null, moveRaf = null;
    function applyMove() {
      moveRaf = null;
      if (!pendingMove || avatarSpeaking || !avatarRect) return;
      var faceX = avatarRect.left + avatarRect.width * FACE_X;
      var faceY = avatarRect.top + avatarRect.height * FACE_Y;
      var zone = zoneFor(pendingMove.x - faceX, pendingMove.y - faceY, gazeZone);
      if (zone !== gazeZone) {
        gazeZone = zone;
        if (!blinking) showFrame(zone === "centre" ? null : zone);
      }
    }
    function onPointerMove(e) {
      if (avatarSpeaking || e.pointerType === "touch") return;
      pendingMove = { x: e.clientX, y: e.clientY };
      if (!moveRaf) moveRaf = requestAnimationFrame(applyMove);
    }
    /* Listen on the whole window so gaze follows even when the
       cursor is over the headline, left of his face. */
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", function () {
      gazeZone = "centre";
      if (!avatarSpeaking && !blinking) showFrame(null);
    });

    /* Blink: both eyes, ~160ms, every 4.5–5.5s. Clean swap over
       whatever gaze frame is showing, then back to it. */
    var blinking = false;
    (function scheduleBlink() {
      setTimeout(function () {
        if (!document.hidden && !avatarSpeaking) {
          blinking = true;
          showFrame("blink");
          setTimeout(function () {
            blinking = false;
            if (!avatarSpeaking) {
              showFrame(gazeZone === "centre" ? null : gazeZone);
            }
          }, 160);
        }
        scheduleBlink();
      }, 4500 + Math.random() * 1000);
    })();

    /* Lip-sync: discrete mouth-frame swaps (never partial opacity),
       driven by intro audio amplitude + viseme windows from the
       recording's word timings (seconds, cleaned intro.mp3).
       Minimum hold 110ms per shape so it never flickers. */
    var SMILE_WINDOWS = [[0, 0.9], [9.05, 10.15], [14.45, 15.55]];
    var WIDE_WINDOWS = [[7.45, 8.25], [12.15, 12.95], [13.65, 14.35]];
    function inWindows(windows, t) {
      for (var i = 0; i < windows.length; i++) {
        if (t >= windows[i][0] && t <= windows[i][1]) return true;
      }
      return false;
    }
    var audioCtx = null, analyser = null, lipRaf = null, smoothAmp = 0;
    var mouthFrame = null, mouthSince = 0;
    avatarSetSpeaking = function (on, audioEl) {
      avatarSpeaking = on;
      if (!on) {
        mouthFrame = null;
        showFrame(gazeZone === "centre" ? null : gazeZone);
        if (lipRaf) { cancelAnimationFrame(lipRaf); lipRaf = null; }
        return;
      }
      gazeZone = "centre";
      showFrame(null);
      try {
        if (!audioCtx && audioEl && (window.AudioContext || window.webkitAudioContext)) {
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          var source = audioCtx.createMediaElementSource(audioEl);
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser); analyser.connect(audioCtx.destination);
        }
        if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
      } catch (e) { analyser = null; }
      var data = new Uint8Array(256);
      (function lipLoop() {
        if (!avatarSpeaking) return;
        var amp = 0;
        if (analyser) {
          analyser.getByteTimeDomainData(data);
          var sum = 0;
          for (var i = 0; i < data.length; i++) { var v = (data[i] - 128) / 128; sum += v * v; }
          amp = Math.sqrt(sum / data.length);
        }
        smoothAmp += (amp - smoothAmp) * 0.5;
        var t = audioEl ? audioEl.currentTime : 0;
        var want = null; /* null = closed/centre */
        if (smoothAmp > 0.02) {
          want = "mouth-small";
          if (inWindows(SMILE_WINDOWS, t)) want = "mouth-smile";
          else if (inWindows(WIDE_WINDOWS, t) && smoothAmp > 0.035) want = "mouth-wide";
          else if (smoothAmp > 0.12) want = "mouth-wide";
        }
        var now = performance.now();
        if (want !== mouthFrame && now - mouthSince >= 110) {
          mouthFrame = want;
          mouthSince = now;
          showFrame(want);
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
     10 puzzles, White to move, increasing difficulty.
     Each puzzle: placement {square: piece} (uppercase = White),
     solutions = list of accepted lines, moves in UCI (e2e4),
     alternating White / Black. Opponent replies auto-play. */
  var GLYPH = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" };
  var PUZZLES = [
    { title: "Puzzle 1 · ~800 — The back rank", hint: "The king's own pawns are his prison. One rook move ends it.",
      placement: { g1: "K", e1: "R", f2: "P", g2: "P", h2: "P", g8: "k", f7: "p", g7: "p", h7: "p" },
      solutions: [["e1e8"]] },
    { title: "Puzzle 2 · ~950 — Find the move I missed", hint: "I grabbed material here. Instead, one rook move ends the game immediately — the king is boxed in by his own pieces.",
      placement: { d1: "R", c1: "K", h2: "P", b2: "P", a2: "P", g3: "P", e3: "P", c3: "P", f4: "b", g5: "R", h7: "p", f7: "p", e7: "r", c7: "p", b7: "p", a7: "p", e8: "k", d8: "r" },
      solutions: [["g5g8"]],
      personal: { badge: "From my games",
        story: "From my game against ABOALHADI99 on 20 December 2026. I played Rxd1+ and won material — but Rg1 was checkmate on the spot. Lesson: when a king is boxed in by his own pieces, check the back rank before grabbing material. (Board flipped — you are playing my pieces.)",
        link: "https://www.chess.com/game/live/190225131946" } },
    { title: "Puzzle 3 · ~1000 — The scholar's mate", hint: "f7 is defended only by the king. Who protects your queen if she takes it?",
      placement: { g1: "K", h5: "Q", c4: "B", e4: "P", f2: "P", g2: "P", h2: "P",
                   e8: "k", d8: "q", c5: "b", e5: "p", f7: "p", g7: "p", h7: "p" },
      solutions: [["h5f7"]] },
    { title: "Puzzle 4 · ~1100 — The knight fork", hint: "One knight move attacks the king and the queen at the same time.",
      placement: { g1: "K", d5: "N", h6: "B", f2: "P", g2: "P", h2: "P",
                   g8: "k", c8: "q", a7: "p", f7: "p", g7: "p", h7: "p" },
      solutions: [["d5e7", "g8h8", "e7c8"]] },
    { title: "Puzzle 5 · ~1200 — The discovered attack", hint: "Your knight is standing in your rook's way. Move it somewhere it also attacks the queen.",
      placement: { g1: "K", e1: "R", e5: "N", f2: "P", g2: "P", h2: "P",
                   e8: "k", d8: "q", c8: "b", a7: "p", d7: "p", f7: "p", g7: "p", h7: "p" },
      solutions: [["e5c6", "e8f8", "c6d8"]] },
    { title: "Puzzle 6 · ~1300 — I found this. Can you?", hint: "Sacrifice the rook to decoy the king onto g8 — then your bishop takes the long diagonal and the knight on c8 is trapped.",
      placement: { g8: "r", c8: "n", h7: "p", f7: "k", f6: "p", d6: "b", b6: "p", c5: "p", c4: "P", a4: "p", g3: "R", f3: "p", a3: "P", h2: "P", f2: "P", g1: "K", f1: "B", b1: "R" },
      solutions: [["g3g8", "f7g8", "f1h3"]],
      personal: { badge: "From my games",
        story: "From my game against alfares90 on 12 December 2026 — this one I found. Rxg8! decoys the king onto g8, and Bh3 then skewers along the diagonal: the knight on c8 cannot escape, and Rxb6 follows. Lesson: a decoy is only as good as the line it opens.",
        link: "https://www.chess.com/game/live/189405717470" } },
    { title: "Puzzle 7 · ~1400 — The rook sacrifice", hint: "Mate in two. Offer the rook on e8 — or the queen. Either decoy works.",
      placement: { g1: "K", a4: "Q", e1: "R", f2: "P", g2: "P", h2: "P",
                   g8: "k", f8: "r", a7: "p", b7: "p", f7: "p", g7: "p", h7: "p" },
      solutions: [["e1e8", "f8e8", "a4e8"], ["a4e8", "f8e8", "e1e8"]] },
    { title: "Puzzle 8 · ~1500 — The smothered mate", hint: "Mate in two. Sacrifice the queen on g8 and let the knight finish a king smothered by his own pieces.",
      placement: { g1: "K", b3: "Q", h6: "N", f2: "P", g2: "P", h2: "P",
                   h8: "k", f8: "r", a7: "p", g7: "p", h7: "p" },
      solutions: [["b3g8", "f8g8", "h6f7"]] },
    { title: "Puzzle 9 · ~1550 — Find the move I missed", hint: "One queen capture wins a rook: take the pawn, and if the rook recaptures on d5, your queen takes it. I played something far worse.",
      placement: { g1: "K", f1: "R", h2: "P", f2: "P", c2: "P", g3: "P", a3: "P", g4: "p", e4: "p", h5: "p", f5: "r", d5: "R", c5: "p", b5: "p", h6: "r", d6: "Q", a6: "p", g7: "k", f7: "p", d7: "P", d8: "q" },
      solutions: [["d6c5", "f5d5", "c5d5"]],
      personal: { badge: "From my games",
        story: "From my game against StayStoicAndHappy on 20 December 2026. I played Qe2 and went from winning to losing in one move. Qxc4! was there: the capture also attacks the rook, and after Rxd4, Qxd4 wins it. Lesson: a capture that creates a second threat is the hardest move to answer. (Board flipped — you are playing my pieces.)",
        link: "https://www.chess.com/game/live/190207287870" } },
    { title: "Puzzle 10 · ~1750 — Boden's mate", hint: "Mate in two. A queen sacrifice on c6 opens the diagonal your bishop has been dreaming about.",
      placement: { g1: "K", d5: "Q", c4: "B", f4: "B", d1: "R", e4: "P", f2: "P", g2: "P", h2: "P",
                   c8: "k", d8: "r", a7: "p", b7: "p", c6: "p", e7: "p" },
      solutions: [["d5c6", "b7c6", "c4a6"]] }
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
    var state = {
      idx: 0, placement: {}, step: 0, candidates: [], selected: null,
      solved: {}, score: 0, streak: 0, flawed: false, finished: false, busy: false,
      best: parseInt(localStorage.getItem("vyomm-ladder-best") || "0", 10) || 0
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

    function render(lastMove, hintSquare) {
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
          var piece = state.placement[sq];
          var label = sq + (piece ? ", " + (piece === piece.toUpperCase() ? "white " : "black ") + piece.toUpperCase() : ", empty");
          btn.setAttribute("aria-label", label);
          if (piece) {
            var span = document.createElement("span");
            span.className = piece === piece.toUpperCase() ? "piece-w" : "piece-b";
            span.textContent = GLYPH[piece.toUpperCase()];
            btn.appendChild(span);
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
            localStorage.setItem("vyomm-ladder-best", String(state.best));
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
        setMessage("Not that one — try again.", "bad");
        boardEl.classList.remove("shake", "is-wrong");
        void boardEl.offsetWidth;
        boardEl.classList.add("shake", "is-wrong");
        render(null, null);
        updatePanel();
        return;
      }
      state.candidates = matching;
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
