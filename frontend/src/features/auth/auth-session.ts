export type OrganizerSummary = {
  id: string
  name: string
  slug: string
  status: 'PENDING' | 'VERIFIED' | 'SUSPENDED'
  memberRole: 'OWNER' | 'MANAGER' | 'FINANCE' | 'GATE'
}

export type AuthUser = {
  id: string
  name: string
  email: string
  phone: string | null
  role: string
  permissions?: string[]
  organizer?: OrganizerSummary | null
}

export type AuthSession = {
  accessToken: string
  user: AuthUser
  permissions?: string[]
  organizer?: OrganizerSummary | null
}

const ACCESS_TOKEN_KEY = 'eventtixx.accessToken'
const AUTH_USER_KEY = 'eventtixx.user'
const AUTH_SESSION_EVENT = 'eventtixx:auth-session'

export const getStoredAccessToken = () => sessionStorage.getItem(ACCESS_TOKEN_KEY)

export const persistAccessToken = (accessToken: string) => {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
}

export const getStoredUser = (): AuthUser | null => {
  const rawUser = sessionStorage.getItem(AUTH_USER_KEY)
  if (!rawUser) return null

  try {
    return JSON.parse(rawUser) as AuthUser
  } catch {
    clearAuthSession()
    return null
  }
}

export const persistAuthSession = (session: AuthSession) => {
  const currentUser = getStoredUser()
  const organizer = session.organizer !== undefined
    ? session.organizer
    : session.user.organizer ?? currentUser?.organizer ?? null
  const user = {
    ...session.user,
    ...(session.permissions ? { permissions: session.permissions } : {}),
    organizer,
  }
  sessionStorage.setItem(ACCESS_TOKEN_KEY, session.accessToken)
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(user))
  window.dispatchEvent(new Event(AUTH_SESSION_EVENT))
}

export const persistAuthUser = (user: AuthUser) => {
  const currentUser = getStoredUser()
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify({
    ...user,
    permissions: user.permissions ?? currentUser?.permissions,
    organizer: user.organizer !== undefined ? user.organizer : currentUser?.organizer ?? null,
  }))
  window.dispatchEvent(new Event(AUTH_SESSION_EVENT))
}

export const clearAuthSession = () => {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY)
  sessionStorage.removeItem(AUTH_USER_KEY)
  window.dispatchEvent(new Event(AUTH_SESSION_EVENT))
}

export const authSessionEvent = AUTH_SESSION_EVENT

const defaultRolePermissions: Record<string, string[]> = {
  SUPER_ADMIN: [
    'event.view_public', 'event.create', 'event.update', 'event.delete', 'event.approve',
    'ticket_category.manage', 'voucher.manage', 'order.create', 'order.view_own',
    'order.view_event', 'order.view_all', 'ticket.view_own', 'user.manage',
    'role.manage', 'permission.manage', 'report.view_all', 'report.view_event',
    'audit_log.view', 'organizer.manage', 'organizer.verify', 'organizer.view_all',
    'commission.manage', 'finance.view_all', 'payout.approve', 'refund.approve',
    'bank_account.verify',
  ],
  EVENT_ORGANIZER: [
    'event.view_public', 'event.create', 'event.update', 'event.delete',
    'ticket_category.manage', 'voucher.manage', 'order.create', 'order.view_own',
    'order.view_event', 'ticket.view_own', 'report.view_event',
    'organizer.manage', 'bank_account.manage', 'finance.view_own', 'payout.request',
    'refund.request', 'point.use',
  ],
  GATE_OFFICER: [
    'event.view_public', 'order.create', 'order.view_own', 'ticket.view_own',
    'ticket.scan',
  ],
  CUSTOMER: [
    'event.view_public', 'order.create', 'order.view_own', 'ticket.view_own',
    'point.use', 'refund.request',
  ],
}

export const hasPermission = (user: AuthUser | null, permissionCode: string) => {
  if (!user) return false
  const permissions = user.permissions ?? defaultRolePermissions[user.role] ?? []
  return permissions.includes(permissionCode)
}

export const isOrganizerActive = (user: AuthUser | null) =>
  user?.organizer?.status === 'VERIFIED'

export const isOrganizerPending = (user: AuthUser | null) =>
  user?.organizer?.status === 'PENDING'
