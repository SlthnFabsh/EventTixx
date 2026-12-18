import { useAuth } from '../../features/auth/auth-hook'
import { PasswordSettings } from '../../features/auth/password-settings'
import { eoPageClass } from './event-organizer/ui'
import { OrganizerPageHeader } from './event-organizer/ui-components'

export function WorkspaceSecurityPage() {
  const { updateUser } = useAuth()

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Keamanan"
        description="Perbarui password akun untuk menjaga akses ke dashboard organizer."
      />
      <PasswordSettings onUserUpdated={updateUser} variant="workspace" />
    </div>
  )
}
