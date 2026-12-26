import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { ADMIN_COOKIE, ADMIN_SESSION_SECONDS, createAdminSession } from '@/lib/admin-session';

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    const validEmail = process.env.ADMIN_EMAIL;
    const validPassword = process.env.ADMIN_PASSWORD;

    const session = await createAdminSession();
    if (!session || !validEmail) {
      console.error('Admin login needs ADMIN_EMAIL, ADMIN_PASSWORD and AUTH_SECRET');
      return NextResponse.json({ error: 'Admin login is not set up' }, { status: 500 });
    }

    if (email === validEmail && password === validPassword) {
      cookies().set(ADMIN_COOKIE, session, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: ADMIN_SESSION_SECONDS,
        path: '/',
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  } catch (error) {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
