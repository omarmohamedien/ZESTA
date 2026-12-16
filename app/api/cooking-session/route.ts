import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/lib/auth-server';
import { ensureDatabaseReady, upsertCookingSessionRow } from '@/src/db/queries.ts';

const SessionSchema = z.object({
  recipeSlug: z.string().min(1).max(160),
  currentStep: z.number().int().min(0).max(100),
  completedSteps: z.array(z.number().int().min(0)),
  startedAt: z.string(),
  completedAt: z.string().optional(),
});

export async function POST(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ensureDatabaseReady()) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  try {
    const parsed = SessionSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid session state' }, { status: 400 });
    await upsertCookingSessionRow(user.uid, user.email ?? `${user.uid}@zesta.local`, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}
