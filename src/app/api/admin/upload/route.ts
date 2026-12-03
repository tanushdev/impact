import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticatedAsync } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB for images
const MAX_PDF_SIZE = 3 * 1024 * 1024; // 3MB for PDFs (keeps base64 under Vercel 4.5MB limit)

function validateMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 5) return false;

  // PDF: %PDF-
  if (mimeType === 'application/pdf') {
    return (
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d
    );
  }

  if (buffer.length < 12) return false;

  // JPEG: FF D8 FF
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  // WebP: RIFF (bytes 0-3) ... WEBP (bytes 8-11)
  if (mimeType === 'image/webp') {
    const isRiff =
      buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46;
    const isWebp =
      buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50;
    return isRiff && isWebp;
  }

  return false;
}

export async function POST(req: NextRequest) {
  const isAuth = await isAdminAuthenticatedAsync(req);
  if (!isAuth) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ success: false, message: 'No file uploaded' }, { status: 400 });
    }

    const mimeType = (file.type || '').toLowerCase();
    const isPdf = mimeType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const normalizedMime = isPdf ? 'application/pdf' : mimeType;

    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Unsupported file type. Only JPEG, PNG, WebP images and PDF documents are permitted.',
        },
        { status: 400 }
      );
    }

    if (isPdf && file.size > MAX_PDF_SIZE) {
      return NextResponse.json(
        { success: false, message: 'PDF is too large. Maximum allowed PDF upload size is 3MB.' },
        { status: 400 }
      );
    }

    if (!isPdf && file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, message: 'File is too large. Maximum allowed size is 5MB.' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Validate actual file signature (magic bytes) to prevent disguised files
    const isValidSignature = validateMagicBytes(buffer, normalizedMime);
    if (!isValidSignature) {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid file signature. The file content does not match the declared format.',
        },
        { status: 400 }
      );
    }

    const base64Data = `data:${normalizedMime};base64,${buffer.toString('base64')}`;

    return NextResponse.json({
      success: true,
      url: base64Data,
      filename: file.name.replace(/[^a-zA-Z0-9._-]/g, '_'),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Image upload failed' },
      { status: 500 }
    );
  }
}
