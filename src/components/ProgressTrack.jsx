import Icon from './Icon.jsx'

// Where the child is in the round: done steps are filled with a tick, the current step
// has its number in a sunflower ring, later steps are outlined. A visible "N of 5"
// says the same in words. Shows place in the round, never a score.
export default function ProgressTrack({ current, total }) {
  return (
    <div className="progress">
      <ol className="progress-track" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => {
          const step = i + 1
          let state = 'is-todo'
          if (step < current) state = 'is-done'
          else if (step === current) state = 'is-current'
          return (
            <li key={step} className={`progress-track__step ${state}`}>
              {state === 'is-done' && <Icon name="check" size={20} />}
              {state === 'is-current' && step}
            </li>
          )
        })}
      </ol>
      <p className="progress__text">
        {current} of {total}
      </p>
    </div>
  )
}
