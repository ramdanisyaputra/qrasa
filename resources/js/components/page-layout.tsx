import type { ReactNode } from 'react'

interface PageLayoutProps {
  children: ReactNode
}

export function PageLayout({ children }: PageLayoutProps) {
  return (
    <div className="min-h-screen bg-neutral-950">
      <div className="max-w-7xl mx-auto p-4 md:p-6">
        {children}
      </div>
    </div>
  )
}
