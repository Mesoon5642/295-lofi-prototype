import { useCallback, useContext, useEffect, useId, useReducer, useRef, useState } from 'react'
import { sendRoundAction } from '../api/progress.js'
import { getAudioSupport, playClip } from '../audio/player.js'
import ExplanationForm from '../components/ExplanationForm.jsx'
import Icon from '../components/Icon.jsx'
import PauseDialog from '../components/PauseDialog.jsx'
import Picture from '../components/Picture.jsx'
import ProgressTrack from '../components/ProgressTrack.jsx'
import ScreenHeading from '../components/ScreenHeading.jsx'
import { SettingsContext } from '../components/settingsContext.js'
import TopBar from '../components/TopBar.jsx'
import WordChoice from '../components/WordChoice.jsx'
import { ACTIVITIES, FEEDBACK, MATCH_THE_WORD } from '../content/activities.js'
import { getCurrentQuestion, getFeedback, roundReducer } from '../game/index.js'

function Feedback({ kind, attempts }) {
  if (kind === 'correct') {
    return (
      <p className="feedback feedback--correct">
        <Icon name="check" size={34} />
        <span>{FEEDBACK.correct}</span>
      </p>
    )
  }
  if (kind === 'incorrect') {
    // Keyed by attempts so a repeated "try again" is announced again.
    return (
      <p key={attempts} className="feedback feedback--retry">
        <Icon name="retry" size={34} />
        <span>{FEEDBACK.incorrect}</span>
      </p>
    )
  }
  return null
}

// `sendAction`, `playAudio` and `audioSupport` default to the real API and Howler
// player; tests pass hand-written stand-ins.
export default function ActivityScreen({
  initialRound,
  onBack,
  onComplete,
  focusHeading,
  sendAction = sendRoundAction,
  playAudio = playClip,
  audioSupport = getAudioSupport,
}) {
  const [round, applyLocally] = useReducer(roundReducer, initialRound)
  const [audioAvailable] = useState(() => audioSupport() === 'available')
  const [saveFailed, setSaveFailed] = useState(false)
  const [tipFor, setTipFor] = useState(null)
  const { settings } = useContext(SettingsContext)
  const activity = ACTIVITIES.find((a) => a.id === round.activityId) ?? MATCH_THE_WORD
  const askExplanation = settings.explanations === 'on'
  const question = getCurrentQuestion(round)
  const feedback = getFeedback(question)
  const total = round.questions.length
  const promptId = useId()

  const promptRef = useRef(null)
  const nextRef = useRef(null)
  const pauseRef = useRef(null)
  const shownIndex = useRef(round.currentIndex)
  const wasPaused = useRef(round.paused)

  // Each action shows right away (the same reducer runs here) and is sent to the
  // server, which applies it to the stored round, so a refresh keeps the child's
  // progress. The API module sends actions in order.
  const roundId = initialRound.id
  const dispatch = useCallback(
    (action) => {
      applyLocally(action)
      sendAction(roundId, action).then(
        () => setSaveFailed(false),
        () => setSaveFailed(true),
      )
    },
    [roundId, sendAction],
  )

  useEffect(() => {
    if (round.status === 'completed') onComplete(round)
  }, [round, onComplete])

  // After Next, move focus to the new question for keyboard users.
  useEffect(() => {
    if (shownIndex.current !== round.currentIndex) {
      shownIndex.current = round.currentIndex
      promptRef.current?.focus()
    }
  }, [round.currentIndex])

  // After the pause dialog closes, return focus to the Pause button.
  useEffect(() => {
    if (wasPaused.current && !round.paused) pauseRef.current?.focus()
    wasPaused.current = round.paused
  }, [round.paused])

  function say(text) {
    if (playAudio(text)) dispatch({ type: 'USE_AUDIO' })
  }

  function finishExplanation(action) {
    dispatch(action)
    nextRef.current?.focus()
  }

  function handleContinue() {
    if (round.paused) dispatch({ type: 'CONTINUE' })
  }

  const tipKey = String(round.currentIndex)
  const tipOpen = question.correct && tipFor === tipKey

  // Help sits by the question. Before the right answer it shows the hint; after it,
  // a short tip about Next.
  function handleHelp() {
    if (question.correct) setTipFor((open) => (open === tipKey ? null : tipKey))
    else dispatch({ type: 'USE_HINT' })
  }

  const pauseButton = (
    <button
      ref={pauseRef}
      type="button"
      className="btn btn--quiet"
      onClick={() => dispatch({ type: 'PAUSE' })}
    >
      <Icon name="pause" size={22} />
      <span>Pause</span>
    </button>
  )

  return (
    <>
      <TopBar
        onBack={onBack}
        backLabel="Home"
        backIcon="home"
        showHelp={false}
        center={<ProgressTrack current={round.currentIndex + 1} total={total} />}
        end={pauseButton}
      />
      <main className="screen screen--activity">
        <ScreenHeading focusOnMount={focusHeading} className="visually-hidden">
          {activity.title}
        </ScreenHeading>

        <section className="question" aria-labelledby={promptId}>
          <div className="prompt-row">
            <button
              type="button"
              className="icon-button icon-button--primary icon-button--hear"
              onClick={() => say(activity.instruction)}
              disabled={!audioAvailable}
              aria-label="Hear Instructions"
            >
              <Icon name="speaker" size={30} />
            </button>
            <h2 id={promptId} ref={promptRef} tabIndex={-1} className="question__prompt">
              <span className="visually-hidden">
                Word {round.currentIndex + 1} of {total}.{' '}
              </span>
              {activity.instruction}
            </h2>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleHelp}
              aria-expanded={question.correct ? tipOpen : undefined}
            >
              <Icon name="bulb" size={22} />
              <span>Help</span>
            </button>
          </div>
          {!audioAvailable && (
            <p className="audio-note">
              <Icon name="muted" />
              <span>Audio unavailable</span>
            </p>
          )}
          <Picture pictureId={question.pictureId} className="question__picture" />
          <ul className="word-list">
            {question.options.map((word) => (
              <WordChoice
                key={`${round.currentIndex}-${word}`}
                word={word}
                locked={question.correct}
                isAnswer={question.correct && word === question.target}
                tried={!question.correct && word !== question.target && question.selections.includes(word)}
                onSelect={(w) => dispatch({ type: 'SELECT', word: w })}
                onSpeak={say}
                audioAvailable={audioAvailable}
                showSpeaker={settings.wordAudio === 'on'}
              />
            ))}
          </ul>
        </section>

        <div className="hint-region" aria-live="polite">
          {question.hintUsed && !question.correct && (
            <p className="hint">
              <Icon name="bulb" />
              <span>{question.hint}</span>
            </p>
          )}
          {tipOpen && (
            <p className="tip">
              <Icon name="bulb" />
              <span>You found it! Press Next for a new word.</span>
            </p>
          )}
        </div>

        {/* Feedback and Next share a row. The explanation prompt, when it shows, takes a
            row of its own between them; Next stays the same element, so focus can
            move to it after Save or Skip. */}
        <div className="answer-row">
          <div className="feedback-region" aria-live="polite">
            <Feedback kind={feedback} attempts={question.attempts} />
          </div>
          {askExplanation && question.correct && !question.explanationDone && (
            <ExplanationForm
              key={round.currentIndex}
              onSave={(text) => finishExplanation({ type: 'SAVE_EXPLANATION', text })}
              onSkip={() => finishExplanation({ type: 'SKIP_EXPLANATION' })}
            />
          )}
          {question.correct && question.explanationDone && question.explanation && (
            <p className="thanks">Thanks for telling us!</p>
          )}
          {question.correct && (
            <button
              ref={nextRef}
              type="button"
              className="btn btn--primary btn--big answer-row__next"
              onClick={() => dispatch({ type: 'NEXT', now: new Date().toISOString() })}
            >
              <span>Next</span>
              <Icon name="next" size={32} />
            </button>
          )}
        </div>

        {saveFailed && (
          <p className="save-note" role="status">
            Progress isn&rsquo;t being saved right now. A grown-up can check the game server.
          </p>
        )}

        {round.paused && <PauseDialog onContinue={handleContinue} />}
      </main>
    </>
  )
}
