const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_SIZE_PX = 800;

/**
 * Shrinks a photo picked in the browser to a JPEG data URL small enough to upload.
 * Throws an error whose message can be shown to the player.
 */
export async function compressPhoto(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("Image file is too large. Please select a photo under 10MB.");
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error("This photo could not be opened. Please choose a JPG or PNG image."));
      image.src = url;
    });

    const scale = Math.min(1, MAX_SIZE_PX / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This photo could not be opened. Please try another one.");
    // JPEG has no transparency, so see-through areas would turn black.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}
