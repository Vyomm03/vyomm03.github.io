# Accessibility checks

The prototype was checked locally in Chromium with axe-core 4.10.3.
The initial page states of the homepage, writing archive and three case
studies returned no automated violations in light or dark mode with
reduced motion enabled. This is a limited check. WCAG conformance
requires manual evaluation and additional browser and assistive technology testing.

## Regression checks

Run `python tests/smoke.py` as described in the README. The suite checks
responsive widths from 320 to 1440 CSS pixels, theme selection, the
keyboard puzzle flow and fallback content with scripts disabled.
It does not run axe. Repeat the axe scan on each page after palette or
markup changes, including expanded cards, menus and game states.

## Manual checks before release

- Navigate from the skip link to the footer with Tab and Shift+Tab.
  Verify visible focus, menu state and the filter button announcements.
- Test VoiceOver with Safari and NVDA with Firefox. Confirm full piece names,
  selection, legal moves and live feedback on both boards.
- Check mobile layouts at 200% and 400% zoom. Verify all table cells remain
  readable and the board fits the viewport.
- Check the header and footer controls in forced colours, reduced motion and
  when local storage is blocked.
- Check light and dark print previews and verify the result dialog,
  pawn promotion and rematch flows with a keyboard.
