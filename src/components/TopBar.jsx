import { useState } from 'react'
import Icon from './Icon.jsx'
import SettingsDialog from './SettingsDialog.jsx'

// Shared top bar for the child's screens, in three parts:
//   start:  `start` (the home screen's greeting), Back (or Home: `backLabel` /
//           `backIcon`), then Settings
//   center: `center` (the round's progress track)
//   end:    Help, then `end` (e.g. Pause, Grown-ups)
// Pass `onHelp` to handle Help yourself, or `helpTip` to show a short tip;
// `showHelp={false}` leaves Help out (the round puts its own Help by the question).
// `settingsAtEnd` moves Settings to the end, after Help (the child's home).
// Settings opens the password-protected reading settings; grown-up screens pass
// `showSettings={false}` because they have their own settings panel.
export default function TopBar({
  className = '',
  start = null,
  onBack,
  backLabel = 'Back',
  backIcon = 'back',
  onHelp,
  helpTip,
  showHelp = true,
  showSettings = true,
  settingsAtEnd = false,
  center = null,
  end = null,
}) {
  const [tipOpen, setTipOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const showsTip = showHelp && !onHelp

  function handleHelp() {
    if (onHelp) onHelp()
    else setTipOpen((open) => !open)
  }

  const settingsButton = showSettings && (
    <button type="button" className="btn btn--quiet" onClick={() => setSettingsOpen(true)}>
      <Icon name="sliders" size={22} />
      <span>Settings</span>
    </button>
  )

  return (
    <header className={`top-bar${center ? ' top-bar--with-center' : ''} ${className}`.trim()}>
      <div className="top-bar__start">
        {start}
        {onBack && (
          <button type="button" className="btn btn--quiet" onClick={onBack}>
            <Icon name={backIcon} size={22} />
            <span>{backLabel}</span>
          </button>
        )}
        {!settingsAtEnd && settingsButton}
      </div>
      {center && <div className="top-bar__center">{center}</div>}
      <div className="top-bar__end">
        {showHelp && (
          <button
            type="button"
            className="btn btn--quiet"
            onClick={handleHelp}
            aria-expanded={showsTip ? tipOpen : undefined}
          >
            <Icon name="help" size={22} />
            <span>Help</span>
          </button>
        )}
        {settingsAtEnd && settingsButton}
        {end}
      </div>
      <div className="top-bar__tip" aria-live="polite">
        {showsTip && tipOpen && (
          <p className="tip">
            <Icon name="bulb" />
            <span>{helpTip}</span>
          </p>
        )}
      </div>
      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
    </header>
  )
}
