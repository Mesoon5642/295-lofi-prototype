import { useId, useState } from 'react'
import { AddChildForm, DeviceSignIn, ResetDemo } from '../components/GrownUpPanels.jsx'
import Icon from '../components/Icon.jsx'
import ScreenHeading from '../components/ScreenHeading.jsx'
import StartTestSessionForm from '../components/StartTestSessionForm.jsx'
import { formatDate, formatDay } from '../components/formatDate.js'
import { DEFAULT_TESTER_LABEL, nextTesterLabel } from '../content/testTasks.js'

// Shows at most this many words to practice per child, then "+N more".
const MAX_PRACTICE_WORDS = 3

// One row per child: name (opens the report), rounds finished, last played, words to
// practice, and Open report (or Let {name} play when they haven't played yet).
function ChildrenTable({ profiles, onOpenChild, onLetPlay }) {
  return (
    <table className="data-table children-table">
      <caption className="visually-hidden">Each child, their rounds and the words to practice</caption>
      <thead>
        <tr>
          <th scope="col">Child</th>
          <th scope="col">Rounds finished</th>
          <th scope="col">Last played</th>
          <th scope="col">Words to practice</th>
          <th scope="col">
            <span className="visually-hidden">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {profiles.map((child) => {
          const words = child.practiceWords ?? []
          const shown = words.slice(0, MAX_PRACTICE_WORDS)
          return (
            <tr key={child.id}>
              <th scope="row">
                <button type="button" className="link-button children-table__name" onClick={() => onOpenChild(child.id)}>
                  {child.name}
                </button>
              </th>
              <td>{child.completedRounds}</td>
              <td>{child.lastPlayedAt ? formatDay(child.lastPlayedAt) : <span className="muted">Not yet</span>}</td>
              <td>
                {child.completedRounds === 0 ? (
                  <span className="muted">After the first round</span>
                ) : shown.length === 0 ? (
                  <span className="muted">None right now</span>
                ) : (
                  <ul className="word-pills">
                    {shown.map((word) => (
                      <li key={word} className="word-pill">
                        {word}
                      </li>
                    ))}
                    {words.length > shown.length && (
                      <li className="word-pills__more">+{words.length - shown.length} more</li>
                    )}
                  </ul>
                )}
              </td>
              <td className="data-table__actions">
                {child.completedRounds > 0 ? (
                  <button type="button" className="btn btn--secondary btn--small" onClick={() => onOpenChild(child.id)}>
                    Open report
                  </button>
                ) : (
                  <button type="button" className="btn btn--secondary btn--small" onClick={() => onLetPlay(child.id)}>
                    Let {child.name} play
                  </button>
                )}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

// The grown-up area's front page (inside GrownUpShell): every child this grown-up can
// see in a table, adding a child, who plays on this device, then usability testing,
// demo reset and signing out further down. `profiles`: [{ id, name, completedRounds,
// lastPlayedAt, practiceWords }]. `playingName`: the child playing on this device.
// `testSessions`: [{ id, testerLabel, status, startedAt }], newest first. `startOpen`
// shows the start form at once (the facilitator's New Tester Reset sends us here).
export default function ParentHomeScreen({
  username,
  profiles,
  onOpenChild,
  onAddChild,
  onChoosePlayer,
  onReset,
  onSignOut,
  onLetPlay = () => {},
  playingName = null,
  focusHeading,
  testSessions = [],
  onStartTestSession,
  onEndTestSession,
  onOpenFacilitator,
  onOpenTestSession,
  startOpen = false,
  initialTesterLabel,
}) {
  const [status, setStatus] = useState('')
  const [startShown, setStartShown] = useState(startOpen)
  const startFormId = useId()
  const activeSession = testSessions.find((session) => session.status === 'active') ?? null
  const testerLabel =
    initialTesterLabel ??
    (testSessions.length > 0 ? nextTesterLabel(testSessions[0].testerLabel) : DEFAULT_TESTER_LABEL)

  async function handleReset() {
    try {
      await onReset()
      setStatus('Demo data was reset.')
    } catch (error) {
      setStatus(
        error?.status === 403
          ? 'Grown-up access timed out. Go Back and open Parent or Teacher again.'
          : 'Could not reset the demo data. Check that the game server is running.',
      )
    }
  }

  return (
    <main className="screen grown-up__main">
      <div className="page-head">
        <ScreenHeading focusOnMount={focusHeading} id="children-title">
          Children
        </ScreenHeading>
        <p className="page-head__note">
          Words to practice are the ones that took more than one try in recent rounds.
        </p>
      </div>
      <p className="status" role="status">
        {status}
      </p>

      <section id="children" className="grown-up__section" aria-labelledby="children-title">
        {profiles.length === 0 ? (
          <p className="panel">No children yet. Add one below.</p>
        ) : (
          <ChildrenTable profiles={profiles} onOpenChild={onOpenChild} onLetPlay={onLetPlay} />
        )}
        <div className="panel-pair">
          <section className="panel" aria-labelledby="add-child-title">
            <h2 id="add-child-title" className="panel__title">
              Add a child
            </h2>
            <AddChildForm onAdd={onAddChild} />
          </section>
          <section className="panel" aria-labelledby="player-title">
            <h2 id="player-title" className="panel__title">
              Playing on this device
            </h2>
            <p>
              {playingName ? (
                <>
                  <strong>{playingName}</strong> plays here until you switch.
                </>
              ) : (
                'Nobody is playing on this device yet.'
              )}
            </p>
            <div>
              <button type="button" className="btn btn--secondary" onClick={onChoosePlayer}>
                <Icon name="people" size={22} />
                <span>Switch player</span>
              </button>
            </div>
          </section>
        </div>
      </section>

      <section id="testing" className="panel" aria-labelledby="testing-title">
        <h2 id="testing-title" className="panel__title">
          Usability testing
        </h2>
        <div className="button-row">
          <button
            type="button"
            className="btn btn--secondary"
            aria-expanded={startShown}
            aria-controls={startFormId}
            onClick={() => setStartShown((shown) => !shown)}
          >
            <Icon name="play" />
            <span>Start Usability Test</span>
          </button>
          <button type="button" className="btn btn--secondary" onClick={onOpenFacilitator}>
            <Icon name="sliders" />
            <span>Open facilitator console</span>
          </button>
        </div>
        <div id={startFormId} hidden={!startShown}>
          {startShown && (
            <StartTestSessionForm
              initialLabel={testerLabel}
              profiles={profiles}
              activeSession={activeSession}
              onStart={onStartTestSession}
              onEndActive={async () => {
                if (activeSession) await onEndTestSession(activeSession.id)
              }}
            />
          )}
        </div>

        <h3 className="test-sessions__title">Past sessions</h3>
        {testSessions.length === 0 ? (
          <p>No sessions yet.</p>
        ) : (
          <ul className="round-list">
            {testSessions.map((session) => (
              <li key={session.id}>
                <button
                  type="button"
                  className="round-list__button"
                  onClick={() => onOpenTestSession(session.id)}
                >
                  <span className="round-list__date">{session.testerLabel}</span>
                  <span className="round-list__meta">
                    {session.status === 'active' ? 'Running' : 'Ended'} · Started{' '}
                    {formatDate(session.startedAt)}
                  </span>
                  <span className="round-list__open">
                    View results
                    <Icon name="next" size={22} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ResetDemo id="demo" onReset={handleReset} />
      <DeviceSignIn id="device" username={username} onSignOut={onSignOut} />
    </main>
  )
}
