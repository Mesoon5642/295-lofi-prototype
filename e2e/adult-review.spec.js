// README demo scenario 5: a grown-up reviews the round Alex just finished.
import { expect, test } from '@playwright/test'
import {
  SAMPLE_ROUND_COUNT,
  alexRoundsFinished,
  alexRow,
  completedRounds,
  finishRound,
  getRound,
  nextButton,
  openParentView,
  pageHeading,
  resetDemo,
  signInAndPickAlex,
  startMatchTheWord,
  wordButton,
  openAllRounds,
  roundDetail,
  wordCard,
  wrongWord,
} from './helpers.js'

test.beforeEach(async ({ request }) => {
  await resetDemo(request)
})

test('the parent view shows the new round once, with the tricky word marked', async ({ page }) => {
  await signInAndPickAlex(page)
  const roundId = await startMatchTheWord(page)
  const round = await getRound(page.request, roundId)
  const tricky = round.questions[0]
  const wrong = wrongWord(tricky)

  // First word: a wrong try, Help, then the right word (two tries, help used).
  await wordButton(page, wrong).click()
  await expect(page.getByText("Let's try again")).toBeVisible()
  await page.getByRole('button', { name: 'Help', exact: true }).click()
  await expect(page.getByText(tricky.hint)).toBeVisible()
  await wordButton(page, tricky.target).click()
  await expect(nextButton(page)).toBeVisible()
  await nextButton(page).click()
  await finishRound(page, round, 1)

  // A refresh after finishing stays on the summary.
  await expect(page).toHaveURL(new RegExp(`/summary/${roundId}$`))
  await page.reload()
  await expect(page).toHaveURL(new RegExp(`/summary/${roundId}$`))
  await expect(pageHeading(page, 'You finished 5 words!')).toBeVisible()

  // Home → Parent or Teacher → password.
  await page.getByRole('main').getByRole('button', { name: 'Home', exact: true }).click()
  await expect(pageHeading(page, 'Hi, Alex!')).toBeVisible()
  await openParentView(page)
  await expect(alexRoundsFinished(page)).toHaveText(String(SAMPLE_ROUND_COUNT + 1))

  // View results: the new round is listed exactly once, newest first.
  await alexRow(page).click()
  await expect(pageHeading(page, /Alex.s reading/)).toBeVisible()
  await openAllRounds(page)
  const rounds = completedRounds(page)
  await expect(rounds).toHaveCount(SAMPLE_ROUND_COUNT + 1)
  const newRounds = rounds.filter({ hasNotText: 'Sample data' })
  await expect(newRounds).toHaveCount(1)
  await expect(rounds.first()).not.toContainText('Sample data')
  await expect(newRounds.first()).toContainText(`Practice: ${tricky.target}`)

  // Open it: the Progress tab shows it word by word, with the tricky word's two tries.
  await newRounds.first().getByRole('button').click()
  await expect(roundDetail(page).getByRole('heading', { level: 2 })).toBeFocused()
  await expect(page).toHaveURL(/[?&]round=/)
  await expect(roundDetail(page).getByText('5 words. Help used on 1. Audio used on 0.')).toBeVisible()
  await expect(roundDetail(page).getByRole('listitem')).toHaveCount(5)

  const trickyCard = wordCard(page, tricky.target)
  await expect(trickyCard).toContainText('2 tries')
  await expect(trickyCard).toContainText(`Chose: ${wrong}, then ${tricky.target}`)
  await expect(trickyCard).toContainText('Used a hint')
  await expect(trickyCard).not.toContainText('Heard the word read aloud')

  for (const question of round.questions.slice(1)) {
    const card = wordCard(page, question.target)
    await expect(card).toContainText('First try')
    await expect(card).toContainText(`Chose: ${question.target}`)
    await expect(card).not.toContainText('Used a hint')
  }

  // A refresh keeps the chosen round.
  await page.reload()
  await expect(wordCard(page, tricky.target)).toContainText('2 tries')
})
