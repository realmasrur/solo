'use client'
import React from 'react'

/** Animated beam that travels around the border of whatever it wraps. Usage: <BorderBeam active><Card>…</Card></BorderBeam>
 *  `rounded` must match the child's corner radius. Inactive = invisible, layout untouched. */
export default function BorderBeam({ active = true, children, className = '', rounded = 'rounded-3xl' }: { active?: boolean; children: React.ReactNode; className?: string; rounded?: string }) {
  return (
    <div className={`relative ${rounded} ${className}`}>
      {children}
      <span aria-hidden className={`beam-ring beam-glow ${active ? 'beam-on' : ''}`} />
      <span aria-hidden className={`beam-ring ${active ? 'beam-on' : ''}`} />
    </div>
  )
}
