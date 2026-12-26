import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { ADMIN_COOKIE, isValidAdminSession } from '@/lib/admin-session'

/** Always await this: a promise on its own counts as true. */
export function isAdminAuthenticated(): Promise<boolean> {
  return isValidAdminSession(cookies().get(ADMIN_COOKIE)?.value)
}

export function unauthorizedResponse() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}
