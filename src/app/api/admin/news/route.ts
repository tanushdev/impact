import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { connectToDatabase } from '@/lib/mongodb';
import News from '@/models/News';
import { isAdminAuthenticatedAsync, getSessionUser } from '@/lib/adminAuth';
import { sanitizeHtml } from '@/lib/contentRenderer';

export const dynamic = 'force-dynamic';

function unauthorized() {
  return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

// GET all news items for admin
export async function GET(req: NextRequest) {
  if (!(await isAdminAuthenticatedAsync(req))) return unauthorized();

  try {
    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json(
        { success: false, news: [], message: 'Database connection unavailable' },
        { status: 503 }
      );
    }
    const news = await News.find({}).sort({ order: 1, createdAt: -1 }).lean();
    return NextResponse.json({ success: true, news: news || [] });
  } catch (err: any) {
    console.error('Error fetching admin news:', err.message);
    return NextResponse.json(
      { success: false, news: [], message: 'Failed to load news from database' },
      { status: 500 }
    );
  }
}

// POST create new article
export async function POST(req: NextRequest) {
  const sessionUser = await getSessionUser(req);
  if (!sessionUser) return unauthorized();

  try {
    const body = await req.json();

    const {
      title,
      slug,
      date,
      year,
      category = 'Press Release',
      summary,
      coverImage = '',
      contentHtml = '',
      bodyParagraphs = [],
      images = [],
      bulletPoints = [],
      pdfAttachment = { url: '', name: '', title: '' },
      author = 'Impact Energies Corporate',
      readTime = '3 min read',
      featured = false,
      order = 0,
      status = 'published',
      scheduledAt = null,
    } = body;

    if (!title || !date || !summary) {
      return NextResponse.json(
        { success: false, message: 'Title, date and summary are required' },
        { status: 400 }
      );
    }

    const validStatus = ['published', 'scheduled', 'draft'].includes(status) ? status : 'published';
    let parsedScheduledAt: Date | null = null;
    if (validStatus === 'scheduled') {
      if (!scheduledAt || isNaN(Date.parse(scheduledAt))) {
        return NextResponse.json(
          { success: false, message: 'Please select a valid scheduled date and time.' },
          { status: 400 }
        );
      }
      parsedScheduledAt = new Date(scheduledAt);
    }

    const finalSlug = slug ? slugify(slug) : slugify(title);

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json(
        { success: false, message: 'Database connection unavailable' },
        { status: 503 }
      );
    }

    // Check slug uniqueness
    const existing = await News.findOne({ slug: finalSlug });
    const uniqueSlug = existing ? `${finalSlug}-${Date.now().toString().slice(-4)}` : finalSlug;

    const article = await News.create({
      title,
      slug: uniqueSlug,
      date,
      year: year || parseInt(date.split('-')[0]) || new Date().getFullYear(),
      category,
      summary: sanitizeHtml(summary),
      coverImage,
      contentHtml: sanitizeHtml(contentHtml),
      bodyParagraphs: (bodyParagraphs.length > 0 ? bodyParagraphs : [summary]).map((p: string) => sanitizeHtml(p)),
      images,
      bulletPoints,
      pdfAttachment,
      author,
      readTime,
      featured: Boolean(featured),
      order: Number(order) || 0,
      status: validStatus,
      scheduledAt: parsedScheduledAt,
      createdByUsername: sessionUser.username,
      createdByName: sessionUser.fullName,
      createdByRole: sessionUser.role === 'admin' ? 'Admin' : (sessionUser.roleTitle || 'Employee'),
      updatedByUsername: sessionUser.username,
      updatedByName: sessionUser.fullName,
    });

    revalidatePath('/');
    revalidatePath('/news');
    revalidatePath(`/news/${article.slug}`);

    return NextResponse.json({ success: true, article }, { status: 201 });
  } catch (err: any) {
    console.error('Error creating news article:', err);
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to create article' },
      { status: 500 }
    );
  }
}
