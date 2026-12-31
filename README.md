# Vyomm Mehta — Personal Website

Static, GitHub-Pages-ready personal site. Vanilla HTML/CSS/JS, no build step,
with local fonts and relative site links. Serve over HTTP for Play Vyomm.
Starting a game loads ONNX Runtime from jsDelivr and the local Maia model.
Video thumbnails load from YouTube.

Built 24 December 2026 from `personal-website-blueprint-v2.md` (all decisions
locked: recruiters first; ivory + ink + deep teal; elegant desk avatar;
launch with 3 case studies; Puzzle Ladder; email + LinkedIn public, mobile
number only inside the downloadable CV PDF).

## Structure

```
website/
├── index.html                  Homepage (hero, proof, timeline, cases,
│                               skills, writing, automation, chess, contact)
├── styles.css
├── theme.js                    Shared appearance settings and pre-paint theme
├── board-controls.js           Keyboard controls and square labels
├── play-vyomm.js               Chess game, clocks and Maia integration
├── script.js                   Nav, reveal, count-up, filters, avatar gaze,
│                               intro audio/TTS, Puzzle Ladder
├── case-studies/
│   ├── ias-32-options-over-minority-shares.html
│   ├── reverse-acquisition.html
│   └── ifrs-15-service-concession.html
├── writing/
│   └── index.html              Aurelia archive page
└── assets/
    ├── avatar.jpg              Approved desk avatar (hero)
    ├── display-picture.jpg     Approved DP (nav, contact, OG image)
    ├── Vyomm-Mehta-CV.pdf      Downloadable CV
    ├── pieces/                 cburnett chess pieces (12 SVGs, see Credits)
    └── intro.mp3               Recorded introduction
```

## Preview locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Validation

Run these commands in a Python virtual environment from the repository root.

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/smoke.py
```

The test starts a temporary loopback server. It checks all five pages,
appearance preferences, responsive layout, keyboard play, reset timing,
a simulated inference error and the homepage with JavaScript disabled.
See [the audit notes](docs/accessibility-audit.md) for manual checks.

## Content and assets

The hero uses a still image. The Intro button plays the bundled MP3 and
falls back to speech synthesis when the recording is unavailable.

- **Automation screenshots** — project cards use designed abstract tiles
  (initials + pattern) where screenshots will go. Drop real screenshots
  into `assets/` and replace each `.project-tile` div with an `<img>`.
- **Chess Puzzle Ladder** — all 10 puzzles are from Vyomm's own Chess.com
  rapid games (username vyommmehta), mined with offline Stockfish analysis
  of the public-API PGN archives and verified for a unique best move
  (MultiPV, depth 16–18). Mix of "Find the move I missed" and
  "I found this — can you?"; rated 300–1600 ELO by puzzle difficulty,
  White to move (board flipped where Vyomm was Black).
- **More case studies** — launch has the existing 3. Add each new one as
  a card in `index.html` + a detail page in `case-studies/`, after
  anonymisation and Vyomm's review. Nothing publishes without his review.
- **Writing full text** — per the 24 Dec decision, Aurelia episodes run
  in full on both LinkedIn and the site for at least Season 1 (ideally
  1.5 seasons) to earn the audience natively; only then add a
  bonus-material call-to-action to the site. The writing cards currently
  summarise and link to LinkedIn; add episode pages under `writing/` as
  each episode is approved and posted.
- **Domain** — free GitHub Pages first; `vyommmehta.com` later.

## Content rules baked in

- No mobile number or date of birth anywhere in HTML — mobile lives only
  inside `assets/Vyomm-Mehta-CV.pdf`.
- No Instagram anywhere. Borivali Derasar Yatra is one quiet footer link.
- Trading bot is framed as an engineering story; no return claims.
- Case-study figures are labelled illustrative; client names never appear.
- Motion is restrained (reveal, count-up, shrink header, soft expansion);
  no scroll-jacking/snap/marquee/bounce; `prefers-reduced-motion` respected.

## Branches (25 Dec 2026)

- `main` = live launch site: still-photo hero (`AVATAR_V3 = false` in
  script.js; intro button + clean audio stay). Commit 5a725af.
- `avatar-dev` = avatar v3 work preserved exactly as live on 24 Dec
  (8-direction gaze, blink, viseme lip-sync), branched from aebe9a8.
  Continue refining there; when ready, open PR avatar-dev → main
  (flip AVATAR_V3 back to true) and merge to go live.

## Credits

- **Chess pieces** (`assets/pieces/`, used on the Puzzle Ladder and Play
  Vyomm boards) — the "cburnett" set by Colin M.L. Burnett, taken from the
  copy distributed by lichess (github.com/lichess-org/lila,
  `public/piece/cburnett`). The author offers the artwork under a choice of
  licences (GFDL, CC BY-SA 3.0, GPL v2+, 3-clause BSD); this site uses it
  under the 3-clause BSD licence — full text in `assets/pieces/LICENSE.txt`.
  Artwork unmodified.
- **Play Vyomm engine** — Maia (CSSLab), AGPL-3.0; see `LICENSE-maia.txt`.
