/**
 * Resize and compress coral photos client-side before upload to reduce
 * bandwidth usage on weak coastal mobile connections.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1280,
  quality = 0.85
): Promise<File> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      const { naturalWidth: w, naturalHeight: h } = img;
      if (!w || !h) {
        resolve(file);
        return;
      }

      const longest = Math.max(w, h);
      const needsResize = longest > maxDimension;
      const scale = needsResize ? maxDimension / longest : 1;
      const targetW = Math.round(w * scale);
      const targetH = Math.round(h * scale);

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, targetW, targetH);

      const outputMime = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
      const outputExt = outputMime === 'image/webp' ? '.webp' : '.jpg';

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          // Keep original if no resize happened and compressed output isn't smaller
          if (!needsResize && blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '') || 'coral';
          resolve(new File([blob], `${baseName}${outputExt}`, { type: outputMime }));
        },
        outputMime,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}
