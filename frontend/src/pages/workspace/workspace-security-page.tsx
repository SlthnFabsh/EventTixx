import { WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { PasswordSettings } from '../../features/auth/password-settings'

export function WorkspaceSecurityPage() {
  const { updateUser } = useAuth()

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="KEAMANAN AKUN"
        title="Keamanan"
        description="Perbarui password akun untuk menjaga akses ke dashboard organizer."
      />
      <PasswordSettings onUserUpdated={updateUser} />
    </WorkspacePage>
  )
}
