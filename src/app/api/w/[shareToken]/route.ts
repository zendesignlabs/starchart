import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { createShareUnlockValue } from '@/lib/publicShareAccess'

// POST: verify password for a published Writing and set access cookie
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ shareToken: string }> }
) {
  const { shareToken } = await params
  const body = await request.json().catch(() => ({})) as { password?: string }

  if (!body.password) {
    return NextResponse.json({ error: 'Password required' }, { status: 400 })
  }

  const writing = await prisma.writing.findUnique({ where: { shareToken } })
  if (!writing || !writing.sharePasswordHash) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const match = await bcrypt.compare(body.password, writing.sharePasswordHash)
  if (!match) {
    return NextResponse.json({ error: 'Incorrect password' }, { status: 401 })
  }

  const response = NextResponse.json({ ok: true })
  response.cookies.set(`wp-${shareToken}`, createShareUnlockValue('w', shareToken), {
    httpOnly: true,
    maxAge: 3600,
    sameSite: 'strict',
    path: '/',
  })
  return response
}
