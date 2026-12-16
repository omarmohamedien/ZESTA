import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/lib/auth-server';
import { ensureDatabaseReady, saveDailyRecommendationRow } from '@/src/db/queries.ts';

const Schema = z.object({
  recipeSlug: z.string().min(1).max(160),
  date: z.string().min(8).max(16),
  timezone: z.string().min(1).max(64).default('UTC'),
});

export async function POST(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ensureDatabaseReady()) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid daily recipe payload' }, { status: 400 });
    const record = await saveDailyRecommendationRow(
      user.uid,
      user.email ?? `${user.uid}@zesta.local`,
      parsed.data.recipeSlug,
      parsed.data.date,
      parsed.data.timezone,
    );
    return NextResponse.json({ record });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}
