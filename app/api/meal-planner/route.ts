import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/lib/auth-server';
import { ensureDatabaseReady, fetchUserWorkspace, replaceMealPlansRows } from '@/src/db/queries.ts';

const EntrySchema = z.object({
  id: z.string(),
  planDate: z.string().min(8).max(16),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  recipeSlug: z.string().min(1).max(160),
  recipeTitle: z.string().min(1).max(200),
  recipeTitleAr: z.string().max(200).optional(),
  servings: z.number().int().min(1).max(24),
});

export async function GET(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ensureDatabaseReady()) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  try {
    const ws = await fetchUserWorkspace(user.uid, user.email ?? `${user.uid}@zesta.local`);
    return NextResponse.json({ entries: ws.mealPlans });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ensureDatabaseReady()) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  try {
    const parsed = z.object({ entries: z.array(EntrySchema) }).safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid meal plan' }, { status: 400 });
    await replaceMealPlansRows(user.uid, user.email ?? `${user.uid}@zesta.local`, parsed.data.entries);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}
