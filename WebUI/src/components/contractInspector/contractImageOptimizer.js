/**
 * WebP image optimizer with SHA-256 content-addressable hashing.
 */

export async function optimizeImageToWebP(file, maxDimension = 1600, quality = 0.88) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to decode image data'));
      img.onload = async () => {
        try {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;

          if (w > maxDimension || h > maxDimension) {
            const ratio = Math.min(maxDimension / w, maxDimension / h);
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));
          }

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          const blob = await new Promise((res) => {
            if (typeof canvas.toBlob === 'function') {
              canvas.toBlob((b) => {
                if (b) res(b);
                else res(canvas.toDataURL('image/webp', quality));
              }, 'image/webp', quality);
            } else {
              res(canvas.toDataURL('image/webp', quality));
            }
          });

          let dataUrl = '';
          let arrayBuffer = null;

          if (typeof blob === 'string') {
            dataUrl = blob;
            const parts = dataUrl.split(',');
            const byteString = atob(parts[1]);
            const ab = new ArrayBuffer(byteString.length);
            const ia = new Uint8Array(ab);
            for (let i = 0; i < byteString.length; i++) {
              ia[i] = byteString.charCodeAt(i);
            }
            arrayBuffer = ab;
          } else {
            arrayBuffer = await blob.arrayBuffer();
            dataUrl = await new Promise((resUrl) => {
              const r = new FileReader();
              r.onload = () => resUrl(r.result);
              r.readAsDataURL(blob);
            });
          }

          const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
          const hashArray = Array.from(new Uint8Array(hashBuffer));
          const sha256Hex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
          const shortHash = sha256Hex.slice(0, 16);
          const canonicalFileName = `img_${shortHash}.webp`;

          resolve({
            dataUrl,
            canonicalFileName,
            sha256: sha256Hex,
            shortHash,
            width: w,
            height: h,
            originalSize: file.size,
            optimizedSize: arrayBuffer.byteLength
          });
        } catch (err) {
          reject(err);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
