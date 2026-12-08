document.addEventListener("DOMContentLoaded", () => {
  const card = document.querySelector(".brain-sparks-page .module-card");
  if (!card || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  card.animate(
    [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "translateY(0)" }],
    { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)" }
  );
});
