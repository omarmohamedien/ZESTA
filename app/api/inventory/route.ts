import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/lib/auth-server';
import {
  addInventoryRow,
  deleteInventoryRow,
  ensureDatabaseReady,
  fetchUserWorkspace,
  updateInventoryRow,
} from '@/src/db/queries.ts';

const ItemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  nameAr: z.string().trim().max(120).optional(),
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
  quantity: z.number().positive().max(100000),
  unit: z.string().trim().min(1).max(32),
  storageLocation: z.enum(['refrigerator', 'freezer', 'pantry', 'other']),
  purchaseDate: z.string().max(24).optional(),
  expirationDate: z.string().max(24).optional(),
  notes: z.string().max(400).optional(),
});

export async function GET(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ensureDatabaseReady()) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  try {
    const ws = await fetchUserWorkspace(user.uid, user.email ?? `${user.uid}@zesta.local`);
    return NextResponse.json({ inventory: ws.inventory });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ensureDatabaseReady()) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  try {
    const body = await req.json();
    const parsed = ItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid inventory item' }, { status: 400 });
    }
    const created = await addInventoryRow(user.uid, user.email ?? `${user.uid}@zesta.local`, parsed.data);
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ensureDatabaseReady()) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  try {
    const body = (await req.json()) as { id?: string | number; patch?: unknown };
    const idNum = Number(body.id);
    if (!Number.isInteger(idNum) || idNum <= 0) {
      return NextResponse.json({ error: 'Invalid item id' }, { status: 400 });
    }
    const parsed = ItemSchema.partial().safeParse(body.patch);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid update fields' }, { status: 400 });
    }
    const updated = await updateInventoryRow(user.uid, idNum, parsed.data);
    return NextResponse.json({ item: updated });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await verifyBearerRequest(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ensureDatabaseReady()) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  try {
    const url = new URL(req.url);
    const idNum = Number(url.searchParams.get('id'));
    if (!Number.isInteger(idNum) || idNum <= 0) {
      return NextResponse.json({ error: 'Invalid item id' }, { status: 400 });
    }
    await deleteInventoryRow(user.uid, idNum);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}
