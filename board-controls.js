// Both boards render in visual order, including when playing as Black.
var boardControls = (function () {
  "use strict";
  var pieces = { K: "king", Q: "queen", R: "rook", B: "bishop", N: "knight", P: "pawn" };

  function label(square, piece, button) {
    var description = piece ? (piece === piece.toUpperCase() ? "white " : "black ") +
      pieces[piece.toUpperCase()] : "empty";
    if (button.classList.contains("is-selected")) description += ", selected";
    if (button.classList.contains("is-target")) description += ", legal move";
    if (button.classList.contains("is-target-capture")) description += ", legal capture";
    return square + ", " + description;
  }

  document.querySelectorAll(".chess-board").forEach(function (board) {
    board.addEventListener("focusin", function (event) {
      if (!event.target.matches(".sq")) return;
      var previous = board.querySelector('[tabindex="0"]');
      if (previous) previous.tabIndex = -1;
      event.target.tabIndex = 0;
    });
    board.addEventListener("keydown", function (event) {
      var steps = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 };
      var step = steps[event.key];
      if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
      var index = Array.prototype.indexOf.call(board.children, event.target);
      if (index < 0) return;
      event.preventDefault();
      if ((step === -1 && index % 8 === 0) || (step === 1 && index % 8 === 7)) return;
      var next = board.children[index + step];
      if (next) next.focus();
    });
  });

  function beforeRender(board) {
    var focused = board.contains(document.activeElement);
    var previous = board.querySelector('[tabindex="0"]');
    var square = previous && previous.dataset.square;
    return function () {
      var target = board.querySelector('[data-square="' + square + '"]') || board.firstElementChild;
      Array.from(board.children).forEach(function (cell) {
        cell.tabIndex = cell === target ? 0 : -1;
      });
      if (focused) target.focus({ preventScroll: true });
    };
  }

  return { label: label, beforeRender: beforeRender };
})();
