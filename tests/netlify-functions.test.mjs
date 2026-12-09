import assert from 'node:assert/strict'
import { after, test } from 'node:test'

const originalGeminiKey = process.env.GEMINI_API_KEY
delete process.env.GEMINI_API_KEY

const [{ handler: healthHandler }, { handler: plansHandler }] = await Promise.all([
  import('../netlify/functions/health.mjs'),
  import('../netlify/functions/plans.mjs'),
])

after(() => {
  if (originalGeminiKey === undefined) {
    delete process.env.GEMINI_API_KEY
  } else {
    process.env.GEMINI_API_KEY = originalGeminiKey
  }
})

function eventDateOffset(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function planEvent(eventDate, budget = 50000) {
  return {
    httpMethod: 'POST',
    body: JSON.stringify({
      eventType: 'Workshop',
      eventDate,
      budget,
      guestCount: 120,
    }),
  }
}

test('health function returns the current AI mode', async () => {
  const response = await healthHandler({ httpMethod: 'GET' })

  assert.equal(response.statusCode, 200)
  assert.equal(response.headers['Content-Type'], 'application/json; charset=utf-8')
  assert.deepEqual(JSON.parse(response.body), { status: 'ok', aiMode: 'demo' })
})

test('health function rejects unsupported methods', async () => {
  const response = await healthHandler({ httpMethod: 'POST' })

  assert.equal(response.statusCode, 405)
  assert.equal(response.headers.Allow, 'GET, HEAD')
})

test('plans function accepts today and future dates with exact budget allocations', async () => {
  for (const [date, budget] of [[eventDateOffset(0), 50000], [eventDateOffset(1), 49999]]) {
    const response = await plansHandler(planEvent(date, budget))
    const result = JSON.parse(response.body)

    assert.equal(response.statusCode, 200)
    assert.equal(result.mode, 'demo')
    assert.equal(result.details.eventDate, date)
    assert.equal(result.plan.budget.breakdown.reduce((sum, item) => sum + item.percentage, 0), 100)
    assert.equal(
      result.plan.budget.breakdown.reduce((sum, item) => sum + Math.round(item.amount * 100), 0),
      budget * 100,
    )
    assert.equal(result.plan.budget.remaining, 0)
  }
})

test('plans function rejects a past event date with HTTP 400', async () => {
  const response = await plansHandler(planEvent(eventDateOffset(-1)))
  const result = JSON.parse(response.body)

  assert.equal(response.statusCode, 400)
  assert.match(result.error, /past/i)
})

test('plans function reports malformed JSON and unsupported methods', async () => {
  const malformed = await plansHandler({ httpMethod: 'POST', body: '{invalid' })
  const unsupported = await plansHandler({ httpMethod: 'GET' })

  assert.equal(malformed.statusCode, 400)
  assert.equal(unsupported.statusCode, 405)
  assert.equal(unsupported.headers.Allow, 'POST')
})
