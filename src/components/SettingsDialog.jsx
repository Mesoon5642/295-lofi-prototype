import { useContext, useEffect, useRef, useState } from 'react'
import { lock, unlock } from '../api/auth.js'
import AdultDialog from './AdultDialog.jsx'
import CredentialsForm from './CredentialsForm.jsx'
import ReadingSettings from './ReadingSettings.jsx'
import { SettingsContext } from './settingsContext.js'

// Live reading settings during play, behind the signed-in grown-up's password.
// The password is asked for every time the dialog opens, and closing it locks
// grown-up actions again.
export default function SettingsDialog({ onClose }) {
  const { childName, settings, updateSettings } = useContext(SettingsContext)
  const [unlocked, setUnlocked] = useState(false)
  const firstFieldRef = useRef(null)
  const settingsTitleRef = useRef(null)
  const forChild = childName ? ` for ${childName}` : ''

  useEffect(() => {
    if (!unlocked) return undefined
    settingsTitleRef.current?.focus()
    return () => {
      lock()
    }
  }, [unlocked])

  return (
    <AdultDialog
      title="Grown-up settings"
      subtitle={
        // After unlocking, focus moves here so the next Tab reaches the first setting.
        <p ref={settingsTitleRef} tabIndex={-1} className="adult-dialog__subtitle">
          {unlocked
            ? `Reading settings${forChild}. Changes apply right away.`
            : `Enter the grown-up password to change the reading settings${forChild}.`}
        </p>
      }
      onClose={onClose}
      initialFocusRef={firstFieldRef}
    >
      {unlocked ? (
        <ReadingSettings settings={settings} onChange={updateSettings} childName={childName} />
      ) : (
        <CredentialsForm
          submitLabel="Unlock"
          check={(_username, password) => unlock(password)}
          onSuccess={() => setUnlocked(true)}
          firstFieldRef={firstFieldRef}
        />
      )}
    </AdultDialog>
  )
}
