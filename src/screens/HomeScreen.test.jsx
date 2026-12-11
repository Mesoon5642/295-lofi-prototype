import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MATCH_THE_WORD, PRACTICE_TRICKY_WORDS } from '../content/activities.js'
import { renderWithRouter } from '../test/renderWithRouter.jsx'
import HomeScreen from './HomeScreen.jsx'

const NO_PROGRESS = { [MATCH_THE_WORD.id]: null, [PRACTICE_TRICKY_WORDS.id]: null }

function renderHome({ practiceWords = [], progress = NO_PROGRESS } = {}) {
  const calls = []
  const view = renderWithRouter(
    <HomeScreen
      childName="Alex"
      progress={progress}
      practiceWords={practiceWords}
      onStart={(activityId) => calls.push(['start', activityId])}
      starting={false}
      error=""
      onGrownUps={() => calls.push(['grown-ups'])}
    />,
  )
  return { ...view, calls }
}

describe('HomeScreen', () => {
  it('greets the child and starts Match the Word', async () => {
    const { user, calls } = renderHome()

    expect(screen.getByRole('heading', { level: 1, name: 'Hi, Alex!' })).toBeTruthy()
    expect(screen.getByText('What do you want to play?')).toBeTruthy()
    const card = screen.getByRole('region', { name: MATCH_THE_WORD.title })
    expect(within(card).getByText(MATCH_THE_WORD.description)).toBeTruthy()
    await user.click(within(card).getByRole('button', { name: 'Start' }))

    expect(calls).toEqual([['start', MATCH_THE_WORD.id]])
  })

  it('has Help, Settings and Grown-ups, and a Hear button on each card', () => {
    renderHome({ practiceWords: ['hat'] })

    for (const name of ['Help', 'Settings', 'Grown-ups']) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
    expect(screen.getByRole('button', { name: `Hear about ${MATCH_THE_WORD.title}` })).toBeTruthy()
    expect(screen.getByRole('button', { name: `Hear about ${PRACTICE_TRICKY_WORDS.title}` })).toBeTruthy()
  })

  it('asks for the grown-up password before calling onGrownUps', async () => {
    const { user, calls } = renderHome()

    await user.click(screen.getByRole('button', { name: 'Grown-ups' }))

    // jsdom has no showModal(), so the dialog stays closed and needs `hidden: true`.
    expect(screen.getByRole('heading', { name: 'Parent or Teacher', hidden: true })).toBeTruthy()
    expect(calls).toEqual([])
  })

  it('hides the Tricky Words card when there are no practice words', () => {
    renderHome({ practiceWords: [] })

    expect(screen.queryByRole('region', { name: PRACTICE_TRICKY_WORDS.title })).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Start' })).toHaveLength(1)
  })

  it('shows the Tricky Words card with practice words and starts it', async () => {
    const { user, calls } = renderHome({ practiceWords: ['hat', 'dog'] })

    const card = screen.getByRole('region', { name: PRACTICE_TRICKY_WORDS.title })
    expect(within(card).getByText('2 words to practice')).toBeTruthy()
    await user.click(within(card).getByRole('button', { name: 'Start' }))

    expect(calls).toEqual([['start', PRACTICE_TRICKY_WORDS.id]])
  })

  it('offers Keep going and says which word the child is on for a round in progress', () => {
    renderHome({ progress: { ...NO_PROGRESS, [MATCH_THE_WORD.id]: { current: 3, total: 5 } } })

    const card = screen.getByRole('region', { name: MATCH_THE_WORD.title })
    expect(within(card).getByRole('button', { name: 'Keep going' })).toBeTruthy()
    expect(within(card).getByText('Word 3 of 5')).toBeTruthy()
    expect(within(card).queryByText(MATCH_THE_WORD.description)).toBeNull()
  })

  it('shows the Tricky Words card while a practice round is in progress', () => {
    renderHome({ practiceWords: [], progress: { ...NO_PROGRESS, [PRACTICE_TRICKY_WORDS.id]: { current: 2, total: 5 } } })

    const card = screen.getByRole('region', { name: PRACTICE_TRICKY_WORDS.title })
    expect(within(card).getByRole('button', { name: 'Keep going' })).toBeTruthy()
    expect(within(card).getByText('Word 2 of 5')).toBeTruthy()
  })
})
