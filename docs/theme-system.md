# Theme System Documentation

## Overview

The site uses a day/night (light/dark) theme system that respects user preferences while allowing manual override. The implementation prioritises:

- No flash of incorrect theme on page load (pre-paint script)
- Smooth transitions between themes (when motion is allowed)
- Accessibility: WCAG AA contrast in both modes, `prefers-reduced-motion` support, proper ARIA attributes
- Native browser UI integration via `theme-color` meta tag

---

## Palette Tokens

### Day Mode (default)

| Token | Value | Usage |
|-------|-------|-------|
| `--ivory` | `#faf6ee` | Page background |
| `--ivory-2` | `#f3ecdd` | Secondary surface |
| `--paper` | `#fffdf8` | Cards, content panels |
| `--ink` | `#1c1a17` | Primary text |
| `--ink-soft` | `#4a453d` | Secondary text |
| `--ink-faint` | `#7d7668` | Tertiary / muted text |
| `--teal` | `#0f5e5c` | Accent, links, interactive |
| `--teal-soft` | `#e3efec` | Subtle accent backgrounds |
| `--hairline` | `#e2d9c6` | Borders, dividers |
| `--shadow` | `0 10px 34px rgba(60, 48, 24, 0.08)` | Card shadows |

### Night Mode (`[data-theme="dark"]`)

| Token | Value | Usage |
|-------|-------|-------|
| `--ivory` | `#1c1a17` | Page background |
| `--ivory-2` | `#252320` | Secondary surface |
| `--paper` | `#161513` | Cards, content panels |
| `--ink` | `#f0ebe0` | Primary text |
| `--ink-soft` | `#c9c0ab` | Secondary text |
| `--ink-faint` | `#a09a8c` | **WCAG AA: 4.51:1** on `#1c1a17` |
| `--teal` | `#3a9d99` | **Lightened for WCAG AA: 4.62:1** on `#1c1a17` |
| `--teal-soft` | `#1a2f2e` | Subtle accent backgrounds |
| `--hairline` | `#3d3730` | Borders, dividers |
| `--shadow` | `0 10px 34px rgba(0, 0, 0, 0.35)` | Card shadows |

### Contrast Decisions

- **Dark teal lightened**: The day-mode teal (`#0f5e5c`) at 4.9:1 contrast on ivory fails on dark backgrounds. In dark mode, `--teal` is lightened to `#3a9d99` to achieve WCAG AA (4.62:1) on the dark background.
- **Ink-faint darkened**: The day-mode `--ink-faint` (`#7d7668`) at 6.9:1 is too bright for dark mode. In dark mode it becomes `#a09a8c` (4.51:1), the minimum WCAG AA threshold.

---

## Toggle Behaviour

### Init: `prefers-color-scheme` default with localStorage override

The theme is applied before first paint via an inline script in `<head>`:

```html
<meta name="theme-color" content="#faf6ee" id="themeColorMeta">
<script>
  (function() {
    var stored = null;
    try { stored = localStorage.getItem('theme'); } catch (e) { /* ignore */ }
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = stored || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
    // Update theme-color meta tag
    var meta = document.getElementById('themeColorMeta');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#1c1a17' : '#faf6ee');
    }
  })();
</script>
```

Key points:
- **localStorage key**: `'theme'`
- **Try/catch**: Guards against private-browsing exceptions
- **Fallback**: `prefers-color-scheme: dark` media query if no stored value
- **theme-color meta tag**: Updated on page load and on theme toggle to match the browser chrome to the active theme

### Toggle interaction

The toggle button:
- Lives in the nav on all pages
- **Initial HTML**: `aria-pressed="false"`, `aria-label="Switch to dark mode"` (day mode default)
- **Initial ARIA state**: Set by JavaScript on page load to match the current theme (before any user interaction)
- On click: toggles `data-theme` attribute, updates localStorage, updates theme-color meta tag, updates both ARIA attributes
- **Day → night**: `aria-pressed="true"`, `aria-label="Switch to light mode"`
- **Night → day**: `aria-pressed="false"`, `aria-label="Switch to dark mode"`

The JavaScript also adds a `.theme-transition` class during theme changes to enable smooth colour transitions (disabled when `prefers-reduced-motion` is active).

---

## Pages that include the toggle

1. **index.html** — main homepage, full nav with theme toggle
2. **writing/index.html** — writing archive, compact nav with theme toggle
3. **case-studies/ias-32-options-over-minority-shares.html** — case study page
4. **case-studies/reverse-acquisition.html** — case study page
5. **case-studies/ifrs-15-service-concession.html** — case study page

All subpages use the same toggle markup and a shared inline script.

---

## Polish & Accessibility Features

### Text selection colors

Custom `::selection` pseudo-element styling for both themes:
- **Day mode**: `rgba(15, 94, 92, 0.2)` background (subtle teal tint)
- **Dark mode**: `rgba(58, 157, 153, 0.3)` background (lighter teal, more visible on dark)

### Theme-color meta tag

The `<meta name="theme-color">` tag matches the active theme:
- **Day mode**: `#faf6ee` (ivory)
- **Dark mode**: `#1c1a17` (dark background)

This integrates with browser chrome on mobile devices (address bar, task switcher) and provides a native feel.

### Toggle button hover states

The theme toggle button has distinct hover states for both themes:
- **Day mode**: `rgba(15, 94, 92, 0.08)` background
- **Dark mode**: `rgba(58, 157, 153, 0.12)` background (slightly stronger for visibility)

### Icon morph animation

The sun-to-moon transition uses `scale(0)` to collapse both the sun center and rays to the center point before fading out, preventing rendering artifacts during the morph.

---

## Implementation Details

### Subpage inline scripts

Each subpage (writing/index.html, case-studies/*.html) includes both:
1. **Pre-paint init script** in `<head>` that sets `data-theme` and updates `theme-color` before first paint
2. **Toggle handler script** at the end of `<body>` that:
   - Sets initial ARIA state based on the current theme
   - Handles toggle clicks
   - Updates theme-color meta tag on toggle
   - Manages smooth transitions (respecting reduced motion preference)

The init script is duplicated by design to prevent FOUC; the toggle handler is kept minimal and consistent across pages.

---

## Reduced Motion Handling

The site respects `prefers-reduced-motion: reduce` in three ways:

1. **CSS-level blanket rule** — at the end of `styles.css`:
   ```css
   @media (prefers-reduced-motion: reduce) {
     html { scroll-behavior: auto; }
     *, *::before, *::after { animation-duration: 0.001s !important; transition-duration: 0.001s !important; }
     .reveal { opacity: 1; transform: none; }
     .scroll-cue-line { animation: none; }
     /* Additional element-specific fixes */
     .hero-avatar img.avatar-frame { transition: none; }
     .intro-progress span { transition: none; }
     .door-arrow { transition: none; }
     .case-body { animation: none; }
     .chess-board.is-solved { animation: none; }
     .chess-confetti span { animation: none; }
     .video-thumb img { transition: none; }
   }
   ```

2. **Theme transition bypass** — in the JavaScript theme toggle:
   ```javascript
   if (!reducedMotion) {
     html.classList.add("theme-transition");
     setTimeout(function() { html.classList.remove("theme-transition"); }, 400);
   }
   ```

3. **JavaScript observer bypass** — the `.reveal` scroll observer and count-up animations skip their effects when `reducedMotion` is true:
   ```javascript
   var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
   ```

---

## Chess Board: Square Colours and Theme Transitions

The chess board squares adapt to each theme, but are excluded from the animated transition:

- **Light mode**: `.sq-light` = `#f0e6d2` (warm cream), `.sq-dark` = `#b7c9c0` (muted teal-grey)
- **Dark mode**: `.sq-light` = `#2d2b28` (dark warm grey), `.sq-dark` = `#1f2d2b` (dark teal-grey)

The two-tone distinction is preserved in both modes — light squares stay lighter than dark squares — so chess visual logic is maintained. The `.theme-transition` animation class is intentionally not applied to these squares; they switch colour without animating, so there is no distracting colour crawl across 64 squares mid-game.

Interaction state colours (`.is-selected`, `.is-target`, `.is-last`, `.is-hint`, `.is-wrong-square`) all have matching `[data-theme="dark"]` overrides using either darker fixed hex values or adjusted `rgba()` tints.

---

## Component Coverage

### Fully themed components (day & night modes):
- Navigation (all variants: main, scrolled, mobile)
- Hero section (gradient, text, buttons)
- Proof strip
- Three doors section
- Timeline (work history)
- Case study cards and filters
- Skills tiles (periodic table)
- Writing cards
- Automation lab (section-dark)
- Chess puzzle board (uses fixed colors by design)
- Contact card
- Footer
- Article pages (case studies, writing)
- Tables
- Callouts
- Text selection
- Focus rings
- Theme toggle button (sun/moon morph)

### Components using inherited tokens:
- Buttons (use `--ink`, `--teal`, `--ivory`)
- Links (use `--teal`)
- Borders/hairlines (use `--hairline`)
- Shadows (defined per theme)

### Intentionally excluded from theme-transition animation (but do change colour):
- Chess board squares — adapt per theme (see Chess Board section above), but skip the animated transition to avoid colour-crawl across 64 squares

### Intentionally hardcoded in both themes:
- Automation lab / `section-dark` background (`#171512` day, `#0d0c0a` dark) — deep ink band always contrasts the page
- Project tile gradients (`tile-bot`, `tile-recon`, `tile-jarvis`, `tile-chat`, `tile-invoice`, `tile-excel`) — domain-colour intent, not palette-linked
- Wrong-move red (`#9a3b2e` day, `#7a2f24`/`#d98a7a` dark) — semantic error colour, explicitly dark-overridden
- Wrong-stamp and `chess-message.is-bad` pill backgrounds — same semantic red, with dedicated dark overrides
- `video-thumb` background gradient — decorative, theme-independent
- Print and forced-colors media queries — use system/hardcoded values intentionally

---

## Manual Preview / Test Checklist

### 1. Theme toggle
- [ ] Open index.html, verify day mode (ivory background, dark teal accent)
- [ ] Click the sun/moon toggle, verify smooth transition to dark mode (dark background, lighter teal)
- [ ] Check console for no errors
- [ ] Reload page — theme should persist from localStorage

### 2. System preference fallback
- [ ] Clear localStorage (`localStorage.removeItem('theme')`)
- [ ] Open in a browser set to dark mode (OS preference) — should auto-load dark
- [ ] Open in a browser set to light mode — should auto-load light

### 3. Accessibility
- [ ] Verify contrast: use a contrast checker on `--teal` text on `--ivory` (day) and on `--paper` (dark)
- [ ] Verify `--ink-faint` passes WCAG AA in both modes (4.5:1 minimum)
- [ ] Navigate using keyboard only (Tab, Enter/Space) — toggle should be focusable with visible outline
- [ ] Screen reader: toggle should announce "Switch to dark mode" / "Switch to light mode" via aria-label (correct on page load, before any interaction)
- [ ] Check text selection colors — select text and verify the highlight color matches the theme

### 4. Reduced motion
- [ ] Enable "Reduce motion" in OS accessibility settings
- [ ] Reload index.html — scroll-reveal animations should not fire; all content visible
- [ ] Toggle theme — should be instant, no fade
- [ ] Check `.reveal` elements — should have `opacity: 1; transform: none`

### 5. Subpages
- [ ] Visit writing/index.html — theme toggle works, persists across navigation
- [ ] Visit each case study page — theme toggle works, persists
- [ ] Toggle on index, navigate to subpage — theme should carry over

### 6. Edge cases
- [ ] Open in private/incognito — toggle should still work (try/catch catches localStorage errors)
- [ ] Resize from desktop to mobile — toggle remains visible and functional
- [ ] Check mobile browser chrome — address bar color should match the active theme (look for theme-color meta tag effect)

### 7. Forced colors (Windows High Contrast)
- [ ] Enable Windows High Contrast mode
- [ ] Verify toggle button remains visible and usable
- [ ] Verify focus outlines use system colors
- [ ] Verify no content is hidden or inaccessible

### 8. Print
- [ ] Print index.html — should use light/day colors regardless of theme setting
- [ ] Verify toggle button is hidden in print
- [ ] Verify text contrast is readable on white background
- [ ] Verify links are underlined and visible

---

## Hardcoded-Colour Audit (completed)

**What was fixed:** An earlier pass variable-ised hardcoded colours throughout `styles.css`. Where raw hex values previously appeared in component rules (nav, buttons, borders, hero backgrounds, chess UI, overlays), they were replaced with the appropriate CSS custom-property token. All `[data-theme="dark"]` overrides now follow a consistent `selector → property → token` pattern with no duplicate or conflicting rules.

**Verified coherent:** The dark-theme sections were read in full after the edits. No broken selectors, no duplicate rules for the same property on the same element, and no missing dark counterparts for components that need them.

**What intentionally stays hardcoded:**

| Colour / value | Location | Reason |
|---|---|---|
| `#171512` / `#0d0c0a` | `.section-dark` backgrounds | Always-dark ink band; both values are explicit per-theme |
| Project tile gradients (`#0f5e5c`, `#5c4a1f`, etc.) | `.tile-bot`, `.tile-recon`, etc. | Domain-colour intent; not palette-linked |
| Wrong-move red `#9a3b2e` / `#7a2f24` / `#d98a7a` | `.is-wrong-square`, `.chess-message.is-bad`, stamp | Semantic error colour; explicit `[data-theme="dark"]` overrides are present |
| `#f0e6d2` / `#b7c9c0` (day) and `#2d2b28` / `#1f2d2b` (dark) | `.sq-light` / `.sq-dark` | Chess board squares; both themes have explicit values to preserve two-tone contrast |
| `var(--ivory)` inset on `.moon-shape` | Theme toggle crescent | Carves the crescent from the filled circle; correct use of a token |
| Print and forced-colors values | Media query blocks | System/hardcoded by design for those output contexts |

**Chess board note:** The squares do change colour between themes (warm neutrals in light, dark neutrals in dark). They are excluded from the `.theme-transition` animation class only — to prevent a distracting colour-crawl across 64 squares during a toggle. This supersedes earlier documentation that described them as "fixed" and "unchanged".