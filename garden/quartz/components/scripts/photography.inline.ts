// PhotoSwipe gallery initializer for /photography (SPA-safe)
import PhotoSwipeLightbox from "photoswipe/lightbox"
import PhotoSwipe from "photoswipe"

const PSWP_GUARD = "__quartzPhotoGalleryInstalled"

if (!(globalThis as Record<string, unknown>)[PSWP_GUARD]) {
  ;(globalThis as Record<string, unknown>)[PSWP_GUARD] = true

  let activeLightbox: PhotoSwipeLightbox | null = null

  function ensurePhotoSwipeCss() {
    if (document.querySelector('link[data-pswp-css="true"]')) return
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = "/static/photoswipe/photoswipe.css"
    link.dataset.pswpCss = "true"
    document.head.appendChild(link)
  }

  async function initPhotoGallery() {
    const grid = document.getElementById("photo-gallery")
    const filtersEl = document.getElementById("photo-filters")
    if (!grid) return

    if (activeLightbox) {
      activeLightbox.destroy()
      activeLightbox = null
    }

    ensurePhotoSwipeCss()

    interface PhotoEntry {
      src: string
      thumb: string
      w: number
      h: number
      alt: string
      category: string
    }

    let photos: PhotoEntry[] = []
    try {
      const res = await fetch("/static/photography-manifest.json")
      if (!res.ok) throw new Error("Failed to load manifest")
      const data = await res.json()
      photos = data.photos ?? []
    } catch {
      grid.innerHTML = '<p class="photo-empty">Could not load photography manifest.</p>'
      return
    }

    if (photos.length === 0) {
      grid.innerHTML = '<p class="photo-empty">No photos yet.</p>'
      return
    }

    const categories = ["All", ...new Set(photos.map((p) => p.category))]
    let currentCategory = "All"

    function renderGrid() {
      if (!grid) return
      const visible =
        currentCategory === "All"
          ? photos
          : photos.filter((p) => p.category === currentCategory)

      grid.innerHTML = ""
      for (const p of visible) {
        const a = document.createElement("a")
        a.className = "photo-item"
        a.href = p.src
        a.dataset.pswpWidth = String(p.w)
        a.dataset.pswpHeight = String(p.h)

        const img = document.createElement("img")
        img.src = p.thumb
        img.alt = p.alt
        img.loading = "lazy"
        img.decoding = "async"
        img.width = p.w
        img.height = p.h

        a.appendChild(img)
        grid.appendChild(a)
      }
    }

    if (filtersEl && categories.length > 2) {
      filtersEl.hidden = false
      filtersEl.innerHTML = ""
      for (const cat of categories) {
        const btn = document.createElement("button")
        btn.type = "button"
        btn.className = "photo-filter-btn" + (cat === currentCategory ? " is-active" : "")
        btn.textContent = cat
        btn.addEventListener("click", () => {
          currentCategory = cat
          for (const b of filtersEl.querySelectorAll(".photo-filter-btn")) {
            b.classList.toggle("is-active", b.textContent === cat)
          }
          renderGrid()
        })
        filtersEl.appendChild(btn)
      }
    }

    renderGrid()

    activeLightbox = new PhotoSwipeLightbox({
      gallery: "#photo-gallery",
      children: "a.photo-item",
      pswpModule: PhotoSwipe,
      bgOpacity: 1,
      bgClickAction: "close",
      tapAction: "close",
      showHideAnimationType: "zoom",
      padding: { top: 24, bottom: 24, left: 24, right: 24 },
    })
    activeLightbox.init()

    const w = window as unknown as { addCleanup?: (fn: () => void) => void }
    if (typeof w.addCleanup === "function") {
      w.addCleanup(() => {
        if (activeLightbox) {
          activeLightbox.destroy()
          activeLightbox = null
        }
      })
    }
  }

  document.addEventListener("nav", () => {
    void initPhotoGallery()
  })
  if (document.readyState !== "loading") {
    void initPhotoGallery()
  } else {
    document.addEventListener("DOMContentLoaded", () => void initPhotoGallery(), { once: true })
  }
}
