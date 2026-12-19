export async function prepareOrganisationImage(file) {
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Choose an image smaller than 25 MB.');
  }

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error('Your browser could not open this image. Try converting it to PNG or JPEG.');
    }

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context || !image.naturalWidth || !image.naturalHeight) {
      throw new Error('Could not prepare this image. Try another file.');
    }

    // Store a small, static image while preserving its aspect ratio and transparency.
    for (const maxSize of [1024, 768, 512, 256, 128]) {
      const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const logo = canvas.toDataURL('image/webp', 0.85);
      if (logo.length <= 256 * 1024) return logo;
    }
    throw new Error('Could not reduce the image to the upload size limit.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
