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

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category');
    const year = searchParams.get('year');

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json(
        { success: false, news: [], message: 'Database connection unavailable' },
        { status: 503, headers: NO_CACHE_HEADERS }
      );
    }

    const newsList = await News.find(getPublicNewsFilter())
      .select('_id slug title date year category summary featured order')
      .sort({ order: 1, createdAt: -1 })
      .lean();

    let results = newsList || [];
    if (category && category !== 'All') {
      results = results.filter(
        (n: any) => String(n.category || '').toLowerCase() === category.toLowerCase()
      );
    }
    if (year && year !== 'All') {
      results = results.filter((n: any) => n.year === parseInt(year, 10));
    }

    return NextResponse.json(
      { success: true, news: results },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: any) {
    console.error('MongoDB query error in /api/news:', err.message);
    return NextResponse.json(
      { success: false, news: [], message: 'Failed to load news' },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
