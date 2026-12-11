import ToggleGroup from './ToggleGroup.jsx'

const TEXT_SIZES = [
  { value: 'standard', label: 'Standard' },
  { value: 'large', label: 'Larger text' },
]

// Each font option is drawn in its own typeface so the choice previews itself.
const FONTS = [
  { value: 'standard', label: 'Standard font', className: 'font-standard' },
  { value: 'dyslexic', label: 'OpenDyslexic', className: 'font-dyslexic' },
]

const WORD_AUDIO = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
]

const EXPLANATIONS = [
  { value: 'off', label: 'Off' },
  { value: 'on', label: 'On' },
]

// One setting: its label above a pill toggle group, then an optional help line.
function SettingRow({ label, note, children }) {
  return (
    <div className="setting-row">
      <span className="setting-row__label" aria-hidden="true">
        {label}
      </span>
      {children}
      {note && <p className="setting-row__note">{note}</p>}
    </div>
  )
}

// Text size, font, word audio, and the "Tell us how you chose" prompt for one child's
// screens. Only grown-ups see this: in the parent/teacher view and in the
// password-protected settings dialog. `onChange(partial)` saves a change.
// `childName` (optional) personalises the help text.
export default function ReadingSettings({ settings, onChange: updateSettings, childName }) {
  return (
    <div className="reading-settings">
      <SettingRow label="Text size">
        <ToggleGroup
          label="Text size"
          options={TEXT_SIZES}
          value={settings.textSize}
          onChange={(textSize) => updateSettings({ textSize })}
        />
      </SettingRow>
      <SettingRow label="Font">
        <ToggleGroup
          label="Font"
          options={FONTS}
          value={settings.font}
          onChange={(font) => updateSettings({ font })}
        />
      </SettingRow>
      <SettingRow
        label="Read words aloud"
        note="Off hides the Hear button under each word. Hear Instructions always stays."
      >
        <ToggleGroup
          label="Read words aloud"
          options={WORD_AUDIO}
          value={settings.wordAudio}
          onChange={(wordAudio) => updateSettings({ wordAudio })}
        />
      </SettingRow>
      <SettingRow
        label="Ask how they chose"
        note={
          <>
            On asks {childName ?? 'the child'} to explain after each right answer (&ldquo;Tell us how
            you chose&rdquo;), so a grown-up can type the reason.
          </>
        }
      >
        <ToggleGroup
          label="Ask how they chose"
          options={EXPLANATIONS}
          value={settings.explanations}
          onChange={(explanations) => updateSettings({ explanations })}
        />
      </SettingRow>
    </div>
  )
}
