'use client'
import { NodeViewWrapper } from '@tiptap/react'
import type { NodeViewProps } from '@tiptap/react'
import { useState } from 'react'
import type { MapState, MapVariant } from '@/types/map'
import { MapConfigModal } from './MapConfigModal'
import { Settings, RefreshCw } from 'lucide-react'

const VARIANT_DEFAULTS: Record<MapVariant, { zoom: number; center: [number, number] }> = {
  regional: { zoom: 6, center: [0, 30] },
  world:    { zoom: 1.5, center: [0, 20] },
}

export function MapBlockView({ node, updateAttributes, editor }: NodeViewProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [capturing, setCapturing] = useState(false)
  const [captureError, setCaptureError] = useState<string | null>(null)

  const variant: MapVariant = (node.attrs.variant as MapVariant) ?? 'regional'
  const personId: string | null = (node.attrs.personId as string) ?? null
  const defaults = VARIANT_DEFAULTS[variant]
  const mapState: MapState | null = node.attrs.mapState ?? null

  const effectiveMapState: MapState = mapState ?? {
    variant,
    viewport: {
      center: defaults.center,
      zoom: defaults.zoom,
      bearing: 0,
      pitch: 0,
    },
    lines: [],
    style: { baseStyle: 'dataviz-dark', lineOpacity: 1 },
    staticImage: null,
  }

  const staticImage = effectiveMapState.staticImage

  // Editor context (doc id + type) is provided by the MapBlock extension's storage,
  // set up in Editor.tsx. Reports pass reportId, writings pass writingId — the render
  // API authorizes against the appropriate table.
  const mapStorage = (editor?.extensionStorage as unknown as Record<string, unknown> | undefined)?.mapBlock as
    | { docId?: string | null; docType?: 'report' | 'writing' }
    | undefined
  const docId = mapStorage?.docId ?? null
  const docType = mapStorage?.docType ?? 'report'

  function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve((reader.result as string).split(',')[1])
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  }

  async function handleCapture(stateToCapture: MapState, capturedImage?: Blob | null) {
    setCapturing(true)
    setCaptureError(null)
    try {
      if (!docId) throw new Error('Missing document id — cannot save map image')

      const docFields = docType === 'writing' ? { writingId: docId } : { reportId: docId }
      let bodyPayload: Record<string, unknown>

      if (capturedImage) {
        const base64 = await blobToBase64(capturedImage)
        bodyPayload = { imageBase64: base64, ...docFields }
      } else {
        bodyPayload = { mapState: stateToCapture, ...docFields }
      }

      const res = await fetch('/api/maps/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data?.error || `Render failed (${res.status})`)
      }
      const data = await res.json()
      updateAttributes({
        mapState: {
          ...stateToCapture,
          staticImage: data.staticImage,
        },
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Map capture failed'
      console.error('[MapBlock] capture error:', err)
      setCaptureError(message)
    } finally {
      setCapturing(false)
    }
  }

  function handleApply(updated: MapState, capturedImage: Blob | null) {
    // Save the config and capture a static image
    updateAttributes({ mapState: updated })
    handleCapture(updated, capturedImage)
  }

  return (
    <NodeViewWrapper className="map-block my-6">
      <div contentEditable={false} className="flex flex-col items-center gap-2">
        {staticImage ? (
          /* Static image view — no scroll hijacking */
          <div className="relative w-full max-w-[720px] mx-auto group">
            <img
              src={staticImage.url}
              width={staticImage.width}
              height={staticImage.height}
              alt={node.attrs.caption || 'Astrocartography map'}
              className="w-full max-h-[500px] object-cover border-4 border-border-black shadow-[6px_6px_0px_0px_#0A0A0A]"
            />
            {/* Overlay buttons on hover */}
            <div className="absolute top-2 right-2 z-10 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => setModalOpen(true)}
                className="flex min-h-9 items-center gap-2 bg-black/70 px-3 py-2 text-xs text-white hover:bg-black/90 transition-colors border border-white/20"
                title="Reconfigure map"
              >
                <Settings className="w-4 h-4" />
                Configure
              </button>
              <button
                onClick={() => setModalOpen(true)}
                className="flex min-h-9 items-center gap-2 bg-black/70 px-3 py-2 text-xs text-white hover:bg-black/90 transition-colors border border-white/20"
                title="Reconfigure and re-capture"
              >
                <RefreshCw className="w-4 h-4" />
                Recapture
              </button>
            </div>
          </div>
        ) : (
          /* Placeholder — no map configured yet */
          <div className="w-full max-w-[720px] mx-auto h-[300px] border-4 border-border-black bg-background-secondary flex flex-col items-center justify-center gap-4">
            {capturing ? (
              <>
                <RefreshCw className="w-6 h-6 text-text-secondary animate-spin" />
                <p className="text-sm text-text-secondary font-medium">Generating map image...</p>
              </>
            ) : (
              <>
                <p className="text-sm text-text-secondary font-medium">
                  {captureError ? 'Map capture failed' : 'Map not configured yet'}
                </p>
                {captureError && (
                  <p className="text-xs text-red-600 font-medium max-w-[480px] text-center px-4">
                    {captureError}
                  </p>
                )}
                <button
                  onClick={() => setModalOpen(true)}
                  className="px-4 py-2 bg-accent-yellow text-text-primary border-2 border-border-black font-bold text-sm shadow-[2px_2px_0px_0px_#0A0A0A] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0px_0px_#0A0A0A] transition-all"
                >
                  {captureError ? 'Retry' : 'Configure Map'}
                </button>
              </>
            )}
          </div>
        )}

        {/* Chart label */}
        {node.attrs.chartLabel && (
          <p className="text-center text-sm font-bold text-text-primary mt-2">
            {node.attrs.chartLabel}
          </p>
        )}
        {/* Caption */}
        <p
          contentEditable
          suppressContentEditableWarning
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation() } }}
          onBlur={e => updateAttributes({ caption: e.currentTarget.textContent ?? '' })}
          className="text-center text-sm text-text-secondary font-medium mt-2 outline-none min-w-[200px]"
          data-placeholder="Add a caption..."
        >
          {node.attrs.caption}
        </p>
      </div>

      <MapConfigModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        mapState={effectiveMapState}
        onApply={handleApply}
        personId={personId}
      />
    </NodeViewWrapper>
  )
}
