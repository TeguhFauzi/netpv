// Cloudinary SIGNED upload helper for the DualSync live chat.
//
// The browser first asks our server (/api/dualsync/cloudinary-sign) for a
// short-lived signature, then uploads the file directly to Cloudinary. This
// keeps the API Secret on the server and does NOT require an unsigned preset.
//
// Server-only env (see app/api/dualsync/cloudinary-sign/route.ts):
//   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET

import { MediaKind } from './chatMedia';

export interface CloudinaryUploadResult {
  /** CDN URL to the uploaded asset (served over https). */
  url: string;
  /** Cloudinary public_id — stored so the asset can be referenced/deleted later. */
  publicId: string;
  /** Byte size reported by Cloudinary. */
  bytes: number;
  /** 'image' | 'video' */
  kind: MediaKind;
}

interface SignResponse {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder: string;
}

/**
 * Upload a single file to Cloudinary using a server-generated signature.
 *
 * Uses XMLHttpRequest (not fetch) so we can report upload progress, matching
 * the previous Firebase Storage behaviour.
 *
 * @param file       the image/video to upload
 * @param folder     logical folder inside Cloudinary (e.g. couples/<id>/chat)
 * @param onProgress optional 0-100 progress callback
 */
export async function uploadToCloudinary(
  file: File,
  folder: string,
  onProgress?: (percent: number) => void
): Promise<CloudinaryUploadResult> {
  // 1. Ask our server to sign this upload.
  const signRes = await fetch('/api/dualsync/cloudinary-sign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ folder })
  });

  if (!signRes.ok) {
    let message = 'Gagal memulai upload (signature).';
    try {
      const err = await signRes.json();
      if (err?.error) message = err.error;
    } catch {
      /* keep default */
    }
    throw new Error(message);
  }

  const {
    signature,
    timestamp,
    apiKey,
    cloudName,
    folder: signedFolder
  } = (await signRes.json()) as SignResponse;

  // 2. Upload directly to Cloudinary with the signature.
  //    `auto` handles both images and videos on one endpoint.
  const endpoint = `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`;

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);
  if (signedFolder) form.append('folder', signedFolder);

  return new Promise<CloudinaryUploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint);

    xhr.upload.onprogress = (e) => {
      if (onProgress && e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          resolve({
            url: data.secure_url as string,
            publicId: data.public_id as string,
            bytes: (data.bytes as number) ?? file.size,
            kind: data.resource_type === 'video' ? 'video' : 'image'
          });
        } catch {
          reject(new Error('Respons Cloudinary tidak valid.'));
        }
      } else {
        let message = `Upload gagal (HTTP ${xhr.status}).`;
        try {
          const err = JSON.parse(xhr.responseText);
          if (err?.error?.message) message = err.error.message;
        } catch {
          /* keep default message */
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => reject(new Error('Gagal terhubung ke Cloudinary.'));
    xhr.send(form);
  });
}
