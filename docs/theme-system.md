# Site appearance

Each page loads `theme.js` after the theme-colour meta tag and before
`styles.css`. Keep this script synchronous so the root theme is set before
the first styled paint. The page remains readable in light mode without scripts.

The header button has a stable accessible name, Dark mode. Its pressed
state reflects the effective theme. Clicking it saves an explicit light
or dark preference. The Appearance selector in each footer also offers
System, which removes the stored override and follows live changes to
`prefers-color-scheme`. If storage fails, the current page retains the choice.

## Styling

Define shared colours in the root and dark theme blocks in `styles.css`.
Use `--ink` for primary text, `--ink-soft` and `--ink-faint` for secondary
text and `--paper` for text on solid teal controls. Keep chessboard
surfaces light enough to distinguish the black SVG pieces. Check selected,
hint, last-move and focus states when changing the palette.

The theme transition is skipped for reduced motion. Print styles restore
light text tokens and hide theme controls.

## Adding pages

Copy the header toggle, footer selector and theme-colour meta tag from
the writing archive. Adjust the relative paths to the script and CSS.
Check the page in both themes and add it to the smoke test if it sits
outside the existing page discovery paths.
