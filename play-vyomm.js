/* Play Vyomm — a timed game against Vyomm's chess persona.
   Engine: Maia-3-5M (human move prediction, rating-conditioned), ONNX in the
   browser via ONNX Runtime Web. Model + runtime load only on first Play click.
   Maia is AGPL-3.0 — see LICENSE-maia.txt. */
(function () {
  "use strict";

  var FILES = "abcdefgh";
  /* cburnett piece set by Colin M.L. Burnett (see README credits) */
  function pieceSrc(pc) { return "assets/pieces/" + (isWhite(pc) ? "w" : "b") + pc.toUpperCase() + ".svg"; }
  var VALUES = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };

  /* ================= Rules engine ================= */
  function sqName(f, r) { return FILES[f] + (r + 1); }
  function coords(sq) { return { f: FILES.indexOf(sq[0]), r: sq.charCodeAt(1) - 49 }; }
  function onBoard(f, r) { return f >= 0 && f < 8 && r >= 0 && r < 8; }
  function isWhite(pc) { return pc && pc === pc.toUpperCase(); }
  function colorOf(pc) { return isWhite(pc) ? "w" : "b"; }
  function opp(c) { return c === "w" ? "b" : "w"; }

  function startState() {
    var board = {}, back = "RNBQKBNR", f;
    for (f = 0; f < 8; f++) {
      board[sqName(f, 0)] = back[f];
      board[sqName(f, 1)] = "P";
      board[sqName(f, 6)] = "p";
      board[sqName(f, 7)] = back[f].toLowerCase();
    }
    return { board: board, turn: "w", castling: "KQkq", ep: null, half: 0, full: 1 };
  }

  function isAttacked(board, sq, byWhite) {
    var c = coords(sq), f, r, pc, i, df, dr;
    var pawnRank = byWhite ? c.r - 1 : c.r + 1;
    for (i = -1; i <= 1; i += 2) {
      if (onBoard(c.f + i, pawnRank) && board[sqName(c.f + i, pawnRank)] === (byWhite ? "P" : "p")) return true;
    }
    var jumps = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
    for (i = 0; i < 8; i++) {
      f = c.f + jumps[i][0]; r = c.r + jumps[i][1];
      if (onBoard(f, r) && board[sqName(f, r)] === (byWhite ? "N" : "n")) return true;
    }
    for (df = -1; df <= 1; df++) for (dr = -1; dr <= 1; dr++) {
      if (!df && !dr) continue;
      f = c.f + df; r = c.r + dr;
      if (onBoard(f, r) && board[sqName(f, r)] === (byWhite ? "K" : "k")) return true;
    }
    function scan(dirs, types) {
      for (var d = 0; d < dirs.length; d++) {
        f = c.f; r = c.r;
        while (true) {
          f += dirs[d][0]; r += dirs[d][1];
          if (!onBoard(f, r)) break;
          pc = board[sqName(f, r)];
          if (pc) {
            if (isWhite(pc) === byWhite && types.indexOf(pc.toUpperCase()) !== -1) return true;
            break;
          }
        }
      }
      return false;
    }
    return scan([[1,0],[-1,0],[0,1],[0,-1]], "RQ") || scan([[1,1],[1,-1],[-1,1],[-1,-1]], "BQ");
  }

  function kingSquare(board, color) {
    var k = color === "w" ? "K" : "k";
    for (var s in board) if (board[s] === k) return s;
    return null;
  }
  function inCheck(state, color) {
    var ks = kingSquare(state.board, color);
    return ks ? isAttacked(state.board, ks, color !== "w") : false;
  }

  function pseudoMoves(state) {
    var board = state.board, turn = state.turn, white = turn === "w", moves = [];
    function add(from, to, extra) {
      var m = { from: from, to: to, capture: board[to] || null };
      if (extra) for (var k in extra) m[k] = extra[k];
      moves.push(m);
    }
    for (var sq in board) {
      var pc = board[sq];
      if (colorOf(pc) !== turn) continue;
      var type = pc.toUpperCase(), c = coords(sq), i, f, r, dest, occ;
      if (type === "P") {
        var dir = white ? 1 : -1, startRank = white ? 1 : 6, promoRank = white ? 7 : 0;
        function pawnAdd(to) {
          if (coords(to).r === promoRank) {
            ["q", "r", "b", "n"].forEach(function (p) { add(sq, to, { promo: p }); });
          } else add(sq, to);
        }
        if (onBoard(c.f, c.r + dir) && !board[sqName(c.f, c.r + dir)]) {
          pawnAdd(sqName(c.f, c.r + dir));
          if (c.r === startRank && !board[sqName(c.f, c.r + 2 * dir)]) {
            add(sq, sqName(c.f, c.r + 2 * dir), { double: true });
          }
        }
        [-1, 1].forEach(function (d) {
          if (!onBoard(c.f + d, c.r + dir)) return;
          dest = sqName(c.f + d, c.r + dir); occ = board[dest];
          if (occ && colorOf(occ) !== turn) pawnAdd(dest);
          else if (!occ && state.ep === dest) add(sq, dest, { ep: true, capture: white ? "p" : "P" });
        });
      } else if (type === "N" || type === "K") {
        var offs = type === "N"
          ? [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]
          : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
        for (i = 0; i < offs.length; i++) {
          f = c.f + offs[i][0]; r = c.r + offs[i][1];
          if (!onBoard(f, r)) continue;
          dest = sqName(f, r); occ = board[dest];
          if (!occ || colorOf(occ) !== turn) add(sq, dest);
        }
        if (type === "K") addCastling(state, sq, add);
      } else {
        var dirs = [];
        if (type === "R" || type === "Q") dirs = dirs.concat([[1,0],[-1,0],[0,1],[0,-1]]);
        if (type === "B" || type === "Q") dirs = dirs.concat([[1,1],[1,-1],[-1,1],[-1,-1]]);
        dirs.forEach(function (d) {
          f = c.f; r = c.r;
          while (true) {
            f += d[0]; r += d[1];
            if (!onBoard(f, r)) break;
            dest = sqName(f, r); occ = board[dest];
            if (occ && colorOf(occ) === turn) break;
            add(sq, dest);
            if (occ) break;
          }
        });
      }
    }
    return moves;
  }

  function addCastling(state, kingSq, add) {
    var board = state.board, white = state.turn === "w";
    var home = white ? "e1" : "e8";
    if (kingSq !== home || inCheck(state, state.turn)) return;
    var rank = white ? 1 : 8;
    var sides = [
      { right: white ? "K" : "k", rook: "h" + rank, empty: ["f" + rank, "g" + rank], safe: ["f" + rank, "g" + rank], to: "g" + rank, castle: "K" },
      { right: white ? "Q" : "q", rook: "a" + rank, empty: ["d" + rank, "c" + rank, "b" + rank], safe: ["d" + rank, "c" + rank], to: "c" + rank, castle: "Q" }
    ];
    sides.forEach(function (s) {
      if (state.castling.indexOf(s.right) === -1) return;
      if (board[s.rook] !== (white ? "R" : "r")) return;
      for (var i = 0; i < s.empty.length; i++) if (board[s.empty[i]]) return;
      for (var j = 0; j < s.safe.length; j++) if (isAttacked(board, s.safe[j], !white)) return;
      add(kingSq, s.to, { castle: s.castle });
    });
  }

  function applyMove(state, move) {
    var board = {}, s;
    for (s in state.board) board[s] = state.board[s];
    var pc = board[move.from], white = isWhite(pc);
    var captured = move.ep ? board[move.to[0] + move.from[1]] : board[move.to];
    delete board[move.from];
    if (move.ep) delete board[move.to[0] + move.from[1]];
    board[move.to] = move.promo ? (white ? move.promo.toUpperCase() : move.promo) : pc;
    if (move.castle) {
      var rank = white ? 1 : 8;
      if (move.castle === "K") { board["f" + rank] = board["h" + rank]; delete board["h" + rank]; }
      else { board["d" + rank] = board["a" + rank]; delete board["a" + rank]; }
    }
    var castling = state.castling;
    if (pc === "K") castling = castling.replace("K", "").replace("Q", "");
    if (pc === "k") castling = castling.replace("k", "").replace("q", "");
    [["a1", "Q"], ["h1", "K"], ["a8", "q"], ["h8", "k"]].forEach(function (pair) {
      if (move.from === pair[0] || move.to === pair[0]) castling = castling.replace(pair[1], "");
    });
    return {
      board: board,
      turn: opp(state.turn),
      castling: castling,
      ep: move.double ? move.from[0] + (white ? "3" : "6") : null,
      half: (pc.toUpperCase() === "P" || captured) ? 0 : state.half + 1,
      full: state.full + (white ? 0 : 1),
      captured: captured || null
    };
  }

  function legalMoves(state) {
    return pseudoMoves(state).filter(function (m) {
      var next = applyMove(state, m);
      return !inCheck(next, state.turn);
    });
  }

  function positionKey(state) {
    var parts = [];
    for (var r = 7; r >= 0; r--) for (var f = 0; f < 8; f++) parts.push(state.board[sqName(f, r)] || ".");
    return parts.join("") + state.turn + state.castling + (state.ep || "-");
  }

  function insufficientMaterial(board, color) {
    /* Can `color` (or either side if omitted) possibly deliver mate? */
    var minors = 0, bishops = [];
    for (var sq in board) {
      var pc = board[sq];
      if (color && colorOf(pc) !== color) continue;
      var t = pc.toUpperCase();
      if (t === "P" || t === "R" || t === "Q") return false;
      if (t === "N") minors++;
      if (t === "B") { minors++; var c = coords(sq); bishops.push((c.f + c.r) % 2); }
    }
    if (minors <= 1) return true;
    if (!color && bishops.length === minors && bishops.every(function (b) { return b === bishops[0]; })) return true;
    return false;
  }

  function gameStatus(state, historyKeys) {
    var moves = legalMoves(state);
    if (moves.length === 0) {
      return inCheck(state, state.turn)
        ? { over: true, result: state.turn === "w" ? "0-1" : "1-0", reason: "checkmate" }
        : { over: true, result: "1/2-1/2", reason: "stalemate" };
    }
    if (state.half >= 100) return { over: true, result: "1/2-1/2", reason: "fifty-move rule" };
    if (insufficientMaterial(state.board)) return { over: true, result: "1/2-1/2", reason: "insufficient material" };
    if (historyKeys) {
      var key = positionKey(state), count = 0;
      historyKeys.forEach(function (k) { if (k === key) count++; });
      if (count >= 3) return { over: true, result: "1/2-1/2", reason: "threefold repetition" };
    }
    return { over: false, check: inCheck(state, state.turn) };
  }

  function toSAN(state, move, legal) {
    if (move.castle) {
      var base = move.castle === "K" ? "O-O" : "O-O-O";
      var afterC = applyMove(state, move);
      return base + (inCheck(afterC, afterC.turn) ? (legalMoves(afterC).length ? "+" : "#") : "");
    }
    var pc = state.board[move.from], type = pc.toUpperCase(), san = "";
    var isCapture = !!move.capture;
    if (type === "P") {
      san = isCapture ? move.from[0] + "x" + move.to : move.to;
      if (move.promo) san += "=" + move.promo.toUpperCase();
    } else {
      san = type;
      var others = legal.filter(function (m) {
        return m.to === move.to && m.from !== move.from && state.board[m.from] === pc;
      });
      if (others.length) {
        var sameFile = others.some(function (m) { return m.from[0] === move.from[0]; });
        var sameRank = others.some(function (m) { return m.from[1] === move.from[1]; });
        if (!sameFile) san += move.from[0];
        else if (!sameRank) san += move.from[1];
        else san += move.from;
      }
      san += (isCapture ? "x" : "") + move.to;
    }
    var after = applyMove(state, move);
    if (inCheck(after, after.turn)) san += legalMoves(after).length ? "+" : "#";
    return san;
  }

  /* ================= Maia-3 encoding =================
     Per CSSLab/maia3: board mirrored (rank-flip + colour swap) when Black
     moves; tokens [64,12], square a1=0..h8=63, channels white P N B R Q K
     then black. Move vocab 4352: from*64+to, then promotions
     fileFrom,fileTo in a..h, piece q r b n (always rank 7->8, mirrored). */
  var PIECE_CHANNEL = { P: 0, N: 1, B: 2, R: 3, Q: 4, K: 5 };
  function maiaTokens(state) {
    var tokens = new Float32Array(64 * 12), black = state.turn === "b";
    for (var sq in state.board) {
      var pc = state.board[sq], c = coords(sq);
      var r = black ? 7 - c.r : c.r;
      var white = black ? !isWhite(pc) : isWhite(pc);
      tokens[(r * 8 + c.f) * 12 + PIECE_CHANNEL[pc.toUpperCase()] + (white ? 0 : 6)] = 1;
    }
    return tokens;
  }
  function maiaMoveIndex(move, turn) {
    var from = coords(move.from), to = coords(move.to);
    if (turn === "b") { from.r = 7 - from.r; to.r = 7 - to.r; }
    if (move.promo) {
      return 4096 + from.f * 32 + to.f * 4 + "qrbn".indexOf(move.promo);
    }
    return (from.r * 8 + from.f) * 64 + (to.r * 8 + to.f);
  }

  var MAIA = {
    rating: 750,        /* Lichess-scale input; feels ~600-700 Chess.com */
    opponentRating: 900,
    temperature: 1.2,   /* soften policy so games vary, strength dips a touch */
    session: null,
    loading: null
  };

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function loadEngine() {
    if (MAIA.session) return Promise.resolve(MAIA.session);
    if (MAIA.loading) return MAIA.loading;
    var CDN = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/";
    MAIA.loading = loadScript(CDN + "ort.min.js").then(function () {
      var ort = window.ort;
      ort.env.wasm.wasmPaths = CDN;
      ort.env.wasm.numThreads = 1; /* GitHub Pages has no COOP/COEP */
      return ort.InferenceSession.create("assets/maia3-5m.fp16.onnx", {
        graphOptimizationLevel: "basic",
        executionProviders: ["wasm"]
      });
    }).then(function (session) {
      MAIA.session = session;
      return session;
    }).catch(function (err) {
      MAIA.loading = null;
      throw err;
    });
    return MAIA.loading;
  }

  function engineMove(state) {
    var legal = legalMoves(state);
    return loadEngine().then(function (session) {
      var ort = window.ort;
      var feeds = {
        tokens: new ort.Tensor("float32", maiaTokens(state), [1, 64, 12]),
        elo_self: new ort.Tensor("float32", new Float32Array([MAIA.rating]), [1]),
        elo_oppo: new ort.Tensor("float32", new Float32Array([MAIA.opponentRating]), [1])
      };
      return session.run(feeds);
    }).then(function (out) {
      var logits = out.logits_move.data;
      var scored = legal.map(function (m) {
        return { move: m, logit: logits[maiaMoveIndex(m, state.turn)] / MAIA.temperature };
      });
      var max = Math.max.apply(null, scored.map(function (s) { return s.logit; }));
      var total = 0;
      scored.forEach(function (s) { s.w = Math.exp(s.logit - max); total += s.w; });
      var pick = Math.random() * total;
      for (var i = 0; i < scored.length; i++) {
        pick -= scored[i].w;
        if (pick <= 0) return scored[i].move;
      }
      return scored[scored.length - 1].move;
    });
  }

  /* Humanised thinking time (ms): scaled by clock, faster in the opening,
     near-instant in time trouble. rand in [0,1). */
  function thinkingDelay(baseSec, moveCount, clockLeftMs, rand) {
    var ranges = { 60: [400, 1200], 180: [800, 2500], 300: [1000, 3500], 600: [1500, 5000] };
    var r = ranges[baseSec] || [800, 2500];
    var target = r[0] + rand * (r[1] - r[0]);
    if (moveCount < 6) target /= 2;               /* opening: book-ish pace */
    if (clockLeftMs < 10000) target = Math.min(target, clockLeftMs * 0.10);
    return Math.max(40, target);
  }

  /* Node export for rule/encoding tests */
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      startState: startState, legalMoves: legalMoves, applyMove: applyMove,
      gameStatus: gameStatus, toSAN: toSAN, inCheck: inCheck,
      insufficientMaterial: insufficientMaterial, positionKey: positionKey,
      maiaTokens: maiaTokens, maiaMoveIndex: maiaMoveIndex, thinkingDelay: thinkingDelay
    };
    return;
  }

  /* ================= UI ================= */
  var boardEl = document.getElementById("pvBoard");
  if (!boardEl) return;
  var overlayEl = document.getElementById("pvOverlay");
  var overlayTitle = document.getElementById("pvOverlayTitle");
  var overlaySub = document.getElementById("pvOverlaySub");
  var pillEls = Array.prototype.slice.call(document.querySelectorAll(".pv-pill"));
  var colourEls = Array.prototype.slice.call(document.querySelectorAll(".pv-colour-btn"));
  var clockTopEl = document.getElementById("pvClockTop");
  var clockBottomEl = document.getElementById("pvClockBottom");
  var nameTopEl = document.getElementById("pvNameTop");
  var nameBottomEl = document.getElementById("pvNameBottom");
  var capturedTopEl = document.getElementById("pvCapturedTop");
  var capturedBottomEl = document.getElementById("pvCapturedBottom");
  var statusEl = document.getElementById("pvStatus");
  var movesEl = document.getElementById("pvMoves");
  var resignBtn = document.getElementById("pvResign");
  var rematchBtn = document.getElementById("pvRematch");
  var newGameBtn = document.getElementById("pvNewGame");
  var promoEl = document.getElementById("pvPromo");
  var thinkingTopEl = document.getElementById("pvThinkingTop");
  var thinkingBottomEl = document.getElementById("pvThinkingBottom");
  var resultEl = document.getElementById("pvResult");
  var resultTitleEl = document.getElementById("pvResultTitle");
  var resultSubEl = document.getElementById("pvResultSub");
  var resultRematchBtn = document.getElementById("pvResultRematch");
  var resultViewBtn = document.getElementById("pvResultView");
  var pvConfettiEl = document.getElementById("pvConfetti");
  var pvReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var TIME_CONTROLS = {
    "1": { base: 60, label: "1 min" },
    "3": { base: 180, label: "3 min" },
    "5": { base: 300, label: "5 min" },
    "10": { base: 600, label: "10 min" }
  };

  var game = null;         /* active game object or null (overlay showing) */
  var resignArmTimer = null;
  var chosenColour = "w";  /* w | b | random */
  var gameSeq = 0;

  function previewState() { return startState(); }

  function renderBoard(state, opts) {
    opts = opts || {};
    var orientation = opts.orientation || "w";
    var targets = {};
    if (opts.selected && game) {
      legalMoves(state).forEach(function (m) {
        if (m.from === opts.selected) targets[m.to] = m;
      });
    }
    var restoreFocus = boardControls.beforeRender(boardEl);
    boardEl.innerHTML = "";
    var ranks = orientation === "w" ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
    var files = orientation === "w" ? [0,1,2,3,4,5,6,7] : [7,6,5,4,3,2,1,0];
    var checkSq = inCheck(state, state.turn) ? kingSquare(state.board, state.turn) : null;
    ranks.forEach(function (rank) {
      files.forEach(function (file) {
        var sq = sqName(file, rank);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sq " + ((file + rank) % 2 === 1 ? "sq-light" : "sq-dark");
        btn.dataset.square = sq;
        if (opts.selected === sq) btn.classList.add("is-selected");
        if (targets[sq]) btn.classList.add(state.board[sq] || targets[sq].ep ? "is-target-capture" : "is-target");
        if (opts.lastMove && (opts.lastMove.from === sq || opts.lastMove.to === sq)) btn.classList.add("is-last");
        if (checkSq === sq) btn.classList.add("is-check");
        var piece = state.board[sq];
        btn.setAttribute("aria-label", boardControls.label(sq, piece, btn));
        if (piece) {
          var img = document.createElement("img");
          img.className = "piece-img";
          img.src = pieceSrc(piece);
          img.alt = ""; img.draggable = false;
          btn.appendChild(img);
        }
        if (file === files[0]) {
          var rc = document.createElement("span");
          rc.className = "sq-coord sq-coord-rank"; rc.textContent = rank + 1;
          btn.appendChild(rc);
        }
        if (rank === ranks[7]) {
          var fc = document.createElement("span");
          fc.className = "sq-coord sq-coord-file"; fc.textContent = FILES[file];
          btn.appendChild(fc);
        }
        btn.addEventListener("click", function () { onSquare(sq); });
        boardEl.appendChild(btn);
      });
    });
    restoreFocus();
  }

  function capturedBy(state, color) {
    /* pieces of the opponent missing from the board, strongest first */
    var start = { P: 8, N: 2, B: 2, R: 2, Q: 1 }, present = { P: 0, N: 0, B: 0, R: 0, Q: 0 };
    for (var sq in state.board) {
      var pc = state.board[sq];
      if (colorOf(pc) !== color && pc.toUpperCase() !== "K") present[pc.toUpperCase()]++;
    }
    /* promotions can inflate counts; clamp at zero missing */
    var out = [];
    ["Q", "R", "B", "N", "P"].forEach(function (t) {
      for (var i = 0; i < Math.max(0, start[t] - present[t]); i++) out.push(t);
    });
    return out;
  }
  function materialDiff(state) {
    var diff = 0;
    for (var sq in state.board) {
      var pc = state.board[sq];
      diff += (isWhite(pc) ? 1 : -1) * VALUES[pc.toUpperCase()];
    }
    return diff;
  }
  function capturedHTML(state, color) {
    var pieces = capturedBy(state, color);
    var glyphs = pieces.map(function (t) {
      return '<img class="pv-captured-piece" src="assets/pieces/' + (color === "w" ? "b" : "w") + t + '.svg" alt="" draggable="false">';
    }).join("");
    var diff = materialDiff(state);
    var mine = color === "w" ? diff : -diff;
    return glyphs + (mine > 0 ? ' <span class="pv-material">+' + mine + "</span>" : "");
  }

  function fmtClock(ms) {
    if (ms < 0) ms = 0;
    var totalSec = ms / 1000;
    if (totalSec < 20) return totalSec.toFixed(1);
    var m = Math.floor(totalSec / 60), s = Math.floor(totalSec % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function renderPanel() {
    if (!game) return;
    var top = opp(game.playerColour), bottom = game.playerColour;
    nameTopEl.textContent = top === game.playerColour ? "You" : "Vyomm";
    nameBottomEl.textContent = bottom === game.playerColour ? "You" : "Vyomm";
    if (thinkingTopEl) thinkingTopEl.hidden = !(game.thinking && top !== game.playerColour);
    if (thinkingBottomEl) thinkingBottomEl.hidden = !(game.thinking && bottom !== game.playerColour);
    clockTopEl.textContent = fmtClock(game.clocks[top]);
    clockBottomEl.textContent = fmtClock(game.clocks[bottom]);
    clockTopEl.classList.toggle("is-active", !game.over && game.state.turn === top);
    clockBottomEl.classList.toggle("is-active", !game.over && game.state.turn === bottom);
    clockTopEl.classList.toggle("is-low", game.clocks[top] < 20000);
    clockBottomEl.classList.toggle("is-low", game.clocks[bottom] < 20000);
    capturedTopEl.innerHTML = capturedHTML(game.state, top);
    capturedBottomEl.innerHTML = capturedHTML(game.state, bottom);
    var html = "";
    for (var i = 0; i < game.sans.length; i += 2) {
      html += '<span class="pv-move-num">' + (i / 2 + 1) + ".</span> " +
        '<span>' + game.sans[i] + "</span> " +
        (game.sans[i + 1] ? "<span>" + game.sans[i + 1] + "</span> " : "");
    }
    movesEl.innerHTML = html || '<span class="pv-moves-empty">Moves will appear here.</span>';
    movesEl.scrollTop = movesEl.scrollHeight;
  }

  function setStatus(text, kind) {
    statusEl.textContent = text;
    statusEl.className = "pv-status" + (kind ? " is-" + kind : "");
  }

  function showOverlay(title, sub, showPills) {
    overlayTitle.textContent = title;
    overlaySub.textContent = sub;
    overlayEl.hidden = false;
    boardEl.inert = true;
    boardEl.classList.add("is-blurred");
    pillEls.forEach(function (p) { p.disabled = !showPills; p.hidden = !showPills; });
    colourEls.forEach(function (b) { b.hidden = !showPills; });
  }
  function hideOverlay() {
    overlayEl.hidden = true;
    boardEl.inert = false;
    boardEl.classList.remove("is-blurred");
  }

  function pvCelebrate() {
    if (pvReducedMotion || !pvConfettiEl) return;
    pvConfettiEl.innerHTML = "";
    var colours = ["#0f5e5c", "#c4a25c", "#7fb5ad", "#f0e6d2", "#9fd3cd"];
    for (var i = 0; i < 36; i++) {
      var bit = document.createElement("span");
      bit.style.left = (Math.random() * 96) + "%";
      bit.style.background = colours[i % colours.length];
      bit.style.animationDelay = (Math.random() * 0.35) + "s";
      bit.style.transform = "rotate(" + Math.round(Math.random() * 180) + "deg)";
      pvConfettiEl.appendChild(bit);
    }
    setTimeout(function () { pvConfettiEl.innerHTML = ""; }, 2400);
  }
  function showResultOverlay(headline, detail, playerWon) {
    if (!resultEl) return;
    resultTitleEl.textContent = headline;
    resultSubEl.textContent = detail || "";
    resultEl.hidden = false;
    boardEl.inert = true;
    if (playerWon) pvCelebrate();
  }
  function hideResultOverlay() {
    if (resultEl) resultEl.hidden = true;
    boardEl.inert = false;
    if (pvConfettiEl) pvConfettiEl.innerHTML = "";
  }

  function endGame(result, reason) {
    if (!game || game.over) return;
    game.over = true;
    game.thinking = false;
    clearTimeout(resignArmTimer);
    clearInterval(game.timer);
    var playerWon = (result === "1-0" && game.playerColour === "w") ||
                    (result === "0-1" && game.playerColour === "b");
    var draw = result === "1/2-1/2";
    var headline = draw ? "Honours even 🤝" : playerWon ? "You beat Vyomm! 🏆" : "Vyomm wins this one";
    var detail = {
      "checkmate": draw ? "" : playerWon ? "Checkmate. Beautifully done." : "Checkmate. He got you this time.",
      "stalemate": "Stalemate — no legal moves.",
      "resignation": playerWon ? "Vyomm resigned. A win is a win." : "You resigned. No shame in that.",
      "timeout": playerWon ? "Vyomm ran out of time." : "Flagged — your clock hit zero.",
      "timeout-draw": "Time out, but no mating material — drawn.",
      "fifty-move rule": "Drawn by the fifty-move rule.",
      "insufficient material": "Drawn — neither side can mate.",
      "threefold repetition": "Drawn by repetition."
    }[reason] || "";
    setStatus(headline + (detail ? " " + detail : ""), draw ? "" : playerWon ? "good" : "bad");
    resignBtn.hidden = true;
    rematchBtn.hidden = false;
    newGameBtn.hidden = false;
    renderBoard(game.state, { orientation: game.playerColour, lastMove: game.lastMove });
    renderPanel();
    showResultOverlay(headline, detail, playerWon && !draw);
  }

  function afterMove() {
    var status = gameStatus(game.state, game.historyKeys);
    renderBoard(game.state, { orientation: game.playerColour, lastMove: game.lastMove });
    renderPanel();
    if (status.over) { endGame(status.result, status.reason); return; }
    if (game.state.turn !== game.playerColour) {
      setStatus("Vyomm is thinking…");
      scheduleEngineMove();
    } else {
      setStatus(status.check ? "Check — your move." : "Your move.");
    }
  }

  function makeMove(move) {
    var legal = legalMoves(game.state);
    var san = toSAN(game.state, move, legal);
    game.state = applyMove(game.state, move);
    game.sans.push(san);
    game.lastMove = move;
    game.selected = null;
    game.historyKeys.push(positionKey(game.state));
    game.lastTick = performance.now();
    afterMove();
  }

  function scheduleEngineMove() {
    var id = game.id, state = game.state;
    var started = performance.now();
    /* Target thinking time decided up front so inference overlaps the
       delay instead of adding to it; the persona spends its own clock. */
    var target = thinkingDelay(game.tc.base, game.sans.length,
      game.clocks[game.state.turn], Math.random());
    game.thinking = true;
    renderPanel();
    engineMove(state).then(function (move) {
      if (!game || game.id !== id || game.over) return;
      var wait = Math.max(0, target - (performance.now() - started));
      setTimeout(function () {
        if (!game || game.id !== id || game.over) return;
        game.thinking = false;
        makeMove(move);
      }, wait);
    }).catch(function () {
      if (!game || game.id !== id || game.over) return;
      game.thinking = false;
      game.over = true;
      clearInterval(game.timer);
      renderPanel();
      setStatus("Vyomm couldn't sit down — the engine failed to load. Check your connection and try a new game.", "bad");
      resignBtn.hidden = true;
      newGameBtn.hidden = false;
    });
  }

  function tickClock() {
    if (!game || game.over) return;
    var now = performance.now();
    var turn = game.state.turn;
    game.clocks[turn] -= now - game.lastTick;
    game.lastTick = now;
    if (game.clocks[turn] <= 0) {
      game.clocks[turn] = 0;
      renderPanel();
      if (insufficientMaterial(game.state.board, opp(turn))) {
        endGame("1/2-1/2", "timeout-draw");
      } else {
        endGame(turn === "w" ? "0-1" : "1-0", "timeout");
      }
      return;
    }
    renderPanel();
  }

  function startGame(tcKey, playerColour) {
    var tc = TIME_CONTROLS[tcKey];
    game = {
      id: ++gameSeq,
      tc: tc, tcKey: tcKey,
      playerColour: playerColour,
      state: startState(),
      clocks: { w: tc.base * 1000, b: tc.base * 1000 },
      sans: [], historyKeys: [], lastMove: null, selected: null,
      over: false, thinking: false, lastTick: performance.now(), timer: null
    };
    game.historyKeys.push(positionKey(game.state));
    hideOverlay();
    hideResultOverlay();
    promoEl.hidden = true;
    resignBtn.hidden = false;
    resignBtn.textContent = "Resign";
    resignBtn.dataset.armed = "";
    clearTimeout(resignArmTimer);
    rematchBtn.hidden = true;
    newGameBtn.hidden = true;
    renderBoard(game.state, { orientation: playerColour });
    renderPanel();
    game.timer = setInterval(tickClock, 100);
    if (playerColour === "b") {
      setStatus("Vyomm plays White. He's thinking…");
      scheduleEngineMove();
    } else {
      setStatus("Your move — good luck. He blunders, promise.");
    }
  }

  function beginWithLoading(tcKey, playerColour) {
    if (MAIA.session) { startGame(tcKey, playerColour); return; }
    showOverlay("Vyomm is sitting down…", "Loading his chess brain — a few seconds, once only.", false);
    loadEngine().then(function () {
      startGame(tcKey, playerColour);
    }).catch(function () {
      showOverlay("He couldn't make it to the board", "The engine failed to load. Check your connection and pick a time to try again.", true);
    });
  }

  function onSquare(sq) {
    if (!game || game.over || !promoEl.hidden) return;
    if (game.state.turn !== game.playerColour) return;
    var piece = game.state.board[sq];
    if (game.selected) {
      var candidates = legalMoves(game.state).filter(function (m) {
        return m.from === game.selected && m.to === sq;
      });
      if (candidates.length) {
        if (candidates[0].promo) { showPromo(candidates); return; }
        makeMove(candidates[0]);
        return;
      }
    }
    if (piece && colorOf(piece) === game.playerColour) {
      game.selected = game.selected === sq ? null : sq;
    } else {
      game.selected = null;
    }
    renderBoard(game.state, { orientation: game.playerColour, lastMove: game.lastMove, selected: game.selected });
  }

  function showPromo(candidates) {
    promoEl.innerHTML = "";
    var label = document.createElement("span");
    label.textContent = "Promote to";
    promoEl.appendChild(label);
    ["q", "r", "b", "n"].forEach(function (p) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pv-promo-btn";
      var pimg = document.createElement("img");
      pimg.className = "pv-promo-piece";
      pimg.src = "assets/pieces/" + game.playerColour + p.toUpperCase() + ".svg";
      pimg.alt = ""; pimg.draggable = false;
      btn.appendChild(pimg);
      btn.setAttribute("aria-label", "Promote to " + p);
      btn.addEventListener("click", function () {
        promoEl.hidden = true;
        var move = candidates.filter(function (m) { return m.promo === p; })[0];
        if (move) makeMove(move);
      });
      promoEl.appendChild(btn);
    });
    promoEl.hidden = false;
  }

  pillEls.forEach(function (pill) {
    pill.addEventListener("click", function () {
      var colour = chosenColour === "random" ? (Math.random() < 0.5 ? "w" : "b") : chosenColour;
      beginWithLoading(pill.dataset.tc, colour);
    });
  });
  colourEls.forEach(function (btn) {
    btn.addEventListener("click", function () {
      chosenColour = btn.dataset.colour;
      colourEls.forEach(function (b) {
        b.classList.toggle("is-active", b === btn);
        b.setAttribute("aria-pressed", String(b === btn));
      });
    });
  });
  resignBtn.addEventListener("click", function () {
    if (!game || game.over) return;
    if (!resignBtn.dataset.armed) {
      resignBtn.dataset.armed = "1";
      resignBtn.textContent = "Sure? Tap again";
      clearTimeout(resignArmTimer);
      resignArmTimer = setTimeout(function () {
        resignBtn.dataset.armed = "";
        if (game && !game.over) resignBtn.textContent = "Resign";
      }, 3000);
      return;
    }
    endGame(game.playerColour === "w" ? "0-1" : "1-0", "resignation");
  });
  rematchBtn.addEventListener("click", function () {
    if (!game) return;
    beginWithLoading(game.tcKey, opp(game.playerColour));
  });
  newGameBtn.addEventListener("click", function () {
    if (game) clearInterval(game.timer);
    game = null;
    resignBtn.hidden = true;
    rematchBtn.hidden = true;
    newGameBtn.hidden = true;
    promoEl.hidden = true;
    hideResultOverlay();
    if (thinkingTopEl) thinkingTopEl.hidden = true;
    if (thinkingBottomEl) thinkingBottomEl.hidden = true;
    movesEl.innerHTML = '<span class="pv-moves-empty">Moves will appear here.</span>';
    setStatus("");
    renderBoard(previewState(), {});
    showOverlay("Do you fancy a game?", "Play Vyomm — my moves, my level, my blunders included. Pick a clock:", true);
  });

  if (resultRematchBtn) resultRematchBtn.addEventListener("click", function () {
    hideResultOverlay();
    rematchBtn.click();
  });
  if (resultViewBtn) resultViewBtn.addEventListener("click", hideResultOverlay);

  /* Initial blurred preview */
  renderBoard(previewState(), {});
  showOverlay("Do you fancy a game?", "Play Vyomm — my moves, my level, my blunders included. Pick a clock:", true);
})();
