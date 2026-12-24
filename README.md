# Vyomm Mehta — Personal Website

Static, GitHub-Pages-ready personal site. Vanilla HTML/CSS/JS, no build step,
no external fonts or CDNs. All paths are relative, so it works from `file://`,
a GitHub Pages project subpath, or a custom domain unchanged.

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
    └── intro.mp3               ← DROP YOUR RECORDING HERE (see below)
```

## Preview locally

Open `index.html` in a browser, or serve the folder:

```bash
cd website && python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deploy to GitHub Pages (when Vyomm approves)

Nothing is published yet — review first, then:

1. Create a new **public** GitHub repository, e.g. `vyomm-mehta-site`
   (or `vyomm03.github.io` if you want the root user-site URL — note that
   name is one-per-account; your Derasar site already lives under the
   account as a project site, so a project repo is the safe choice).
2. Upload the **contents** of this `website/` folder to the repo root
   (so `index.html` sits at the top level of the repo). Either drag-and-drop
   in GitHub's web UI ("Add file → Upload files") or:
   ```bash
   cd website
   git init && git add . && git commit -m "Personal website v1"
   git branch -M main
   git remote add origin https://github.com/vyomm03/vyomm-mehta-site.git
   git push -u origin main
   ```
3. In the repo: **Settings → Pages → Build and deployment → Source:
   "Deploy from a branch"**, branch `main`, folder `/ (root)`. Save.
4. Wait ~1 minute. The site appears at
   `https://vyomm03.github.io/vyomm-mehta-site/`.
5. Check it on your phone and laptop, then update the LinkedIn profile /
   Featured section link and the CV's website line when ready.
6. Custom domain later (decided: start free): buy `vyommmehta.com`
   (~₹1,000–1,100/yr, was unregistered on 24 Dec 2026 — recheck before
   sharing the GitHub Pages link widely), add it under Settings → Pages →
   Custom domain, and set the DNS records GitHub shows you. No code changes
   needed; all paths are relative.

## Known gaps / swap-ins

- **Intro recording** — the hero "Intro" button tries `assets/intro.mp3`
  first and falls back to browser text-to-speech reading the approved
  script. Record in your own voice (script is in the transcript on the
  page), save as `assets/intro.mp3`, and it replaces TTS automatically.
  No code change.
- **True gaze frames** — the avatar currently does a subtle
  translate/tilt toward the cursor (touch-drag on mobile, still under
  `prefers-reduced-motion`). Once Vyomm shares photos at different
  angles, generate look-direction frames and swap the simulation for a
  sprite-sheet gaze that follows the cursor properly.
- **Automation screenshots** — project cards use designed abstract tiles
  (initials + pattern) where screenshots will go. Drop real screenshots
  into `assets/` and replace each `.project-tile` div with an `<img>`.
- **Chess "move I missed" slots** — all 10 ladder puzzles are playable
  now. Plan: run offline Stockfish analysis over vyommmehta's Chess.com
  games (public API PGN archives), pick 2–3 positions where the engine's
  best move differed from the played move, and swap them into the
  `PUZZLES` array in `script.js` (same format: placement + UCI lines).
- **More case studies** — launch has the existing 3. Add each new one as
  a card in `index.html` + a detail page in `case-studies/`, after
  anonymisation and Vyomm's review. Nothing publishes without his review.
- **Writing full text** — per the 24 Dec decision, Aurelia episodes run
  in full on both LinkedIn and the site for at least Season 1 (ideally
  1.5 seasons) to earn the audience natively; only then add a
  bonus-material call-to-action to the site. The writing cards currently
  summarise and link to LinkedIn; add episode pages under `writing/` as
  each episode is approved and posted.
- **Domain** — free GitHub Pages first; `vyommmehta.com` later (above).

## Content rules baked in

- No mobile number or date of birth anywhere in HTML — mobile lives only
  inside `assets/Vyomm-Mehta-CV.pdf`.
- No Instagram anywhere. Borivali Derasar Yatra is one quiet footer link.
- Trading bot is framed as an engineering story; no return claims.
- Case-study figures are labelled illustrative; client names never appear.
- Motion is restrained (reveal, count-up, shrink header, soft expansion);
  no scroll-jacking/snap/marquee/bounce; `prefers-reduced-motion` respected.
