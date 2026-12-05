import React from 'react';
import { connectToDatabase } from '@/lib/mongodb';
import News from '@/models/News';
import NewsClient, { PublicNewsItem } from '@/components/NewsClient';
import { getPublicNewsFilter } from '@/lib/newsVisibility';

export const dynamic = 'force-dynamic';

export default async function NewsPage() {
  let items: PublicNewsItem[] = [];

  try {
    const conn = await connectToDatabase();
    if (conn) {
      const docs = await News.find(getPublicNewsFilter())
        .select('_id slug title date year category summary featured order')
        .sort({ order: 1, createdAt: -1 })
        .lean();

      items = (docs || []).map((doc: any) => ({
        _id: String(doc._id),
        slug: String(doc.slug || ''),
        title: String(doc.title || ''),
        date: String(doc.date || ''),
        year: Number(doc.year) || new Date().getFullYear(),
        category: String(doc.category || 'Press Release'),
        summary: String(doc.summary || ''),
        featured: Boolean(doc.featured),
        order: Number(doc.order) || 0,
      }));
    }
  } catch (err) {
    console.error('Error loading news on server:', err);
  }

  return <NewsClient initialNews={items} />;
}
