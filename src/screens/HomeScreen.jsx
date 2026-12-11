import { useState } from 'react'
import { describeActivity } from '../audio/clips.js'
import { getAudioSupport, playClip } from '../audio/player.js'
import Icon from '../components/Icon.jsx'
import Picture from '../components/Picture.jsx'
import ScreenHeading from '../components/ScreenHeading.jsx'
import TopBar from '../components/TopBar.jsx'
import UnlockDialog from '../components/UnlockDialog.jsx'
import { MATCH_THE_WORD, PRACTICE_TRICKY_WORDS } from '../content/activities.js'

// "Word 3 of 5" with small dots: done, current (sunflower ring), later. Place only.
function RoundPlace({ current, total }) {
  return (
    <div className="activity-card__status">
      <p className="activity-card__text">
        Word {current} of {total}
      </p>
      <ol className="mini-track" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => {
          let state = 'is-todo'
          if (i + 1 < current) state = 'is-done'
          else if (i + 1 === current) state = 'is-current'
          return <li key={i} className={`mini-track__dot ${state}`} />
        })}
      </ol>
    </div>
  )
}

// One game: a tinted picture panel, a round Hear button (title and description read
// aloud), the title, a status line, and Start / Keep going.
function GameCard({ activity, status, progress, onStart, starting, audioAvailable }) {
  const titleId = `${activity.id}-title`
  return (
    <section className="activity-card" aria-labelledby={titleId}>
      <div className="activity-card__panel" style={{ background: activity.tint }}>
        <Picture pictureId={activity.pictureId} decorative className="activity-card__picture" />
      </div>
      <div className="activity-card__body">
        <h2 id={titleId} className="activity-card__title">
          {activity.title}
        </h2>
        {progress ? <RoundPlace current={progress.current} total={progress.total} /> : status}
        <button
          type="button"
          className="icon-button icon-button--primary activity-card__hear"
          onClick={() => playClip(describeActivity(activity))}
          disabled={!audioAvailable}
          aria-label={`Hear about ${activity.title}`}
        >
          <Icon name="speaker" size={30} />
        </button>
        <button
          type="button"
          className="btn btn--primary btn--big activity-card__start"
          onClick={onStart}
          aria-disabled={starting || undefined}
        >
          <Icon name="play" size={30} />
          <span>{progress ? 'Keep going' : 'Start'}</span>
        </button>
      </div>
    </section>
  )
}

// The child's home: a greeting, Help / Settings / Grown-ups, and a card per game.
// `progress`: { [activityId]: { current, total } | null } for rounds in progress.
// `practiceWords`: recently tricky words. The Tricky Words card shows when there are
// some, or when a practice round is already in progress. `onGrownUps` runs once the
// grown-up's password is accepted.
export default function HomeScreen({
  childName,
  progress,
  practiceWords,
  onStart,
  starting,
  error,
  onGrownUps,
  focusHeading,
}) {
  const [audioAvailable] = useState(() => getAudioSupport() === 'available')
  const [unlocking, setUnlocking] = useState(false)
  const showPractice = practiceWords.length > 0 || Boolean(progress[PRACTICE_TRICKY_WORDS.id])
  const practiceCount = Math.min(practiceWords.length, PRACTICE_TRICKY_WORDS.questionCount)

  return (
    <main className="screen screen--home">
      <TopBar
        className="top-bar--home"
        start={
          <div className="home-greeting">
            <ScreenHeading focusOnMount={focusHeading}>Hi, {childName}!</ScreenHeading>
            <p className="lead">What do you want to play?</p>
          </div>
        }
        helpTip="Pick a game and press Start. A grown-up can change settings."
        settingsAtEnd
        end={
          <button type="button" className="btn btn--quiet" onClick={() => setUnlocking(true)}>
            <Icon name="lock" size={22} />
            <span>Grown-ups</span>
          </button>
        }
      />
      {!audioAvailable && (
        <p className="audio-note">
          <Icon name="muted" />
          <span>Audio unavailable</span>
        </p>
      )}
      <p className="screen-error" role="alert">
        {error}
      </p>
      <div className="activity-cards">
        <GameCard
          activity={MATCH_THE_WORD}
          status={<p className="activity-card__text">{MATCH_THE_WORD.description}</p>}
          progress={progress[MATCH_THE_WORD.id]}
          onStart={() => onStart(MATCH_THE_WORD.id)}
          starting={starting}
          audioAvailable={audioAvailable}
        />
        {showPractice && (
          <GameCard
            activity={PRACTICE_TRICKY_WORDS}
            status={
              <p className="activity-card__text activity-card__text--retry">
                <Icon name="flag" size={24} />
                <span>
                  {practiceCount} {practiceCount === 1 ? 'word' : 'words'} to practice
                </span>
              </p>
            }
            progress={progress[PRACTICE_TRICKY_WORDS.id]}
            onStart={() => onStart(PRACTICE_TRICKY_WORDS.id)}
            starting={starting}
            audioAvailable={audioAvailable}
          />
        )}
      </div>
      {unlocking && <UnlockDialog onUnlock={onGrownUps} onClose={() => setUnlocking(false)} />}
    </main>
  )
}
