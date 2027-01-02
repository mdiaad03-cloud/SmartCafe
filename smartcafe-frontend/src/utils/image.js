const MAX_SIDE = 900;
export const MAX_BYTES = 480 * 1024;
const QUALITIES = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35];

async function decode(file) {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(file, { imageOrientation: "from-image" });
  }

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

// Shrinks a photo in the browser so phone pictures fit the upload limit.
// Throws when the file is not a readable image.
export async function preparePhoto(file) {
  const image = await decode(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close?.();

  for (const type of ["image/webp", "image/jpeg"]) {
    if (type === "image/jpeg") {
      // JPEG has no transparency: paint white behind the picture.
      context.globalCompositeOperation = "destination-over";
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }

    for (const quality of QUALITIES) {
      const blob = await toBlob(canvas, type, quality);
      // Browsers that can't encode a type answer with another one.
      if (!blob || blob.type !== type) break;
      if (blob.size <= MAX_BYTES) return blob;
    }
  }

  throw new Error("image must be at most 500 KB");
}
