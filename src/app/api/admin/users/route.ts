import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import AdminUser from '@/models/AdminUser';
import { getSessionUser } from '@/lib/adminAuth';
import { hashPassword } from '@/lib/passwordHash';

export const dynamic = 'force-dynamic';

function forbidden() {
  return NextResponse.json(
    { success: false, message: 'Only the Master Administrator can manage employee accounts.' },
    { status: 403 }
  );
}

export async function GET(req: NextRequest) {
  const sessionUser = await getSessionUser(req);
  if (!sessionUser) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }
  if (sessionUser.role !== 'admin') return forbidden();

  try {
    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }
    const users = await AdminUser.find({ role: { $ne: 'admin' } }, { passwordHash: 0 })
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json({ success: true, users });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to load employees' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await getSessionUser(req);
  if (!sessionUser) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }
  if (sessionUser.role !== 'admin') return forbidden();

  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.fullName || '').trim();
    const roleTitle = String(body.roleTitle || 'Media & Communications').trim();
    const department = String(body.department || 'Corporate Communications').trim();

    if (!email || !password || !fullName) {
      return NextResponse.json(
        { success: false, message: 'Full name, email, and password are required.' },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, message: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const masterEmail = (process.env.CMS_ADMIN_EMAIL || process.env.CMS_ADMIN_USERNAME || '').trim().toLowerCase();
    if (email === masterEmail) {
      return NextResponse.json(
        { success: false, message: 'Cannot use the Master Administrator email.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, message: 'Password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json({ success: false, message: 'Database unavailable' }, { status: 503 });
    }

    const existing = await AdminUser.findOne({ $or: [{ email }, { username: email }] });
    if (existing) {
      return NextResponse.json(
        { success: false, message: `An account with email "${email}" already exists.` },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(password);
    const created = await AdminUser.create({
      email,
      username: email,
      passwordHash,
      fullName,
      role: 'employee',
      roleTitle,
      department,
      isActive: true,
      createdBy: sessionUser.email || sessionUser.username,
    });

    const safeUser = {
      _id: created._id,
      email: created.email,
      username: created.username,
      fullName: created.fullName,
      roleTitle: created.roleTitle,
      department: created.department,
      isActive: created.isActive,
      createdBy: created.createdBy,
      createdAt: created.createdAt,
    };

    return NextResponse.json({ success: true, user: safeUser }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to create employee account' },
      { status: 500 }
    );
  }
}
