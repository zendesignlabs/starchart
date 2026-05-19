import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { createShareUnlockValue } from '@/lib/publicShareAccess'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ shareToken: string }> }
) {
  const { shareToken } = await params
  const body = await request.json().catch(() => ({})) as { password?: string }

  if (!body.password) {
    return NextResponse.json({ error: 'Password required' }, { status: 400 })
  }

  const report = await prisma.report.findUnique({ where: { shareToken } })
  if (!report || !report.sharePasswordHash) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const match = await bcrypt.compare(body.password, report.sharePasswordHash)
  if (!match) {
    return NextResponse.json({ error: 'Incorrect password' }, { status: 401 })
  }

  const response = NextResponse.json({ ok: true })
  response.cookies.set(`rp-${shareToken}`, createShareUnlockValue('r', shareToken), {
    httpOnly: true,
    maxAge: 3600,
    sameSite: 'strict',
    path: '/',
  })
  return response
}
