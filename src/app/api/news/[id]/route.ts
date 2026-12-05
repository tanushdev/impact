import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import News from '@/models/News';
import { getPublicNewsFilter } from '@/lib/newsVisibility';

export const dynamic = 'force-dynamic';

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  try {
    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json(
        { success: false, message: 'Database connection unavailable' },
        { status: 503, headers: NO_CACHE_HEADERS }
      );
    }

    const isObjectId = /^[0-9a-fA-F]{24}$/.test(id);
    const orClauses: any[] = [{ slug: id }, { slug: id.toLowerCase() }];
    if (isObjectId) {
      orClauses.push({ _id: id });
    }

    const article = await News.findOne({
      $and: [getPublicNewsFilter(), { $or: orClauses }],
    }).lean();
    if (!article) {
      return NextResponse.json(
        { success: false, message: 'Article not found' },
        { status: 404, headers: NO_CACHE_HEADERS }
      );
    }

    return NextResponse.json({ success: true, article }, { headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    console.error('MongoDB query error in /api/news/[id]:', err.message);
    return NextResponse.json(
      { success: false, message: 'Failed to load article' },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

