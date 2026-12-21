const DEFAULT_CLOUD_NAME = 'ejs3bokg';
const DEFAULT_UPLOAD_PRESET = 'Pics By Neff';

const CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? '').trim() || DEFAULT_CLOUD_NAME;
const UPLOAD_PRESET =
  (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET ?? '').trim() || DEFAULT_UPLOAD_PRESET;

export function isCloudinaryConfigured(): boolean {
  return Boolean(CLOUD_NAME && UPLOAD_PRESET);
}

function optimizeCloudinaryUrl(rawUrl: string): string {
  if (!rawUrl.includes('/image/upload/')) return rawUrl;
  if (rawUrl.includes('/image/upload/f_auto,q_auto/')) return rawUrl;
  return rawUrl.replace('/image/upload/', '/image/upload/f_auto,q_auto/');
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function uploadImageToCloudinary(
  imageDataUrl: string,
  folder: 'sports' | 'cars' | 'portraits' | 'logo',
  onByteProgress?: (fraction: number) => void
): Promise<string> {
  if (!isCloudinaryConfigured()) {
    throw new Error('Cloudinary is not configured.');
  }

  // Pass already-hosted HTTPS URLs straight through
  if (!imageDataUrl.startsWith('data:image/')) {
    onByteProgress?.(1);
    return imageDataUrl;
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUD_NAME)}/image/upload`;
  const formData = new FormData();
  formData.append('file', dataUrlToBlob(imageDataUrl), `photo-${Date.now()}.jpg`);
  formData.append('upload_preset', UPLOAD_PRESET);
  formData.append('folder', `pics-by-neff/${folder}`);

  const responseText = await new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint);
    xhr.timeout = 30000;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        // Reserve final 5% of each photo for Cloudinary's server response
        onByteProgress?.(Math.min(0.95, (event.loaded / event.total) * 0.95));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onByteProgress?.(1);
        resolve(xhr.responseText);
        return;
      }
      let reason = `Cloudinary upload failed (${xhr.status}).`;
      try {
        const payload = JSON.parse(xhr.responseText) as { error?: { message?: string } };
        if (payload?.error?.message) {
          reason = `Cloudinary: ${payload.error.message}`;
        }
      } catch {
        // ignore parse failure
      }
      reject(new Error(reason));
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading photo to Cloudinary.'));
    };

    xhr.ontimeout = () => {
      reject(new Error('Cloudinary upload timed out. Check your connection and try a smaller batch.'));
    };

    xhr.send(formData);
  });

  const data = JSON.parse(responseText) as { secure_url?: string };
  if (!data.secure_url) {
    throw new Error('Cloudinary did not return an image URL.');
  }

  return optimizeCloudinaryUrl(data.secure_url);
}
