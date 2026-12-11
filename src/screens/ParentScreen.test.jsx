import { screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { SEED_ROUNDS } from '../../server/seed/seedData.js'
import { DEFAULT_SETTINGS } from '../content/settings.js'
import { recentPracticeWords, summarizeRound, wordHistory } from '../game/index.js'
import { renderWithRouter } from '../test/renderWithRouter.jsx'
import ParentScreen from './ParentScreen.jsx'

// The screen takes rounds newest first.
const ROUNDS = [...SEED_ROUNDS].sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1))

// Keeps the chosen round in a variable, the way the route keeps it in ?round=.
function Harness({ onOpenRound, onBack }) {
  const [roundId, setRoundId] = useState(null)
  return (
    <ParentScreen
      child={{ id: 'child-alex', name: 'Alex' }}
      rounds={ROUNDS}
      settings={DEFAULT_SETTINGS}
      onSettingsChange={() => {}}
      onBack={onBack}
      roundId={roundId}
      onChooseRound={setRoundId}
      onOpenRound={onOpenRound}
    />
  )
}

function renderParent({ onOpenRound, onBack = () => {} } = {}) {
  return renderWithRouter(<Harness onOpenRound={onOpenRound} onBack={onBack} />)
}

const roundButtons = () => screen.getAllByRole('button', { name: /View details/ })
const detail = () => screen.getByRole('region', { name: /word by word/ })

// The word cards of the round detail, by word.
function cardFor(word) {
  return within(detail())
    .getAllByRole('listitem')
    .find((item) => within(item).queryByRole('heading', { level: 3, name: word }))
}

async function openAllRounds(user) {
  await user.click(screen.getByRole('tab', { name: 'All rounds' }))
}

describe('ParentScreen', () => {
  it('lists every sample round under All rounds, with a "Sample data" badge', async () => {
    const { user } = renderParent()

    expect(screen.getByRole('heading', { level: 1, name: 'Alex’s reading' })).toBeTruthy()
    expect(screen.getByText(new RegExp(`^${SEED_ROUNDS.length} rounds, `))).toBeTruthy()
    await openAllRounds(user)
    const buttons = within(screen.getByRole('region', { name: 'Completed rounds' })).getAllByRole('button', {
      name: /View details/,
    })
    expect(buttons).toHaveLength(SEED_ROUNDS.length)
    buttons.forEach((button, i) => {
      expect(within(button).getByText('Sample data')).toBeTruthy()
      const { practiceWords } = summarizeRound(ROUNDS[i])
      expect(button.textContent).toContain(`Practice: ${practiceWords.join(', ')}`)
    })
  })

  it('shows the words to practice from recent rounds', () => {
    renderParent()

    const section = screen.getByRole('region', { name: 'Words to practice' })
    const items = within(section).getAllByRole('listitem')
    const expected = recentPracticeWords(ROUNDS)
    expect(expected.length).toBeGreaterThan(0)
    expect(items).toHaveLength(expected.length)
    items.forEach((item, i) => {
      const { word, roundsNeedingPractice } = expected[i]
      const unit = roundsNeedingPractice === 1 ? 'round' : 'rounds'
      expect(item.textContent).toBe(`${word}took more than one try in ${roundsNeedingPractice} ${unit}`)
    })
  })

  it('tabs: arrow keys move between Progress, Reading settings and All rounds', async () => {
    const { user } = renderParent()
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Progress', 'Reading settings', 'All rounds'])
    expect(tabs[0].getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tabpanel', { name: 'Progress' })).toBeTruthy()

    tabs[0].focus()
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(tabs[1])
    expect(tabs[1].getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tabpanel', { name: 'Reading settings' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Text size' })).toBeTruthy()

    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(document.activeElement).toBe(tabs[2])
    expect(screen.getByRole('region', { name: 'Completed rounds' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Words to practice' })).toBeNull()
  })

  it('grid: one row per word, one column per recent round, oldest first', () => {
    renderParent()
    const history = wordHistory(ROUNDS)
    const grid = screen.getByRole('table', { name: /Each word in the recent rounds/ })
    const [header, ...rows] = within(grid).getAllByRole('row')

    const columns = within(header).getAllByRole('columnheader')
    expect(columns).toHaveLength(history.rounds.length + 2)
    expect(columns.at(-1).textContent).toBe('Overall')
    expect(rows).toHaveLength(history.words.length)
    rows.forEach((row, i) => {
      const { word, results, trickyCount } = history.words[i]
      expect(within(row).getByRole('rowheader').textContent).toBe(word)
      const cells = within(row).getAllByRole('cell')
      results.forEach((result, j) => {
        const text = { first: 'First try', more: 'More tries' }[result] ?? 'Not in this round'
        expect(cells[j].textContent).toContain(text)
      })
      const played = results.filter(Boolean).length
      expect(cells.at(-1).textContent).toBe(trickyCount > 0 ? `Tricky in ${trickyCount} of ${played}` : 'Always first try')
    })
  })

  it('round detail: the newest round by default, one card per word', () => {
    renderParent()
    const { words } = summarizeRound(ROUNDS[0])
    expect(within(detail()).getAllByRole('listitem')).toHaveLength(words.length)
    expect(words.some((w) => w.needsPractice)).toBe(true)
    for (const w of words) {
      const card = cardFor(w.word)
      expect(card.textContent).toContain(w.attempts === 1 ? 'First try' : `${w.attempts} tries`)
      expect(card.textContent).toContain(`Chose: ${w.selections.join(', then ')}`)
    }
  })

  it('opens a round from All rounds: Progress shows it and focus moves to its heading', async () => {
    const opened = []
    const { user } = renderParent({ onOpenRound: (id) => opened.push(id) })
    const round = ROUNDS[1]

    await openAllRounds(user)
    await user.click(roundButtons()[1])

    expect(opened).toEqual([round.id])
    expect(screen.getByRole('tab', { name: 'Progress' }).getAttribute('aria-selected')).toBe('true')
    const heading = within(detail()).getByRole('heading', { level: 2 })
    expect(document.activeElement).toBe(heading)
    const { words } = summarizeRound(round)
    expect(within(detail()).getAllByRole('listitem')).toHaveLength(words.length)
    expect(words.every((w) => cardFor(w.word))).toBe(true)
  })

  it('a column header in the grid opens that round', async () => {
    const opened = []
    const { user } = renderParent({ onOpenRound: (id) => opened.push(id) })
    const history = wordHistory(ROUNDS)
    const oldest = history.rounds[0]

    await user.click(screen.getAllByRole('button', { name: /^Round on / })[0])

    expect(opened).toEqual([oldest.id])
    expect(screen.getAllByRole('button', { name: /^Round on / })[0].getAttribute('aria-current')).toBe('true')
  })

  it('Children goes back to the grown-up area', async () => {
    const backs = []
    const { user } = renderParent({ onBack: () => backs.push('back') })
    await user.click(screen.getByRole('button', { name: 'Children' }))
    expect(backs).toEqual(['back'])
  })
})
