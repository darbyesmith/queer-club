import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { PendingApproval } from './PendingApproval'

export function ProtectedRoute({
  children,
  requireApproved = false,
  requireAdmin = false,
}: {
  children: ReactNode
  requireApproved?: boolean
  requireAdmin?: boolean
}) {
  const { user, loading, status, isAdmin, accessLoading } = useAuth()

  if (loading || (user && accessLoading)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-muted">Loading…</div>
    )
  }

  if (!user) {
    return <Navigate to="/join" replace />
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/directory" replace />
  }

  if (requireApproved && status !== 'approved') {
    return <PendingApproval />
  }

  return <>{children}</>
}
