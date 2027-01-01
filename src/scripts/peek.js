// Point at a book on the home page’s first shelf (or tab to it) and pieces of its story pop out of the card: small shapes
// for its genre above it, a line that makes you want it (src/lib/hooks.json, else its description) below, and a button straight to the first
// page. They are made the first time a card is pointed at, or, on a touch screen, held (scripts/hold.js).
import HOOKS from "../lib/hooks.json";

const points = matchMedia("(hover: hover)");

// shapes drawn on a 24 by 24 square: [path, fill]
const BAT = ["M12 8l1.5-2.5 1 2.500c2-3 5-4 9-3-2.500 2-2.500 4-2 7-2-2-4-1.500-5 1-1-1.500-2.500-1.500-3.500 1-1-2.500-2.500-2.500-3.500-1-1-2.500-3-3-5-1 .500-3 .500-5-2-7 4-1 7 0 9 3l1-2.500z", "#141414"];
const MOON = ["M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z", "#fff3c4"];
const HEART = ["M12 21C5 16 2 12.500 2 8.500a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 4-3 7.500-10 12.500z", "#ff4f8b"];
const BOLT = ["M10 1 3 14h6l-3 9 14-13h-7l4-9z", "#ffe14a"];
const STAR = ["M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z", "#ffe14a"];
const PAGE = ["M5 2h10l5 5v15H5zM8 10h9M8 14h9M8 18h6", "#fffaea"];
const LENS = ["M10 2a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM15.500 15.500l2-2 5.500 6-3 3-5.500-6z", "#bfe9ff"];
const SAIL = ["M11 2v13H3zM13 5l8 10h-8zM2 17h20l-4 5H6z", "#fffaea"];
const FEATHER = ["M21 3C11 3 6 9 6 17l-3 5 5-4c8 0 12-5 13-15z", "#fffaea"];
const MASK = ["M3 3h18v9a9 9 0 0 1-18 0zM7 9h3M14 9h3M8 14q4 3 8 0", "#ffd24a"];
const BULB = ["M12 2a7 7 0 0 0-4 12.500V18h8v-3.500A7 7 0 0 0 12 2zM9 22h6", "#ffe14a"];
const CROWN = ["M2 7l5 5 5-8 5 8 5-5-2 13H4z", "#ffd24a"];
const BALLOON = ["M12 2c-4 0-7 3-7 7s4 7 6 8l-1 2h4l-1-2c2-1 6-4 6-8s-3-7-7-7zM12 19v4", "#ff6b5e"];
const LETTER = ["M2 5h20v14H2zM2 6l10 8 10-8", "#fffaea"];
const LEAF = ["M20 3C9 3 4 8 4 14a6 6 0 0 0 6 6c7 0 10-7 10-17zM4 22c3-7 7-10 11-12", "#63d88a"];

// which shapes stand for which genre (a card's first genre decides)
const CROWNS = {
  "literary-fiction": PAGE, mystery: LENS, romance: HEART, adventure: SAIL, fantasy: STAR, "science-fiction": BOLT,
  horror: BAT, poetry: FEATHER, plays: MASK, philosophy: BULB, "history-and-politics": CROWN, childrens: BALLOON,
  "lives-and-memoirs": FEATHER, "essays-and-letters": LETTER, "science-and-nature": LEAF,
};

function element(tag, className, parent) {
  const made = document.createElement(tag);
  made.className = className;
  parent.append(made);
  return made;
}

const svg = (parent, tag, attributes) => {
  const made = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.entries(attributes).forEach(([name, value]) => made.setAttribute(name, value));
  parent.append(made);
  return made;
};

function shape(parent, [path, fill], place) {
  const art = svg(element("i", `peek__shape is--${place}`, parent), "svg", { viewBox: "-1 -1 26 26" });
  svg(art, "path", { d: path, fill });
}

function build(card) {
  const link = card.querySelector(".book-card__link");
  if (!link || card.dataset.peek !== undefined) return;
  card.dataset.peek = "";
  const slug = card.id.replace(/^book-/, "");
  const genre = card.dataset.genres?.split(" ")[0] || "";
  const piece = CROWNS[genre] || PAGE;

  const top = element("div", "peek peek__top", card);
  top.setAttribute("aria-hidden", "true");
  // a horror book's bats cross a moon
  if (piece === BAT) shape(top, MOON, "moon");
  ["left", "middle", "right"].forEach((place) => shape(top, piece, place));

  const bottom = element("div", "peek peek__bottom", card);
  // for the pointer only: the line leads where the card does, the button straight to the first page. From the keyboard,
  // the card's own link leads to the book, which has "Read now"
  const shortcut = (name, href, text) => {
    const made = element("a", name, bottom);
    Object.assign(made, { href, textContent: text, tabIndex: -1, draggable: false });
    made.setAttribute("aria-hidden", "true");
    return made;
  };
  // every book has something said about it: its own line where one has been written, and its description otherwise
  const line = HOOKS[slug] || card.querySelector(".book-card__hook")?.textContent;
  if (line) {
    const hook = shortcut("peek__hook", link.getAttribute("href"), "");
    element("span", "peek__line", hook).textContent = line;
  }
  shortcut("peek__read", `read?book=${slug}`, "Read now →");
}

const cardAt = (event) => event.target instanceof Element ? event.target.closest(".books__slider .book-card") : null;
document.addEventListener("pointerover", (event) => {
  const card = cardAt(event);
  if (card && event.pointerType === "mouse" && points.matches) build(card);
});
document.addEventListener("held", (event) => {
  const card = cardAt(event);
  if (card) build(card);
});
document.addEventListener("focusin", (event) => {
  const card = cardAt(event);
  if (card && event.target.matches(":focus-visible")) build(card);
});
