'use client'

import { useState } from 'react'

interface PasswordGateClientProps {
  shareToken: string
  reportTitle: string
  personName: string
}

export default function PasswordGateClient({
  shareToken,
  reportTitle,
  personName,
}: PasswordGateClientProps) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!password) {
      setError('Password required')
      return
    }
    setError(null)
    setLoading(true)
    try {
      const res = await fetch(`/api/r/${shareToken}/verify-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (res.ok) {
        window.location.reload()
      } else if (res.status === 401) {
        setError('Incorrect password')
      } else if (res.status === 400) {
        setError('Password required')
      } else {
        setError('Something went wrong. Please try again.')
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="max-w-[800px] mx-auto px-8 py-12">
      <h1 className="text-2xl font-semibold mb-2">{reportTitle}</h1>
      <p className="text-muted-foreground mb-8">{personName}</p>
      <div className="border rounded-lg p-6 text-center">
        <p className="text-sm text-muted-foreground mb-4">
          This report is password-protected.
        </p>
        <form
          onSubmit={handleSubmit}
          className="flex flex-col items-center gap-3 max-w-xs mx-auto"
        >
          <input
            type="password"
            name="password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            disabled={loading}
          />
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {loading ? 'Checking...' : 'Unlock'}
          </button>
        </form>
      </div>
    </main>
  )
}
