import { useEffect, useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'
import ReadingSettings from '../components/ReadingSettings.jsx'
import SampleBadge from '../components/SampleBadge.jsx'
import ScreenHeading from '../components/ScreenHeading.jsx'
import { formatDate, formatDay, formatShortDay } from '../components/formatDate.js'
import { PRACTICE_TRICKY_WORDS } from '../content/activities.js'
import { recentPracticeWords, summarizeRound, wordHistory } from '../game/index.js'

const TABS = [
  { id: 'progress', label: 'Progress' },
  { id: 'settings', label: 'Reading settings' },
  { id: 'rounds', label: 'All rounds' },
]

const roundDate = (round) => round.completedAt ?? round.startedAt

// "3 rounds, Oct 14, 2026 to Oct 20, 2026" (rounds are newest first).
function roundsLine(rounds) {
  if (rounds.length === 0) return 'No rounds yet'
  const last = formatDay(roundDate(rounds[0]))
  if (rounds.length === 1) return `1 round, ${last}`
  return `${rounds.length} rounds, ${formatDay(roundDate(rounds.at(-1)))} to ${last}`
}

// ARIA tabs: arrow keys, Home and End move between tabs (and select them).
function Tabs({ selected, onSelect, idFor }) {
  const refs = useRef({})
  function handleKeyDown(event) {
    const index = TABS.findIndex((tab) => tab.id === selected)
    const moves = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: TABS.length - 1 }
    if (!(event.key in moves)) return
    event.preventDefault()
    const next = TABS[(moves[event.key] + TABS.length) % TABS.length]
    onSelect(next.id)
    refs.current[next.id]?.focus()
  }
  return (
    <div className="tabs" role="tablist" aria-label="Report" onKeyDown={handleKeyDown}>
      {TABS.map((tab) => (
        <button
          key={tab.id}
          ref={(node) => {
            refs.current[tab.id] = node
          }}
          type="button"
          role="tab"
          id={idFor(tab.id, 'tab')}
          className="tabs__tab"
          aria-selected={selected === tab.id}
          aria-controls={idFor(tab.id, 'panel')}
          tabIndex={selected === tab.id ? 0 : -1}
          onClick={() => onSelect(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

function ResultPill({ result }) {
  if (result === 'first') {
    return (
      <span className="result-pill result-pill--first">
        <Icon name="check" size={20} />
        <span>First try</span>
      </span>
    )
  }
  if (result === 'more') {
    return (
      <span className="result-pill result-pill--more">
        <Icon name="flag" size={20} />
        <span>More tries</span>
      </span>
    )
  }
  return (
    <span className="result-pill result-pill--none">
      <span aria-hidden="true">—</span>
      <span className="visually-hidden">Not in this round</span>
    </span>
  )
}

// Each word (rows) against the recent rounds (columns, oldest to newest), then Overall.
// A column header picks that round for the detail below.
function WordGrid({ history, chosenId, onChoose }) {
  const worst = Math.max(0, ...history.words.map((w) => w.trickyCount))
  return (
    <div className="word-grid-wrap">
      <table className="data-table word-grid">
        <caption className="visually-hidden">Each word in the recent rounds: first try or more tries</caption>
        <thead>
          <tr>
            <th scope="col">Word</th>
            {history.rounds.map((round) => (
              <th
                key={round.id}
                scope="col"
                className={round.id === chosenId ? 'word-grid__chosen' : undefined}
              >
                <button
                  type="button"
                  className="link-button word-grid__round"
                  aria-current={round.id === chosenId ? 'true' : undefined}
                  aria-label={`Round on ${formatShortDay(round.date)}`}
                  onClick={() => onChoose(round.id)}
                >
                  {formatShortDay(round.date)}
                </button>
              </th>
            ))}
            <th scope="col">Overall</th>
          </tr>
        </thead>
        <tbody>
          {history.words.map(({ word, results, trickyCount }) => {
            const played = results.filter(Boolean).length
            return (
              <tr key={word}>
                <th scope="row" className="word-grid__word">
                  {word}
                </th>
                {results.map((result, i) => (
                  <td key={history.rounds[i].id}>
                    <ResultPill result={result} />
                  </td>
                ))}
                <td
                  className={
                    trickyCount > 0
                      ? `word-grid__overall--tricky${trickyCount === worst ? ' word-grid__overall--worst' : ''}`
                      : 'word-grid__overall--first'
                  }
                >
                  {trickyCount > 0 ? `Tricky in ${trickyCount} of ${played}` : 'Always first try'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// "Chose: sun, then hat"
function choseText(selections) {
  if (selections.length === 0) return 'Chose: nothing'
  return `Chose: ${selections.join(', then ')}`
}

// One round, word by word, as cards. The heading takes focus when a round is chosen.
function RoundDetail({ round, headingRef }) {
  const summary = summarizeRound(round)
  return (
    <section className="report-detail" aria-labelledby="round-detail-title">
      <h2 id="round-detail-title" ref={headingRef} tabIndex={-1} className="panel__title">
        <span>{formatDate(roundDate(round))}, word by word</span>
        {summary.isSample && <SampleBadge />}
      </h2>
      <p className="muted">
        {round.activityId === PRACTICE_TRICKY_WORDS.id && `${PRACTICE_TRICKY_WORDS.title}. `}
        {summary.totalWords} words. Help used on {summary.hintCount}. Audio used on {summary.audioCount}.
      </p>
      <ul className="word-cards">
        {summary.words.map((w, i) => (
          <li key={`${w.word}-${i}`} className={`word-card ${w.needsPractice ? 'word-card--more' : 'word-card--first'}`}>
            <h3 className="word-card__word">{w.word}</h3>
            <p className="word-card__result">
              <Icon name={w.needsPractice ? 'flag' : 'check'} size={20} />
              <span>{w.attempts === 1 ? 'First try' : `${w.attempts} tries`}</span>
            </p>
            <p>{choseText(w.selections)}</p>
            {w.audioUsed && <p className="muted">Heard the word read aloud</p>}
            {w.hintUsed && <p className="muted">Used a hint</p>}
            {w.explanation && <p className="word-card__explanation">“{w.explanation}”</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}

function PracticeWords({ rounds }) {
  const words = recentPracticeWords(rounds)
  return (
    <section className="panel" aria-labelledby="practice-title">
      <h2 id="practice-title" className="panel__title">
        Words to practice
      </h2>
      <p className="panel__note">From the {Math.min(rounds.length, 5)} most recent rounds.</p>
      {words.length === 0 ? (
        <p>No words need extra practice right now.</p>
      ) : (
        <ul className="practice-list">
          {words.map(({ word, roundsNeedingPractice }) => (
            <li key={word} className="word-pill">
              <Icon name="flag" size={18} />
              <strong className="practice-list__word">{word}</strong>
              <span>
                took more than one try in {roundsNeedingPractice}{' '}
                {roundsNeedingPractice === 1 ? 'round' : 'rounds'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function RoundList({ rounds, onOpen }) {
  return (
    <section className="panel" aria-labelledby="rounds-title">
      <h2 id="rounds-title" className="panel__title">
        Completed rounds
      </h2>
      {rounds.length === 0 ? (
        <p>No completed rounds yet.</p>
      ) : (
        <ul className="round-list">
          {rounds.map((round) => {
            const summary = summarizeRound(round)
            return (
              <li key={round.id}>
                <button type="button" className="round-list__button" onClick={() => onOpen(round.id)}>
                  <span className="round-list__date">{formatDate(roundDate(round))}</span>
                  <span className="round-list__meta">
                    {round.activityId === PRACTICE_TRICKY_WORDS.id && `${PRACTICE_TRICKY_WORDS.title} · `}
                    {summary.totalWords} {summary.totalWords === 1 ? 'word' : 'words'}
                    {summary.practiceWords.length > 0 && ` · Practice: ${summary.practiceWords.join(', ')}`}
                  </span>
                  {round.isSample && <SampleBadge />}
                  <span className="round-list__open">
                    View details
                    <Icon name="next" size={22} />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// One child's report for the grown-up area: tabs Progress (the word-by-round grid,
// words to practice and one round word by word), Reading settings, and All rounds.
// `rounds`: the child's completed rounds, newest first. `roundId`: the round shown in
// detail (from the URL; default the newest). `onChooseRound(roundId)` picks another;
// `onOpenRound(roundId)` (optional) hears each time a grown-up opens one.
export default function ParentScreen({
  child,
  rounds,
  settings,
  onSettingsChange,
  onBack,
  focusHeading,
  roundId = null,
  onChooseRound = () => {},
  onOpenRound = () => {},
}) {
  const [tab, setTab] = useState('progress')
  // Counts the rounds a grown-up opens: after each, the detail heading takes focus.
  const [opens, setOpens] = useState(0)
  const detailHeading = useRef(null)
  const chosen = rounds.find((round) => round.id === roundId) ?? rounds[0] ?? null
  const history = wordHistory(rounds)
  const idFor = (id, part) => `report-${id}-${part}`

  useEffect(() => {
    if (opens > 0) detailHeading.current?.focus()
  }, [opens])

  function openRound(id) {
    onChooseRound(id)
    onOpenRound(id)
    setTab('progress')
    setOpens((n) => n + 1)
  }

  const panelProps = (id) => ({
    role: 'tabpanel',
    id: idFor(id, 'panel'),
    'aria-labelledby': idFor(id, 'tab'),
    hidden: tab !== id,
    className: 'report-panel',
  })

  return (
    <main className="screen grown-up__main">
      <button type="button" className="back-link" onClick={onBack}>
        <Icon name="back" size={20} />
        <span>Children</span>
      </button>
      <div className="page-head page-head--split">
        <ScreenHeading focusOnMount={focusHeading}>{child.name}&rsquo;s reading</ScreenHeading>
        <p className="page-head__note">{roundsLine(rounds)}</p>
      </div>

      <Tabs selected={tab} onSelect={setTab} idFor={idFor} />

      <div {...panelProps('progress')}>
        {rounds.length === 0 ? (
          <p className="panel">
            No completed rounds yet. Progress shows here after {child.name}&rsquo;s first round.
          </p>
        ) : (
          <>
            <section className="panel" aria-labelledby="grid-title">
              <h2 id="grid-title" className="panel__title">
                Each word, round by round
              </h2>
              <WordGrid history={history} chosenId={chosen?.id} onChoose={openRound} />
            </section>
            <PracticeWords rounds={rounds} />
            {chosen && <RoundDetail round={chosen} headingRef={detailHeading} />}
          </>
        )}
      </div>

      <div {...panelProps('settings')}>
        <section className="panel" aria-labelledby="settings-title">
          <h2 id="settings-title" className="panel__title">
            Reading settings
          </h2>
          <p className="panel__note">Changes how {child.name}&rsquo;s reading screens look. Changes apply right away.</p>
          <ReadingSettings settings={settings} onChange={onSettingsChange} childName={child.name} />
        </section>
      </div>

      <div {...panelProps('rounds')}>
        <RoundList rounds={rounds} onOpen={openRound} />
      </div>
    </main>
  )
}
