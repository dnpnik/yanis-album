"use strict";

const strip = document.querySelector(".strip");
const controls = document.querySelector("#rail-controls");
const allButton = document.querySelector("#all");
const favoritesButton = document.querySelector("#favorites");
const collection = document.querySelector("#collection");
const list = collection.querySelector("ul");
const emptyMessage = document.querySelector("#empty");
const viewer = document.querySelector("#viewer");
const player = document.querySelector("#player");
const image = document.querySelector("#image");
const title = document.querySelector("#current-title");
const canvas = document.querySelector(".canvas");
const likeTemplate = document.querySelector("#save-control");
const storageKey = "yanis.saved";
const entries = Array.from(document.querySelectorAll("main .entry"));
const photos = entries.filter(entry => !entry.classList.contains("clip"));
const clips = entries.filter(entry => entry.classList.contains("clip"));
let saved = readSaved();
let onlySaved = false;
let sequence = [];
let current;

function readSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(ids)) return new Set(ids.filter(id => entries.some(entry => entry.dataset.id === id)));
  } catch {
    // The album can also run from disk or with storage blocked.
  }
  return new Set();
}

function setLike(button, entry) {
  const { id, title } = entry.dataset;
  const liked = saved.has(id);
  button.dataset.for = id;
  button.setAttribute("aria-pressed", String(liked));
  button.setAttribute("aria-label", (liked ? "Убрать из избранного" : "В избранное") + " — " + title);
}

function addLike(parent, entry, before = null) {
  const button = likeTemplate.content.firstElementChild.cloneNode(true);
  if (entry) setLike(button, entry);
  parent.insertBefore(button, before);
  return button;
}

function savedEntries() {
  return entries.filter(entry => saved.has(entry.dataset.id));
}

function syncLikes() {
  favoritesButton.classList.toggle("has-saved", saved.size > 0);
  document.querySelectorAll(".like").forEach(button => {
    const entry = entries.find(item => item.dataset.id === button.dataset.for);
    if (entry) setLike(button, entry);
  });
}

function toggleLike(button) {
  const id = button.dataset.for;
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  try {
    localStorage.setItem(storageKey, JSON.stringify([...saved]));
  } catch {
    // Keep selections in this tab for the current visit.
  }
  syncLikes();
  if (collection.open && onlySaved && !viewer.open) {
    const index = Array.from(list.children).indexOf(button.closest(".entry"));
    populateCollection();
    const next = list.children[Math.min(index, list.children.length - 1)];
    (next?.querySelector(".open") || collection.querySelector("[data-close]")).focus({ preventScroll: true });
  }
}

function populateCollection() {
  const items = onlySaved ? savedEntries() : photos;
  document.querySelector("#collection-title").textContent = onlySaved ? "Избранное" : "Все фотографии";
  emptyMessage.hidden = items.length > 0;
  list.replaceChildren(...items.map(entry => {
    const copy = entry.cloneNode(true);
    if (!copy.classList.contains("clip")) {
      const label = document.createElement("span");
      label.className = "legend";
      label.textContent = copy.dataset.title;
      copy.querySelector("a").append(label);
    }
    return copy;
  }));
}

function showCollection(favorites) {
  onlySaved = favorites;
  populateCollection();
  collection.showModal();
  collection.scrollTop = 0;
}

allButton.addEventListener("click", () => showCollection(false));
favoritesButton.addEventListener("click", () => showCollection(true));
window.addEventListener("storage", event => {
  if (event.key !== storageKey) return;
  saved = readSaved();
  syncLikes();
  if (collection.open && onlySaved && !viewer.open) populateCollection();
});

function moveStrip(step) {
  const distance = photos[1].offsetLeft - photos[0].offsetLeft;
  const pageSize = Math.max(1, Math.floor(strip.clientWidth / distance));
  const last = strip.scrollWidth - strip.clientWidth;
  let left = strip.scrollLeft + distance * pageSize * step;
  if (step < 0 && strip.scrollLeft < 2) left = last;
  if (step > 0 && strip.scrollLeft >= last - 2) left = 0;
  const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  strip.scrollTo({ left, behavior: smooth ? "smooth" : "instant" });
}
controls.addEventListener("click", event => {
  const button = event.target.closest("[data-scroll]");
  if (button) moveStrip(Number(button.dataset.scroll));
});

entries.forEach(entry => addLike(entry, entry));
const viewerLike = addLike(viewer.querySelector("header"), null, viewer.querySelector("[data-close]"));
syncLikes();
allButton.hidden = controls.hidden = favoritesButton.hidden = false;

function stopVideo() {
  if (!player.hasAttribute("src")) return;
  player.pause();
  player.removeAttribute("src");
  player.removeAttribute("poster");
  player.load();
}

function show(entry, autoplay) {
  stopVideo();
  current = entry;
  const isVideo = entry.classList.contains("clip");
  const url = entry.querySelector("a").getAttribute("href");
  const thumb = entry.querySelector("img");
  title.textContent = entry.dataset.title;
  const number = n => String(n).padStart(2, "0");
  viewer.querySelector(".counter").textContent =
    number(sequence.indexOf(entry) + 1) + " / " + number(sequence.length);
  viewer.querySelector(".arrows").hidden = sequence.length < 2;
  setLike(viewerLike, entry);

  image.hidden = isVideo;
  player.hidden = !isVideo;
  if (isVideo) {
    player.setAttribute("aria-label", entry.dataset.title);
    player.poster = thumb.src;
    player.src = url;
  } else {
    image.alt = thumb.alt;
    image.src = url;
  }
  if (!viewer.open) viewer.showModal();
  if (isVideo && autoplay) {
    // When autoplay is disabled, leave the standard play control available.
    player.play().catch(() => {});
  }
}

function openEntry(entry) {
  sequence = collection.open && onlySaved ? savedEntries() : (clips.includes(entry) ? clips : photos);
  const hash = "#" + entry.dataset.id;
  try {
    history.pushState({ album: true }, "", hash);
  } catch {
    location.hash = hash;
  }
  show(entry, true);
}

function step(direction) {
  if (sequence.length < 2) return;
  const index = (sequence.indexOf(current) + direction + sequence.length) % sequence.length;
  const next = sequence[index];
  try {
    history.replaceState(history.state, "", "#" + next.dataset.id);
  } catch {
    location.hash = next.dataset.id;
  }
  show(next, true);
}

function route() {
  const match = entries.find(entry => "#" + entry.dataset.id === location.hash);
  if (!match) {
    if (viewer.open) viewer.close();
    return;
  }
  if (viewer.open && match === current) return;
  sequence = clips.includes(match) ? clips : photos;
  show(match, false);
}

function dismiss() {
  if (history.state?.album) {
    history.back();
  } else {
    const target = clips.includes(current) ? "#video" : "#photos";
    viewer.close();
    location.replace(target);
  }
}

viewer.addEventListener("cancel", event => {
  event.preventDefault();
  dismiss();
});
viewer.addEventListener("close", () => {
  stopVideo();
  image.removeAttribute("src");
  if (collection.open && onlySaved) {
    populateCollection();
    const item = Array.from(list.children).find(entry => entry.dataset.id === current.dataset.id);
    (item?.querySelector("a") || collection.querySelector("[data-close]")).focus({ preventScroll: true });
  }
});
collection.addEventListener("click", event => {
  if (event.target !== collection) return;
  const box = collection.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) collection.close();
});

document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button?.matches("[data-close]")) {
    if (viewer.open) dismiss();
    else collection.close();
  } else if (button?.matches(".like")) {
    toggleLike(button);
  } else if (button?.matches("[data-step]")) {
    step(Number(button.dataset.step));
  } else if (event.target === canvas) {
    dismiss();
  } else if (event.target.closest(".open") && event.button === 0 &&
             !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    const id = event.target.closest(".entry").dataset.id;
    openEntry(entries.find(entry => entry.dataset.id === id));
  }
});

document.addEventListener("keydown", event => {
  if (event.target === player || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  const direction = event.key === "ArrowRight" ? 1 : -1;
  if (viewer.open) {
    event.preventDefault();
    step(direction);
  } else if (!collection.open) {
    event.preventDefault();
    const index = photos.indexOf(event.target.closest(".entry"));
    if (index < 0) moveStrip(direction);
    else photos[(index + direction + photos.length) % photos.length].querySelector(".open").focus();
  }
});

let start = null;
image.addEventListener("touchstart", event => {
  start = event.touches.length === 1 ? event.touches[0] : null;
}, { passive: true });
image.addEventListener("touchend", event => {
  if (!start) return;
  const end = event.changedTouches[0];
  const dx = end.clientX - start.clientX;
  const dy = end.clientY - start.clientY;
  start = null;
  if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
}, { passive: true });

window.addEventListener("hashchange", route);
route();
