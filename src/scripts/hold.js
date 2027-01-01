// A finger cannot point, so pressing and holding stands in for it: what is held gets is-held, and the styles answer as
// they do to a mouse (a button lifts and its arrow tears off, a book's story pops out of its card). A quick tap shows the
// same for a moment on its way. Holding a button and letting go still presses it; holding a book only looks at it, and
// the book stays out until something else is touched, so that what popped out of it can be pressed.

// pressed to go somewhere or do something
const BUTTONS = ".duo, .navpill, .book-hero__back, .book-hero__listen a, .device, .offline-row__keep, .line__open, .line__share, .picked__action, .toolbar__filters, .chip, .faqs__pill, .start__answer, .pager__link, .slider-arrow, .header__social, .daily__cover, .footer__col a, .footer__top-link";
// held to be looked at
const THINGS = ".book-card, .fav-card, .step, .shelf__book, .book-about__facts > div, .guide__part, .lines .line, .datecard, .gift__item, .spotlight__card";
const ALL = `${BUTTONS}, ${THINGS}`;

const WAIT = 130; // a finger on its way to scroll has moved by then
const LOOK = 450; // held this long, it was to look, not to open

let at = null; // the touch going on: { el, x, y, when, timer }
let kept = null; // a book left out after the finger lifted
let swallow = null; // what the click that may follow a long look must not open

const hold = (el) => {
  clearTimeout(el.letGo);
  el.classList.add("is-held");
  el.dispatchEvent(new CustomEvent("held", { bubbles: true }));
};
const release = (el, after = 0) => {
  clearTimeout(el.letGo);
  if (after) el.letGo = setTimeout(() => el.classList.remove("is-held"), after);
  else el.classList.remove("is-held");
};
const cancel = () => {
  if (!at) return;
  clearTimeout(at.timer);
  if (at.el !== kept) release(at.el);
  at = null;
};

document.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse") return;
  const target = event.target instanceof Element ? event.target : null;
  if (kept && !kept.contains(target)) { release(kept); kept = null; }
  const el = target?.closest(ALL);
  if (!el) return;
  cancel();
  swallow = null;
  at = { el, x: event.clientX, y: event.clientY, when: performance.now(), timer: setTimeout(() => hold(el), WAIT) };
}, { passive: true });

document.addEventListener("pointermove", (event) => {
  if (at && Math.hypot(event.clientX - at.x, event.clientY - at.y) > 10) cancel();
}, { passive: true });
document.addEventListener("pointercancel", cancel, { passive: true }); // the page scrolled

document.addEventListener("pointerup", () => {
  if (!at) return;
  const { el, when, timer } = at;
  at = null;
  clearTimeout(timer);
  const looked = performance.now() - when > LOOK && el.matches(THINGS);
  if (!el.classList.contains("is-held")) hold(el);
  if (looked) { kept = el; swallow = el; } else if (el !== kept) release(el, 420);
}, { passive: true });

// letting go after a long look opens nothing (the pieces that popped out are pressed by a new touch, which clears this)
document.addEventListener("click", (event) => {
  if (swallow && swallow.contains(event.target)) { event.preventDefault(); event.stopPropagation(); }
  swallow = null;
}, true);

// and holding brings up no menu about a link, a button or a picture: here a held thing moves, and the browser's menu
// (open in a new tab, and so on) covered it
const NO_MENU = `a[href], button, summary, img, ${ALL}`;
document.addEventListener("contextmenu", (event) => {
  if (matchMedia("(pointer: coarse)").matches && event.target instanceof Element && event.target.closest(NO_MENU)) event.preventDefault();
});

// leaving the page and coming back to it finds nothing still held
addEventListener("pagehide", () => document.querySelectorAll(".is-held").forEach((el) => el.classList.remove("is-held")));
