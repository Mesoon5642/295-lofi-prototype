import { useId } from 'react'
import Icon from './Icon.jsx'

// One answer word as a card, with a Hear pill under it that reads just that word.
// Grown-ups can turn word audio off (`showSpeaker={false}`) so the child reads unaided.
// `tried`: the child already picked this word and it wasn't the answer. The card
// says "Tried" (with an icon, not by colour alone); its accessible name stays the
// word, and "tried" is its description.
export default function WordChoice({
  word,
  locked,
  isAnswer,
  tried = false,
  onSelect,
  onSpeak,
  audioAvailable,
  showSpeaker = true,
}) {
  const triedId = useId()
  let state = ''
  if (isAnswer) state = ' is-answer'
  else if (tried) state = ' is-tried'
  return (
    <li className="word-choice">
      <button
        type="button"
        className={`word-button${state}`}
        aria-disabled={locked || undefined}
        aria-describedby={tried ? triedId : undefined}
        onClick={() => {
          if (!locked) onSelect(word)
        }}
      >
        {isAnswer && <Icon name="check" size={40} />}
        <span>{word}</span>
        {tried && (
          <span className="word-button__tried" aria-hidden="true">
            <Icon name="retry" size={18} />
            Tried
          </span>
        )}
      </button>
      {tried && (
        <span id={triedId} hidden>
          tried
        </span>
      )}
      {showSpeaker && (
        <button
          type="button"
          className="btn btn--secondary speaker-button"
          onClick={() => onSpeak(word)}
          disabled={!audioAvailable}
        >
          <Icon name="speaker" size={22} />
          <span>Hear</span>
          <span className="visually-hidden"> {word}</span>
        </button>
      )}
    </li>
  )
}
