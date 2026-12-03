import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  getSessionUser,
  createSessionToken,
  SESSION_COOKIE_NAME,
  SessionUser,
} from '@/lib/adminAuth';
import { connectToDatabase } from '@/lib/mongodb';
import AdminUser from '@/models/AdminUser';
import { hashPassword, verifyPassword } from '@/lib/passwordHash';

export const dynamic = 'force-dynamic';

function safeCompare(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'utf-8');
    const bufB = Buffer.from(b, 'utf-8');
    if (bufA.length !== bufB.length) {
      crypto.timingSafeEqual(bufA, bufA);
      return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({ success: true, user });
}

export async function PATCH(req: NextRequest) {
  const sessionUser = await getSessionUser(req);
  if (!sessionUser) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const currentPassword = String(body.currentPassword || '');
    const newEmailRaw = String(body.newEmail || body.newUsername || '').trim().toLowerCase();
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword) {
      return NextResponse.json(
        { success: false, message: 'Current password is required to save changes.' },
        { status: 400 }
      );
    }

    if (!newEmailRaw && !newPassword) {
      return NextResponse.json(
        { success: false, message: 'Please enter a new email or a new password.' },
        { status: 400 }
      );
    }

    if (newEmailRaw && !isValidEmail(newEmailRaw)) {
      return NextResponse.json(
        { success: false, message: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    if (newPassword && newPassword.length < 6) {
      return NextResponse.json(
        { success: false, message: 'New password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json(
        { success: false, message: 'Database connection unavailable.' },
        { status: 503 }
      );
    }

    let updatedUser: SessionUser;

    if (sessionUser.role === 'admin') {
      const existingMaster = await AdminUser.findOne({ role: 'admin' });
      const envEmail = (process.env.CMS_ADMIN_EMAIL || process.env.CMS_ADMIN_USERNAME || '').trim().toLowerCase();
      const envPassword = (process.env.CMS_ADMIN_PASSWORD || '').trim();

      const isCurrentValid = existingMaster
        ? verifyPassword(currentPassword, existingMaster.passwordHash)
        : Boolean(envPassword && safeCompare(currentPassword, envPassword));

      if (!isCurrentValid) {
        return NextResponse.json(
          { success: false, message: 'Current password is incorrect.' },
          { status: 401 }
        );
      }

      const targetEmail = newEmailRaw || existingMaster?.email || envEmail || sessionUser.email;

      const collision = await AdminUser.findOne({
        $or: [{ email: targetEmail }, { username: targetEmail }],
        role: { $ne: 'admin' },
      });
      if (collision) {
        return NextResponse.json(
          { success: false, message: `Email "${targetEmail}" is already used by an employee.` },
          { status: 409 }
        );
      }

      const nextPasswordHash = newPassword
        ? hashPassword(newPassword)
        : existingMaster?.passwordHash || hashPassword(currentPassword);

      if (existingMaster) {
        existingMaster.email = targetEmail;
        existingMaster.username = targetEmail;
        existingMaster.passwordHash = nextPasswordHash;
        await existingMaster.save();
      } else {
        await AdminUser.create({
          email: targetEmail,
          username: targetEmail,
          passwordHash: nextPasswordHash,
          fullName: 'Master Administrator',
          role: 'admin',
          roleTitle: 'Super Admin',
          department: 'Administration',
          isActive: true,
          createdBy: 'system',
        });
      }

      updatedUser = {
        ...sessionUser,
        email: targetEmail,
        username: targetEmail,
      };
    } else {
      const emp = await AdminUser.findById(sessionUser.userId);
      if (!emp || emp.isActive === false) {
        return NextResponse.json(
          { success: false, message: 'Employee account not found or disabled.' },
          { status: 404 }
        );
      }

      if (!verifyPassword(currentPassword, emp.passwordHash)) {
        return NextResponse.json(
          { success: false, message: 'Current password is incorrect.' },
          { status: 401 }
        );
      }

      const targetEmail = newEmailRaw || emp.email || emp.username;
      if (targetEmail !== (emp.email || emp.username)) {
        const collision = await AdminUser.findOne({
          $or: [{ email: targetEmail }, { username: targetEmail }],
          _id: { $ne: emp._id },
        });
        const envMaster = (process.env.CMS_ADMIN_EMAIL || process.env.CMS_ADMIN_USERNAME || '').trim().toLowerCase();
        const masterRecord = await AdminUser.findOne({ role: 'admin' });
        const activeMasterEmail = (masterRecord?.email || masterRecord?.username || envMaster).toLowerCase();

        if (collision || targetEmail === activeMasterEmail) {
          return NextResponse.json(
            { success: false, message: `Email "${targetEmail}" is already taken.` },
            { status: 409 }
          );
        }
        emp.email = targetEmail;
        emp.username = targetEmail;
      }

      if (newPassword) {
        emp.passwordHash = hashPassword(newPassword);
      }

      await emp.save();

      updatedUser = {
        ...sessionUser,
        email: emp.email || emp.username,
        username: emp.email || emp.username,
      };
    }

    const token = await createSessionToken(updatedUser);
    const response = NextResponse.json({
      success: true,
      user: updatedUser,
      message: 'Account credentials updated successfully.',
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 8,
    });
    return response;
  } catch (err: any) {
    console.error('Error updating credentials in /api/admin/me:', err);
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to update credentials' },
      { status: 500 }
    );
  }
}
