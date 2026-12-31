// Run synchronously in <head> so CSS sees the saved preference on first paint.
(function () {
  "use strict";
  var root = document.documentElement;
  var system = matchMedia("(prefers-color-scheme: dark)");
  var motion = matchMedia("(prefers-reduced-motion: reduce)");
  var meta = document.getElementById("themeColorMeta");
  var toggle, picker, transition;
  var choice = "system";
  try {
    var saved = localStorage.getItem("theme");
    if (saved === "dark" || saved === "light") choice = saved;
  } catch (error) { /* Storage is optional. */ }

  function apply() {
    var theme = choice === "system" ? (system.matches ? "dark" : "light") : choice;
    root.dataset.theme = theme;
    meta.content = theme === "dark" ? "#1c1a17" : "#faf6ee";
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(theme === "dark"));
      picker.value = choice;
    }
  }

  function select(value) {
    choice = value;
    try {
      if (choice === "system") localStorage.removeItem("theme");
      else localStorage.setItem("theme", choice);
    } catch (error) { /* Keep the selection for this page. */ }
    if (!motion.matches) {
      root.classList.add("theme-transition");
      clearTimeout(transition);
      transition = setTimeout(function () { root.classList.remove("theme-transition"); }, 350);
    }
    apply();
  }

  apply();
  system.addEventListener("change", function () {
    if (choice === "system") apply();
  });
  document.addEventListener("DOMContentLoaded", function () {
    toggle = document.getElementById("themeToggle");
    picker = document.getElementById("themePreference");
    apply();
    toggle.addEventListener("click", function () {
      select(root.dataset.theme === "dark" ? "light" : "dark");
    });
    picker.addEventListener("change", function () { select(picker.value); });
    root.classList.add("theme-ready");
  });
})();
