import React from 'react';
import { connectToDatabase } from '@/lib/mongodb';
import News from '@/models/News';
import HomeClient, { HomeNewsItem } from '@/components/HomeClient';
import { getPublicNewsFilter } from '@/lib/newsVisibility';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let latestNews: HomeNewsItem[] = [];

  try {
    const conn = await connectToDatabase();
    if (conn) {
      const docs = await News.find(getPublicNewsFilter())
        .select('_id slug title date category summary')
        .sort({ order: 1, createdAt: -1 })
        .limit(3)
        .lean();

      latestNews = (docs || []).map((doc: any) => ({
        _id: String(doc._id),
        slug: String(doc.slug || ''),
        title: String(doc.title || ''),
        date: String(doc.date || ''),
        category: String(doc.category || 'Press Release'),
        summary: String(doc.summary || ''),
      }));
    }
  } catch (err) {
    console.error('Error loading latest news for HomePage:', err);
  }

  return <HomeClient latestNews={latestNews} />;
}
