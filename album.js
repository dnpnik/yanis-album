"use strict";

const thumbs = Array.from(document.querySelectorAll(".thumb"));
const photos = thumbs.map((thumb) => ({
  ...thumb.dataset,
  full: thumb.getAttribute("href"),
  preview: thumb.dataset.preview || "photos/" + thumb.dataset.id + ".webp",
  thumbnail: thumb.querySelector("img").getAttribute("src"),
}));
const stage = document.querySelector("#stage-photo");
const openPhoto = document.querySelector("#open-photo");
const catalog = document.querySelector("#catalog");
const catalogGrid = document.querySelector("#catalog-grid");
const viewer = document.querySelector("#viewer");
const fullPhoto = document.querySelector("#full-photo");
const openCatalog = document.querySelector("#open-catalog");
const openGallery = document.querySelector("#open-gallery");
const stageTitle = document.querySelector("#stage-title");
const stageCount = document.querySelector("#stage-count");
const viewerTitle = document.querySelector("#viewer-title");
const viewerCount = document.querySelector("#viewer-count");
const digits = (number) => String(number).padStart(2, "0");
let current = 0;

function isPlainClick(event) {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

function showFullPhoto() {
  const photo = photos[current];
  fullPhoto.alt = photo.alt;
  fullPhoto.src = photo.full;
  viewerTitle.textContent = photo.title;
  viewerCount.textContent = stageCount.textContent;
}

function selectPhoto(index, updateLink = true) {
  current = (index + photos.length) % photos.length;
  const photo = photos[current];
  stage.alt = photo.alt;
  stage.src = photo.preview;
  stageTitle.textContent = photo.title;
  stageCount.textContent = digits(current + 1) + " / " + digits(photos.length);
  openPhoto.href = photo.full;
  openPhoto.setAttribute("aria-label", "Открыть целиком: " + photo.title);
  thumbs.forEach((thumb, position) => {
    for (const control of [thumb, catalogGrid.children[position]]) {
      if (position === current) control.setAttribute("aria-current", "true");
      else control.removeAttribute("aria-current");
    }
  });
  if (viewer.open) showFullPhoto();
  if (updateLink && location.hash !== "#" + photo.id) {
    // Hash navigation also works when the album is opened directly from disk.
    location.hash = photo.id;
  }
}

photos.forEach((photo, index) => {
  const item = document.createElement("button");
  item.type = "button";
  item.className = "catalog-item";
  const img = document.createElement("img");
  img.width = 300;
  img.height = 355;
  img.alt = "";
  img.src = photo.thumbnail;
  const title = document.createElement("span");
  title.className = "photo-title";
  title.textContent = photo.title;
  const angle = document.createElement("span");
  angle.className = "angle";
  angle.textContent = photo.angle;
  item.append(img, title, angle);
  item.addEventListener("click", () => {
    catalog.close();
    selectPhoto(index);
    openPhoto.focus({ preventScroll: true });
  });
  catalogGrid.append(item);

  thumbs[index].addEventListener("click", (event) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    selectPhoto(index);
  });
});

function indexFromAddress() {
  return Math.max(0, photos.findIndex((photo) => "#" + photo.id === location.hash));
}
window.addEventListener("hashchange", () => {
  if (location.hash === "#video" || location.hash === "#top") return;
  const index = indexFromAddress();
  if (index !== current) selectPhoto(index, false);
});

for (const button of [openCatalog, openGallery]) {
  button.addEventListener("click", () => {
    catalog.showModal();
    catalogGrid.children[current].focus({ preventScroll: true });
  });
}
openPhoto.addEventListener("click", (event) => {
  if (!isPlainClick(event)) return;
  event.preventDefault();
  showFullPhoto();
  viewer.showModal();
});
document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
catalog.addEventListener("click", (event) => {
  if (event.target === catalog) catalog.close();
});
document.querySelectorAll("[data-step]").forEach((button) => {
  button.addEventListener("click", () => selectPhoto(current + Number(button.dataset.step)));
});
document.addEventListener("keydown", (event) => {
  if (catalog.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target.closest("video")) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  selectPhoto(current + (event.key === "ArrowRight" ? 1 : -1));
  if (thumbs.includes(document.activeElement)) thumbs[current].focus({ preventScroll: true });
});

function enableSwipe(surface) {
  let start = null;
  surface.addEventListener("touchstart", (event) => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  surface.addEventListener("touchcancel", () => { start = null; });
  surface.addEventListener("touchend", (event) => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (event.cancelable) event.preventDefault();
    selectPhoto(current + (dx < 0 ? 1 : -1));
  }, { passive: false });
}
enableSwipe(openPhoto);
enableSwipe(document.querySelector(".viewer-canvas"));
selectPhoto(indexFromAddress(), false);
openPhoto.setAttribute("aria-haspopup", "dialog");
openCatalog.hidden = false;
openGallery.hidden = false;
document.querySelector("#stage-arrows").hidden = false;
