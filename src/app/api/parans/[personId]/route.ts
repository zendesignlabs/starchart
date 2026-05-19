import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ personId: string }> }
) {
  const { data: session } = await auth.getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const userId = session.user.id

  const { personId } = await params

  // Verify person ownership before returning paran data
  const person = await prisma.person.findUnique({ where: { id: personId, userId } })

  if (!person) {
    return NextResponse.json({ error: 'Person not found' }, { status: 404 })
  }

  if (!person.paranData) {
    return NextResponse.json(
      { error: 'Parans not calculated yet. POST to /api/parans/calculate/[personId] first.' },
      { status: 404 }
    )
  }

  return NextResponse.json({ parans: person.paranData })
}
