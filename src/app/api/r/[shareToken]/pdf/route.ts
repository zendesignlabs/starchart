import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { ReportStatus } from '@/generated/prisma/enums'
import { verifyShareUnlockValue } from '@/lib/publicShareAccess'

function sanitizeFilename(str: string): string {
  return str
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .toLowerCase()
}

function hasUnlockCookie(request: NextRequest, shareToken: string): boolean {
  const cookieName = `rp-${shareToken}`
  if (verifyShareUnlockValue('r', shareToken, request.cookies?.get(cookieName)?.value)) return true

  const rawCookie = request.headers.get('cookie') ?? ''
  return rawCookie
    .split(';')
    .some((part) => {
      const [name, ...valueParts] = part.trim().split('=')
      return name === cookieName && verifyShareUnlockValue('r', shareToken, valueParts.join('='))
    })
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ shareToken: string }> }
) {
  const { shareToken } = await params

  const report = await prisma.report.findUnique({
    where: { shareToken },
    include: { person: { select: { name: true } } },
  })

  if (!report || report.status !== ReportStatus.PUBLISHED) {
    return new NextResponse('Not found', { status: 404 })
  }

  if (report.sharePasswordHash && !hasUnlockCookie(request, shareToken)) {
    return new NextResponse('Password required', { status: 401 })
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const reportUrl = `${appUrl}/r/${shareToken}?pdf=true`

  const serviceUrl = process.env.EPHEMERIS_SERVICE_URL
  const apiKey = process.env.EPHEMERIS_API_KEY

  if (!serviceUrl || !apiKey) {
    return new NextResponse('PDF service not configured', { status: 503 })
  }

  try {
    const pdfRes = await fetch(`${serviceUrl}/pdf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
      },
      body: JSON.stringify({ url: reportUrl }),
    })

    if (!pdfRes.ok) {
      return new NextResponse('PDF generation failed', { status: 502 })
    }

    const pdfBuffer = await pdfRes.arrayBuffer()
    const personSlug = sanitizeFilename(report.person.name)
    const titleSlug = sanitizeFilename(report.title)
    const filename = `${personSlug}-${titleSlug}.pdf`

    return new NextResponse(pdfBuffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (err) {
    console.error('[pdf] error:', err)
    return new NextResponse('PDF generation failed', { status: 500 })
  }
}
