import { auth } from '@/lib/auth/server'
import { prisma } from '@/lib/prisma'
import { uploadToR2, buildR2Key } from '@/lib/r2'
import { NextRequest, NextResponse } from 'next/server'
import type { MapState } from '@/types/map'

function buildStaticImageUrl(mapState: MapState): string {
  const { center, zoom, bearing, pitch } = mapState.viewport
  const styleId = mapState.style.baseStyle.startsWith('mapbox://')
    ? 'dataviz-dark'
    : mapState.style.baseStyle
  const key = process.env.NEXT_PUBLIC_MAPTILER_KEY
  return `https://api.maptiler.com/maps/${styleId}/static/${center[0]},${center[1]},${zoom},${bearing},${pitch}/1280x800@2x.png?key=${key}`
}

export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = session.user.id

  const body = await request.json() as {
    mapState?: MapState
    reportId?: string
    writingId?: string
    imageBase64?: string
  }

  if (!body.reportId && !body.writingId) {
    return NextResponse.json({ error: 'reportId or writingId required' }, { status: 400 })
  }

  // Authorize against whichever document type was supplied.
  let docKey: string
  if (body.writingId) {
    const writing = await prisma.writing.findUnique({ where: { id: body.writingId, userId } })
    if (!writing) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    docKey = `w-${body.writingId}`
  } else {
    const report = await prisma.report.findUnique({ where: { id: body.reportId!, userId } })
    if (!report) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    docKey = body.reportId!
  }

  try {
    let buffer: Buffer

    if (body.imageBase64) {
      // Direct canvas capture — already includes ACG lines and labels
      buffer = Buffer.from(body.imageBase64, 'base64')
    } else if (body.mapState) {
      // Fallback: MapTiler Static API (base map only — lines rendered client-side)
      const url = buildStaticImageUrl(body.mapState)
      const res = await fetch(url)
      if (!res.ok) throw new Error(`MapTiler Static API error: ${res.status}`)
      buffer = Buffer.from(await res.arrayBuffer())
    } else {
      return NextResponse.json({ error: 'imageBase64 or mapState required' }, { status: 400 })
    }

    const key = buildR2Key(userId, 'maps', docKey, `${Date.now()}.png`)
    const publicUrl = await uploadToR2(key, buffer, 'image/png')

    return NextResponse.json({
      staticImage: { url: publicUrl, width: 1280, height: 800 },
    })
  } catch (err) {
    console.error('[maps/render] error:', err)
    return NextResponse.json({ error: 'Static image generation failed' }, { status: 500 })
  }
}
