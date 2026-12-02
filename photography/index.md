---
title: Photography
description: Personal photography archive at full quality.
author: Daniel Biasiotto
---

<link rel="stylesheet" href="/static/photoswipe/photoswipe.css" />

<div id="photo-filters" class="photo-filters" hidden></div>
<div id="photo-gallery" class="pswp-gallery photo-grid" aria-live="polite">
  <p class="photo-empty">Loading gallery…</p>
</div>

<script type="module">
  import PhotoSwipeLightbox from "/static/photoswipe/photoswipe-lightbox.esm.min.js";

  let activeLightbox = null;

  async function initPhotoGallery() {
    const grid = document.getElementById("photo-gallery");
    const filtersEl = document.getElementById("photo-filters");
    if (!grid) return;

    if (activeLightbox) {
      activeLightbox.destroy();
      activeLightbox = null;
    }

    let photos = [];
    try {
      const res = await fetch("/static/photography-manifest.json");
      if (!res.ok) throw new Error("Failed to load manifest");
      const data = await res.json();
      photos = data.photos ?? [];
    } catch {
      grid.innerHTML = '<p class="photo-empty">Could not load photography manifest.</p>';
      return;
    }

    if (photos.length === 0) {
      grid.innerHTML = '<p class="photo-empty">No photos yet.</p>';
      return;
    }

    const categories = ["All", ...new Set(photos.map((p) => p.category))];
    let currentCategory = "All";

    function renderGrid() {
      const visible =
        currentCategory === "All"
          ? photos
          : photos.filter((p) => p.category === currentCategory);

      grid.innerHTML = "";
      for (const p of visible) {
        const a = document.createElement("a");
        a.className = "photo-item";
        a.href = p.src;
        a.dataset.pswpWidth = String(p.w);
        a.dataset.pswpHeight = String(p.h);
        a.target = "_blank";
        a.rel = "noreferrer";

        const img = document.createElement("img");
        img.src = p.thumb;
        img.alt = p.alt;
        img.loading = "lazy";
        img.decoding = "async";
        img.width = p.w;
        img.height = p.h;

        a.appendChild(img);
        grid.appendChild(a);
      }
    }

    if (filtersEl && categories.length > 2) {
      filtersEl.hidden = false;
      filtersEl.innerHTML = "";
      for (const cat of categories) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "photo-filter-btn" + (cat === currentCategory ? " is-active" : "");
        btn.textContent = cat;
        btn.addEventListener("click", () => {
          currentCategory = cat;
          for (const b of filtersEl.querySelectorAll(".photo-filter-btn")) {
            b.classList.toggle("is-active", b.textContent === cat);
          }
          renderGrid();
        });
        filtersEl.appendChild(btn);
      }
    }

    renderGrid();

    activeLightbox = new PhotoSwipeLightbox({
      gallery: "#photo-gallery",
      children: "a.photo-item",
      pswpModule: () => import("/static/photoswipe/photoswipe.esm.min.js"),
      bgOpacity: 1,
      showHideAnimationType: "zoom",
      padding: { top: 24, bottom: 24, left: 24, right: 24 },
    });
    activeLightbox.init();

    if (typeof window.addCleanup === "function") {
      window.addCleanup(() => {
        if (activeLightbox) {
          activeLightbox.destroy();
          activeLightbox = null;
        }
      });
    }
  }

  document.addEventListener("nav", initPhotoGallery);
  if (document.readyState !== "loading") {
    initPhotoGallery();
  } else {
    document.addEventListener("DOMContentLoaded", initPhotoGallery, { once: true });
  }
</script>
