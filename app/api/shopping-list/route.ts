import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/lib/auth-server';
import {
  ensureDatabaseReady,
  fetchUserWorkspace,
  replaceShoppingListRows,
} from '@/src/db/queries.ts';

const ItemSchema = z.object({
  id: z.string(),
  ingredientName: z.string().min(1).max(120),
  ingredientNameAr: z.string().max(120).optional(),
  quantity: z.number().positive(),
  unit: z.string().min(1).max(32),
  category: z.enum([
    'Vegetables',
    'Fruits',
    'Meat',
    'Poultry',
    'Seafood',
    'Dairy',
    'Grains',
    'Legumes',
    'Spices',
    'Oils',
    'Sauces',
    'Baking',
    'Other',
  ]),
  purchased: z.boolean(),
  sourceRecipeSlug: z.string().optional(),
});

const PutSchema = z.object({ items: z.array(ItemSchema) });

export async function GET(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ensureDatabaseReady()) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  try {
    const ws = await fetchUserWorkspace(user.uid, user.email ?? `${user.uid}@zesta.local`);
    return NextResponse.json({ items: ws.shoppingList });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ensureDatabaseReady()) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  try {
    const parsed = PutSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: 'Invalid shopping list' }, { status: 400 });
    await replaceShoppingListRows(user.uid, user.email ?? `${user.uid}@zesta.local`, parsed.data.items);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}
