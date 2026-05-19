'use client'

import { useState } from 'react'

interface PasswordGateClientProps {
  shareToken: string
  writingTitle: string
}

export default function PasswordGateClient({
  shareToken,
  writingTitle,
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
      const res = await fetch(`/api/w/${shareToken}/verify-password`, {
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
      <h1 className="text-2xl font-bold mb-8" style={{ fontFamily: "var(--font-space-grotesk), 'Space Grotesk', sans-serif" }}>
        {writingTitle}
      </h1>
      <div className="border-4 border-border-black p-6 text-center shadow-[4px_4px_0px_0px_#0A0A0A]">
        <p className="text-sm text-text-secondary font-medium mb-4">
          This writing is password-protected.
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
            className="w-full border-4 border-border-black px-3 py-2 text-sm font-medium bg-background-primary outline-none"
            disabled={loading}
          />
          {error && (
            <p className="text-sm text-red-600 font-medium" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full border-4 border-border-black px-4 py-2 text-sm font-bold bg-accent-yellow shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Checking...' : 'Unlock'}
          </button>
        </form>
      </div>
    </main>
  )
}
