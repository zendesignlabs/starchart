import { NextRequest, NextResponse } from 'next/server'
import { nanoid } from 'nanoid'
import { DeleteObjectCommand } from '@aws-sdk/client-s3'
import { auth } from '@/lib/auth/server'
import { prisma } from '@/lib/prisma'
import { uploadToR2, r2, buildR2Key } from '@/lib/r2'
import type { MacroImage } from '@/types/macro'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIZE = 10 * 1024 * 1024 // 10MB

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = session.user.id
  const { id } = await params
  const macro = await prisma.macro.findUnique({ where: { id, userId } })
  if (!macro) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const formData = await request.formData()
  const file = formData.get('file') as File | null
  if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 })

  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json({ error: 'Invalid file type' }, { status: 400 })
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: 'File too large' }, { status: 400 })
  }

  const ext = file.name.split('.').pop() ?? 'jpg'
  const key = buildR2Key(userId, 'macros', id, `${nanoid()}.${ext}`)
  const buffer = Buffer.from(await file.arrayBuffer())
  const url = await uploadToR2(key, buffer, file.type)

  const alt = file.name.replace(/\.[^.]+$/, '')
  const newImage: MacroImage = { url, key, alt, caption: '' }
  const existingImages = ((macro.images as unknown) as MacroImage[]) ?? []
  await prisma.macro.update({
    where: { id, userId },
    data: { images: [...existingImages, newImage] } as Record<string, unknown>,
  })

  return NextResponse.json(newImage)
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { data: session } = await auth.getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = session.user.id
  const { id } = await params
  const macro = await prisma.macro.findUnique({ where: { id, userId } })
  if (!macro) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = (await request.json()) as { key: string }
  const images = ((macro.images as unknown) as MacroImage[]) ?? []
  const idx = images.findIndex((img) => img.key === body.key)
  if (idx === -1) return NextResponse.json({ error: 'Image not found' }, { status: 404 })

  await r2.send(
    new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: body.key,
    })
  )

  const updated = images.filter((_, i) => i !== idx)
  await prisma.macro.update({
    where: { id, userId },
    data: { images: updated } as Record<string, unknown>,
  })
  return NextResponse.json({ success: true })
}
