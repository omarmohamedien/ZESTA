import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/lib/auth-server';
import { analyzeFridgeImageWithAI, extractGeminiErrorStatus } from '@/lib/ai/gemini';
import { checkRateLimit } from '@/lib/rate-limit';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_BYTES = 5 * 1024 * 1024 * 1.4;

const ScanSchema = z.object({
  base64Data: z.string().min(20),
  mimeType: z.string(),
  language: z.enum(['en', 'ar']).default('en'),
});

export async function POST(req: Request) {
  const user = await verifyBearerRequest(req);
  const rateKey = user ? `scan:${user.uid}` : `scan:${req.headers.get('x-forwarded-for') ?? 'guest'}`;
  const rl = checkRateLimit(rateKey, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many scan requests. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

  try {
    const parsed = ScanSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid image scan payload.' }, { status: 400 });
    }
    const { base64Data, mimeType, language } = parsed.data;
    if (!ALLOWED_MIME.has(mimeType)) {
      return NextResponse.json(
        { error: 'Unsupported image format. Please use JPEG, PNG, or WebP.' },
        { status: 400 },
      );
    }
    if (base64Data.length > MAX_BASE64_BYTES) {
      return NextResponse.json(
        { error: 'Image is too large. Please keep uploads under 5 MB.' },
        { status: 413 },
      );
    }

    const result = await analyzeFridgeImageWithAI({ base64Data, mimeType, language });
    return NextResponse.json({ result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI fridge scan failed.';
    const status = extractGeminiErrorStatus(err);
    return NextResponse.json({ error: message }, { status });
  }
}
