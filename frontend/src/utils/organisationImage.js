/**
 * A logo is stored in one of two shapes, and its proportions alone say which:
 *  - full: the company's own logo, usually with its name, in its natural shape on a see-through background;
 *  - square: an icon tile, shown next to the organisation name.
 */
export const RECOMMENDED_LOGO_SIZE = 512;
const EXPORT_SIZES = [256, 192, 128];
const WORKING_SIZE = 1200;
const FULL_WIDTHS = [480, 360, 240];
const MAX_LENGTH = 256 * 1024;
const TARGET_LENGTH = 28 * 1024; // about 20 KB once decoded; the logo travels with every branding read

export async function loadOrganisationImage(source) {
  const isFile = typeof source !== 'string';
  if (isFile && source.size > 25 * 1024 * 1024) throw new Error('Choose an image smaller than 25 MB.');

  const url = isFile ? URL.createObjectURL(source) : source;
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error('Your browser could not open this image. Try converting it to PNG or JPEG.');
    }
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('Could not prepare this image. Try another file.');
    return prepareSource(image);
  } finally {
    if (isFile) URL.revokeObjectURL(url);
  }
}

/** Logo files can be 10,000 px wide, so the editor works on one reduced copy. */
function prepareSource(image) {
  const { naturalWidth: originalWidth, naturalHeight: originalHeight } = image;
  const scale = Math.min(1, WORKING_SIZE / Math.max(originalWidth, originalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(originalWidth * scale));
  canvas.height = Math.max(1, Math.round(originalHeight * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Could not prepare this image. Try another file.');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { width, height } = canvas;
  return { canvas, width, height, originalWidth, originalHeight, ...inspectPixels(context.getImageData(0, 0, width, height).data, width, height) };
}

/** Finds the drawn part of an image: `trim` leaves out white or see-through margins. */
export function inspectPixels(data, width, height) {
  const empty = (x, y) => {
    const i = (y * width + x) * 4;
    return data[i + 3] < 16 || (data[i] > 246 && data[i + 1] > 246 && data[i + 2] > 246);
  };
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (empty(x, y)) continue;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  const visible = right >= 0;
  const cornersEmpty = [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]].filter(([x, y]) => empty(x, y)).length >= 3;
  return {
    visible,
    // Artwork on an empty background is a logo; a picture that reaches its corners is a photo.
    looksLikeLogo: visible && cornersEmpty,
    trim: visible ? { x: left, y: top, w: right - left + 1, h: bottom - top + 1 } : { x: 0, y: 0, w: width, h: height },
  };
}

/** Output size of a full logo. A nearly square one gets a little side room, so it is not mistaken for an icon. */
export function fullLogoBox(trim, maxWidth) {
  const scale = Math.min(1, maxWidth / trim.w, (maxWidth * 0.6) / trim.h);
  const w = Math.max(1, Math.round(trim.w * scale)), h = Math.max(1, Math.round(trim.h * scale));
  const width = Math.abs(w / h - 1) < 0.06 ? Math.ceil(h * 1.08) : w;
  return { width, height: h, x: Math.round((width - w) / 2), w, h };
}

export function drawFullLogo(canvas, maxWidth, image) {
  const box = fullLogoBox(image.trim, maxWidth);
  canvas.width = box.width;
  canvas.height = box.height;
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  const { x, y, w, h } = image.trim;
  context.drawImage(image.canvas, x, y, w, h, box.x, 0, box.w, box.h);
}

export function exportFullLogo(image) {
  const canvas = document.createElement('canvas');
  let logo = '';
  for (const width of FULL_WIDTHS) {
    drawFullLogo(canvas, width, image);
    // Safari writes PNG here, which also keeps the see-through background.
    logo = canvas.toDataURL('image/webp', 0.9);
    if (logo.length <= TARGET_LENGTH * 2) break;
  }
  if (logo.length > MAX_LENGTH) throw new Error('Could not reduce the image to the upload size limit.');
  return logo;
}

/** 'full', 'square' or '' (no usable logo). Screens lay themselves out by this. */
export async function logoShape(logo) {
  if (!logo) return '';
  const image = new Image();
  image.src = logo;
  try { await image.decode(); } catch { return ''; }
  return Math.abs(image.naturalWidth / image.naturalHeight - 1) > 0.05 ? 'full' : 'square';
}

/** Zoom 1 shows the whole image inside the square; this zoom covers the square completely. */
export function fillZoom(width, height) {
  return Math.max(width, height) / Math.min(width, height);
}

/** Image box inside a square of side 1. Offsets are limited so the image never leaves a gap it could cover. */
export function placeLogo(width, height, { zoom, x, y }) {
  const w = (width / Math.max(width, height)) * zoom;
  const h = (height / Math.max(width, height)) * zoom;
  const limit = (size, offset) => Math.max(-Math.abs(size - 1) / 2, Math.min(Math.abs(size - 1) / 2, offset));
  const offsetX = limit(w, x), offsetY = limit(h, y);
  return { w, h, x: offsetX, y: offsetY, left: (1 - w) / 2 + offsetX, top: (1 - h) / 2 + offsetY };
}

/** Photos start filled; very wide or tall images are usually wordmarks, which cropping would cut. */
export function startingZoom(width, height) {
  const fill = fillZoom(width, height);
  return fill <= 2 ? fill : 1;
}

export function logoAdvice({ originalWidth, originalHeight, visible, looksLikeLogo }, full) {
  const size = `${originalWidth} × ${originalHeight} px`;
  if (full && !visible) return { ok: false, text: `${size}. This logo is white and will not show on the white header. Choose Icon with a dark background.` };
  if (full && originalWidth < 240) return { ok: false, text: `${size}. This image is small and may look blurry. Use one at least 600 px wide.` };
  if (full && !looksLikeLogo) return { ok: false, text: `${size}. This looks like a photo. Icon usually suits photos better.` };
  if (full) return { ok: true, text: `${size}. This works well as a full logo.` };
  if (Math.min(originalWidth, originalHeight) < 128) return { ok: false, text: `${size}. This image is small and may look blurry. Use ${RECOMMENDED_LOGO_SIZE} × ${RECOMMENDED_LOGO_SIZE} px if you can.` };
  if (fillZoom(originalWidth, originalHeight) > 1.05) return { ok: false, text: `${size}. This image is not square, so choose how it should fit.` };
  return { ok: true, text: `${size}. This shape fits well.` };
}

export function drawLogo(canvas, size, image, view, background) {
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not prepare this image. Try another file.');
  const box = placeLogo(image.width, image.height, view);
  context.imageSmoothingQuality = 'high';
  context.fillStyle = background;
  context.fillRect(0, 0, size, size);
  context.drawImage(image.canvas, box.left * size, box.top * size, box.w * size, box.h * size);
}

export function exportLogo(image, view, background) {
  const canvas = document.createElement('canvas');
  let logo = '';
  for (const size of EXPORT_SIZES) {
    drawLogo(canvas, size, image, view, background);
    logo = canvas.toDataURL('image/webp', 0.88);
    // Safari cannot write WebP and answers with a large PNG. The tile is opaque, so JPEG loses nothing.
    if (!logo.startsWith('data:image/webp')) logo = canvas.toDataURL('image/jpeg', 0.88);
    if (logo.length <= TARGET_LENGTH) break;
  }
  return logo;
}
