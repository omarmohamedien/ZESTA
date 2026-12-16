import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/lib/auth-server';
import { addFeedbackRow, ensureDatabaseReady } from '@/src/db/queries.ts';

const Schema = z.object({
  recipeSlug: z.string().min(1).max(160),
  rating: z.number().int().min(1).max(5).optional(),
  feedbackType: z.enum(['cooked', 'liked', 'disliked', 'saved']),
  notes: z.string().max(400).optional(),
});

export async function POST(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ensureDatabaseReady()) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid feedback' }, { status: 400 });
    await addFeedbackRow(user.uid, user.email ?? `${user.uid}@zesta.local`, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}
