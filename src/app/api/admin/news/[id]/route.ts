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

interface Context {
  params: { id: string };
}

// GET single article
export async function GET(req: NextRequest, { params }: Context) {
  if (!(await isAdminAuthenticatedAsync(req))) return unauthorized();
  const conn = await connectToDatabase();
  if (!conn) {
    return NextResponse.json({ success: false, message: 'Database connection unavailable' }, { status: 503 });
  }

  const isObjectId = /^[0-9a-fA-F]{24}$/.test(params.id);
  let article: any = isObjectId ? await News.findById(params.id).lean() : null;

  if (!article) {
    article = await News.findOne({ slug: params.id }).lean();
  }

  if (!article) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });
  return NextResponse.json({ success: true, article });
}

// PATCH update article
export async function PATCH(req: NextRequest, { params }: Context) {
  const sessionUser = await getSessionUser(req);
  if (!sessionUser) return unauthorized();
  try {
    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json({ success: false, message: 'Database connection unavailable' }, { status: 503 });
    }

    const body = await req.json();
    if (body.contentHtml) {
      body.contentHtml = sanitizeHtml(body.contentHtml);
    }
    if (body.summary) {
      body.summary = sanitizeHtml(body.summary);
    }
    if (Array.isArray(body.bodyParagraphs)) {
      body.bodyParagraphs = body.bodyParagraphs.map((p: string) => sanitizeHtml(p));
    }
    if (body.status !== undefined) {
      if (!['published', 'scheduled', 'draft'].includes(body.status)) {
        return NextResponse.json({ success: false, message: 'Invalid status' }, { status: 400 });
      }
      if (body.status === 'scheduled') {
        if (!body.scheduledAt || isNaN(Date.parse(body.scheduledAt))) {
          return NextResponse.json(
            { success: false, message: 'Please select a valid scheduled date and time.' },
            { status: 400 }
          );
        }
        body.scheduledAt = new Date(body.scheduledAt);
      } else {
        body.scheduledAt = null;
      }
    }
    // Always stamp server-verified updater identity
    body.updatedByUsername = sessionUser.username;
    body.updatedByName = sessionUser.fullName;
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(params.id);

    let article = null;
    if (isObjectId) {
      article = await News.findByIdAndUpdate(params.id, body, { new: true });
    } else {
      article = await News.findOneAndUpdate({ slug: params.id }, body, { new: true });
    }

    if (!article) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });

    revalidatePath('/');
    revalidatePath('/news');
    revalidatePath(`/news/${article.slug}`);

    return NextResponse.json({ success: true, article });
  } catch (err: any) {
    console.error('Error updating news article:', err);
    return NextResponse.json({ success: false, message: err?.message || 'Failed to update article' }, { status: 500 });
  }
}

// DELETE article
export async function DELETE(req: NextRequest, { params }: Context) {
  if (!(await isAdminAuthenticatedAsync(req))) return unauthorized();
  const conn = await connectToDatabase();
  if (!conn) {
    return NextResponse.json({ success: false, message: 'Database connection unavailable' }, { status: 503 });
  }

  const isObjectId = /^[0-9a-fA-F]{24}$/.test(params.id);
  let result = null;
  if (isObjectId) {
    result = await News.findByIdAndDelete(params.id);
  } else {
    result = await News.findOneAndDelete({ slug: params.id });
  }

  if (!result) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });

  revalidatePath('/');
  revalidatePath('/news');
  if (result.slug) revalidatePath(`/news/${result.slug}`);

  return NextResponse.json({ success: true, message: 'Deleted' });
}
