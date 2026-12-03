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

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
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

    const body = await req.json();
    const update: Record<string, any> = {};
    if (typeof body.isActive === 'boolean') update.isActive = body.isActive;
    if (typeof body.fullName === 'string' && body.fullName.trim()) update.fullName = body.fullName.trim();
    if (typeof body.roleTitle === 'string') update.roleTitle = body.roleTitle.trim();
    if (typeof body.department === 'string') update.department = body.department.trim();

    if (typeof body.email === 'string' && body.email.trim()) {
      const nextEmail = body.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        return NextResponse.json(
          { success: false, message: 'Please enter a valid email address.' },
          { status: 400 }
        );
      }
      const envMaster = (process.env.CMS_ADMIN_EMAIL || process.env.CMS_ADMIN_USERNAME || '').trim().toLowerCase();
      const collision = await AdminUser.findOne({
        $or: [{ email: nextEmail }, { username: nextEmail }],
        _id: { $ne: params.id },
      });
      if (collision || nextEmail === envMaster) {
        return NextResponse.json(
          { success: false, message: `Email "${nextEmail}" is already taken.` },
          { status: 409 }
        );
      }
      update.email = nextEmail;
      update.username = nextEmail;
    }

    if (typeof body.password === 'string' && body.password.length > 0) {
      if (body.password.length < 6) {
        return NextResponse.json(
          { success: false, message: 'Password must be at least 6 characters.' },
          { status: 400 }
        );
      }
      update.passwordHash = hashPassword(body.password);
    }

    const updated = await AdminUser.findByIdAndUpdate(params.id, update, {
      new: true,
      select: '-passwordHash',
    });

    if (!updated) {
      return NextResponse.json({ success: false, message: 'Employee not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, user: updated });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to update employee' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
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

    const deleted = await AdminUser.findByIdAndDelete(params.id);
    if (!deleted) {
      return NextResponse.json({ success: false, message: 'Employee not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Employee removed' });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to delete employee' },
      { status: 500 }
    );
  }
}
