import { FilePath, joinSegments, slugifyFilePath } from "../../util/path"
import { QuartzEmitterPlugin } from "../types"
import path from "path"
import fs from "fs"
import sharp from "sharp"
import { glob } from "../../util/glob"

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"])
const THUMB_MAX_WIDTH = 900
const THUMB_QUALITY = 82

interface PhotoEntry {
  src: string
  thumb: string
  w: number
  h: number
  alt: string
  category: string
}

function formatAlt(filename: string): string {
  return path
    .basename(filename, path.extname(filename))
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function formatCategory(relFromPhotoDir: string): string {
  const dir = path.dirname(relFromPhotoDir)
  if (dir === "." || dir === "") return "General"
  return dir
    .split(/[\\/]/)
    .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1))
    .join(" / ")
}

export const Photography: QuartzEmitterPlugin = () => ({
  name: "Photography",
  async *emit(ctx) {
    const { argv } = ctx

    // 1. Copy PhotoSwipe distribution files into public/static/photoswipe/
    const pswpDistDir = path.resolve(process.cwd(), "node_modules/photoswipe/dist")
    const pswpOutDir = joinSegments(argv.output, "static", "photoswipe") as FilePath
    const pswpFiles = [
      "photoswipe.css",
      "photoswipe.esm.min.js",
      "photoswipe-lightbox.esm.min.js",
    ]
    if (fs.existsSync(pswpDistDir)) {
      await fs.promises.mkdir(pswpOutDir, { recursive: true })
      for (const file of pswpFiles) {
        const src = path.join(pswpDistDir, file)
        if (fs.existsSync(src)) {
          const dest = joinSegments(pswpOutDir, file) as FilePath
          await fs.promises.copyFile(src, dest)
          yield dest
        }
      }
    }

    // 2. Scan photography/ in the content directory for images
    const photoRoot = joinSegments(argv.directory, "photography")
    const photos: PhotoEntry[] = []

    if (fs.existsSync(photoRoot)) {
      const allFiles = await glob("**", photoRoot, ["**/*.md", "**/_thumbs/**"])
      const imageFiles = allFiles
        .filter((fp) => IMAGE_EXTENSIONS.has(path.extname(fp).toLowerCase()))
        .sort()

      const thumbsOutRoot = joinSegments(argv.output, "static", "photography-thumbs") as FilePath
      await fs.promises.mkdir(thumbsOutRoot, { recursive: true })

      for (const relFp of imageFiles) {
        const absSrc = path.join(photoRoot, relFp)
        const vaultRelFp = joinSegments("photography", relFp) as FilePath
        const sluggedOriginal = slugifyFilePath(vaultRelFp)

        // Read metadata accounting for EXIF orientation
        const img = sharp(absSrc).rotate()
        const meta = await img.metadata()
        // sharp().rotate() applies EXIF orientation on output; swap w/h for orientations 5-8
        const isRotated = meta.orientation !== undefined && meta.orientation >= 5
        const w = (isRotated ? meta.height : meta.width) ?? 1600
        const h = (isRotated ? meta.width : meta.height) ?? 1200

        const thumbSlug = slugifyFilePath(relFp as FilePath).replace(/\.[^.]+$/, ".webp")
        const thumbDest = joinSegments(thumbsOutRoot, thumbSlug) as FilePath
        await fs.promises.mkdir(path.dirname(thumbDest), { recursive: true })

        await sharp(absSrc)
          .rotate()
          .resize({ width: THUMB_MAX_WIDTH, withoutEnlargement: true })
          .webp({ quality: THUMB_QUALITY })
          .toFile(thumbDest)

        yield thumbDest

        photos.push({
          src: `/${sluggedOriginal}`,
          thumb: `/static/photography-thumbs/${thumbSlug}`,
          w,
          h,
          alt: formatAlt(relFp),
          category: formatCategory(relFp),
        })
      }
    }

    // 3. Emit manifest JSON
    const manifestDest = joinSegments(
      argv.output,
      "static",
      "photography-manifest.json",
    ) as FilePath
    await fs.promises.mkdir(path.dirname(manifestDest), { recursive: true })
    await fs.promises.writeFile(manifestDest, JSON.stringify({ photos }, null, 2))
    yield manifestDest
  },
  async *partialEmit() {},
})
