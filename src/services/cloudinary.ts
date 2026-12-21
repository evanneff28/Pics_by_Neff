const CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? '').trim();
const UPLOAD_PRESET = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET ?? '').trim();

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
  folder: 'sports' | 'cars' | 'portraits' | 'logo'
): Promise<string> {
  if (!isCloudinaryConfigured()) {
    throw new Error('Cloudinary is not configured.');
  }

  // Pass already-hosted HTTPS URLs straight through
  if (!imageDataUrl.startsWith('data:image/')) {
    return imageDataUrl;
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUD_NAME)}/image/upload`;
  const formData = new FormData();
  formData.append('file', dataUrlToBlob(imageDataUrl), `photo-${Date.now()}.jpg`);
  formData.append('upload_preset', UPLOAD_PRESET);
  formData.append('folder', `pics-by-neff/${folder}`);

  const response = await fetch(endpoint, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    let reason = `Cloudinary upload failed (${response.status}).`;
    try {
      const payload = (await response.json()) as { error?: { message?: string } };
      if (payload?.error?.message) {
        reason = `Cloudinary: ${payload.error.message}`;
      }
    } catch {
      // ignore parse failure
    }
    throw new Error(reason);
  }

  const data = (await response.json()) as { secure_url?: string };
  if (!data.secure_url) {
    throw new Error('Cloudinary did not return an image URL.');
  }

  return optimizeCloudinaryUrl(data.secure_url);
}
