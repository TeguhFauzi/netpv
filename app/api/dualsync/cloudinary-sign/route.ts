import { NextResponse } from 'next/server';
import { createHash } from 'crypto';

// Server-side Cloudinary signature endpoint for SIGNED uploads.
//
// This avoids needing an "unsigned" upload preset. The API Secret stays on the
// server and is never sent to the browser. The client requests a short-lived
// signature, then uploads the file directly to Cloudinary with it.
//
// Required env vars (NO NEXT_PUBLIC_ prefix — these must stay server-side):
//   CLOUDINARY_CLOUD_NAME=kh8tka7v
//   CLOUDINARY_API_KEY=891772412685687
//   CLOUDINARY_API_SECRET=<your-api-secret>

export async function POST(request: Request) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json(
      { error: 'Cloudinary server env belum lengkap.' },
      { status: 500 }
    );
  }

  let folder = '';
  try {
    const body = await request.json();
    folder = typeof body?.folder === 'string' ? body.folder : '';
  } catch {
    /* folder optional */
  }

  const timestamp = Math.round(Date.now() / 1000);

  // Params to sign, sorted alphabetically by key. Only include what the client
  // will actually send (besides file, api_key, resource_type, cloud_name).
  const params: Record<string, string | number> = { timestamp };
  if (folder) params.folder = folder;

  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  const signature = createHash('sha1')
    .update(toSign + apiSecret)
    .digest('hex');

  return NextResponse.json({
    signature,
    timestamp,
    apiKey,
    cloudName,
    folder
  });
}
