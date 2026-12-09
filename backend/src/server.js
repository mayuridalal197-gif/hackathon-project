import 'dotenv/config'
import express from 'express'
import cors from 'cors'

const app = express()
const port = Number(process.env.PORT || 3001)

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }))
app.use(express.json({ limit: '1mb' }))

const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY)
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash'

function localDateString(date) {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function isValidDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
}

function validateEvent(body = {}) {
  const eventType = String(body.eventType || '').trim()
  const eventDate = String(body.eventDate || '').trim()
  const budget = Number(body.budget)
  const guestCount = Number(body.guestCount)

  if (!eventType) return 'Please select an event type.'
  if (!eventDate) return 'Please choose an event date.'
  if (!isValidDateOnly(eventDate)) return 'Please enter a valid event date in YYYY-MM-DD format.'
  if (eventDate < localDateString(new Date())) return 'Event date cannot be in the past.'
  if (!Number.isFinite(budget) || budget <= 0) return 'Budget must be greater than zero.'
  if (!Number.isInteger(guestCount) || guestCount < 1) return 'Guest count must be a whole number greater than zero.'

  return null
}

function allocateBudget(total, categories) {
  if (!categories.length) return []

  const weights = categories.map((item) => {
    const weight = Number(item.percentage)
    return Number.isFinite(weight) && weight > 0 ? weight : 0
  })
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0)
  const normalizedWeights = weightTotal > 0 ? weights : weights.map(() => 1)
  const normalizedTotal = normalizedWeights.reduce((sum, weight) => sum + weight, 0)
  const rawPercentages = normalizedWeights.map((weight) => (weight / normalizedTotal) * 100)
  const percentages = rawPercentages.map(Math.floor)
  let percentageRemainder = 100 - percentages.reduce((sum, percentage) => sum + percentage, 0)
  const percentageOrder = rawPercentages
    .map((percentage, index) => ({ index, fraction: percentage - Math.floor(percentage) }))
    .sort((left, right) => right.fraction - left.fraction)
  for (let index = 0; index < percentageRemainder; index += 1) {
    percentages[percentageOrder[index % percentageOrder.length].index] += 1
  }

  const totalCents = Math.round(Number(total) * 100)
  let allocatedCents = 0
  return categories.map((item, index) => {
    const amountCents = index === categories.length - 1
      ? totalCents - allocatedCents
      : Math.floor((totalCents * percentages[index]) / 100)
    allocatedCents += amountCents
    return { ...item, percentage: percentages[index], amount: amountCents / 100 }
  })
}

function normalizeBudget(budget, total) {
  const breakdown = allocateBudget(total, Array.isArray(budget?.breakdown) ? budget.breakdown : [])
  const allocatedCents = breakdown.reduce((sum, item) => sum + Math.round(item.amount * 100), 0)
  const totalCents = Math.round(Number(total) * 100)
  return {
    ...(budget || {}),
    total: Number(total),
    remaining: (totalCents - allocatedCents) / 100,
    currency: 'INR',
    breakdown,
  }
}

function demoPlan(details) {
  const budget = Number(details.budget)
  const guests = Number(details.guestCount)
  const eventDate = new Date(`${details.eventDate}T00:00:00`)
  const dateLabel = eventDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const allocation = allocateBudget(budget, [
    { category: 'Venue', percentage: 30, color: '#6657e8' },
    { category: 'Food & Beverage', percentage: 35, color: '#ff9e57' },
    { category: 'Decor & Experience', percentage: 15, color: '#25b4a6' },
    { category: 'Entertainment', percentage: 10, color: '#ed6f92' },
    { category: 'Marketing & Materials', percentage: 6, color: '#67a7e8' },
    { category: 'Contingency', percentage: 4, color: '#bd9c64' },
  ])
  const budgetPlan = normalizeBudget({ breakdown: allocation }, budget)

  const tasks = [
    { id: 'task-1', title: 'Confirm venue and capacity', priority: 'High', owner: 'Mastermind', status: 'pending', due: 'D-21' },
    { id: 'task-2', title: 'Lock catering and guest menu', priority: 'High', owner: 'Workhorse', status: 'pending', due: 'D-14' },
    { id: 'task-3', title: 'Invite guests and collect confirmations', priority: 'Medium', owner: 'Workhorse', status: 'pending', due: 'D-10' },
    { id: 'task-4', title: 'Finalize decor and production', priority: 'Medium', owner: 'Mastermind', status: 'pending', due: 'D-7' },
    { id: 'task-5', title: 'Run final logistics review', priority: 'High', owner: 'Devil\'s Advocate', status: 'pending', due: 'D-2' },
  ]

  const schedule = [
    { id: 'slot-1', time: '09:00 AM', endTime: '10:00 AM', title: 'Setup and vendor arrival', type: 'Setup', duration: '60 min' },
    { id: 'slot-2', time: '10:00 AM', endTime: '11:00 AM', title: 'Guest check-in and welcome', type: 'Guest experience', duration: '60 min' },
    { id: 'slot-3', time: '11:00 AM', endTime: '12:30 PM', title: 'Main event program', type: 'Core activity', duration: '90 min' },
    { id: 'slot-4', time: '12:30 PM', endTime: '02:00 PM', title: 'Food and networking', type: 'Catering', duration: '90 min' },
    { id: 'slot-5', time: '02:00 PM', endTime: '03:00 PM', title: 'Closing and photo session', type: 'Wrap-up', duration: '60 min' },
    { id: 'slot-6', time: '03:00 PM', endTime: '04:00 PM', title: 'Cleanup and vendor exit', type: 'Operations', duration: '60 min' },
  ]

  const review = {
    approved: true,
    summary: 'The plan is practical for the stated budget and guest count. Keep the contingency reserve untouched until the final confirmation.',
    issues: [
      { severity: 'warning', category: 'Capacity', message: `Confirm that the venue can comfortably host ${guests} guests with the selected setup.` },
      { severity: 'suggestion', category: 'Operations', message: 'Add an on-site point of contact for vendors and guest issues.' },
      { severity: 'suggestion', category: 'Schedule', message: 'Keep 15 minutes between setup completion and guest arrival.' },
    ],
  }

  return {
    eventSummary: `${details.eventType} for ${guests} guests on ${dateLabel}`,
    tasks,
    schedule,
    budget: budgetPlan,
    checklist: [
      { id: 'check-1', title: 'Venue booking confirmed', owner: 'Operations', completed: true },
      { id: 'check-2', title: 'Catering quote approved', owner: 'Catering', completed: false },
      ...tasks.slice(2).map((task) => ({ id: `check-${task.id}`, title: task.title, owner: task.owner, completed: false })),
    ],
    review,
  }
}

async function callGemini(prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4, responseMimeType: 'application/json' },
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Gemini request failed (${response.status}): ${error.slice(0, 300)}`)
  }

  const data = await response.json()
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n')
  if (!text) throw new Error('Gemini returned an empty response.')

  try {
    return JSON.parse(text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim())
  } catch {
    throw new Error('Gemini returned an invalid JSON response.')
  }
}

async function runOrchestration(details) {
  if (!hasGeminiKey) {
    return {
      mode: 'demo',
      plan: demoPlan(details),
      agents: [
        { name: 'Mastermind', role: 'Planning & Schedule', status: 'complete', result: 'Demo task list and schedule generated.' },
        { name: 'Workhorse', role: 'Budget & Execution', status: 'complete', result: 'Demo budget, checklist, and execution plan generated.' },
        { name: 'Devil\'s Advocate', role: 'Risk Review', status: 'complete', result: 'The demo plan was reviewed for risks and conflicts.' },
      ],
      notice: 'Demo mode is active because GEMINI_API_KEY is not configured.',
    }
  }

  const context = JSON.stringify(details)
  try {
    const mastermind = await callGemini(
      `You are Mastermind, an event planning agent. Event input: ${context}. ` +
      `Create a practical task list and a same-day event schedule with time slots. ` +
      `Return ONLY valid JSON with this shape: {"eventSummary":string,"tasks":[{"id":string,"title":string,"priority":"High|Medium|Low","owner":string,"status":"pending","due":string}],` +
      `"schedule":[{"id":string,"time":string,"endTime":string,"title":string,"type":string,"duration":string}]}. ` +
      `Use INR, account for the guest count, and avoid conflicting tasks.`
    )

    let workhorse = await callGemini(
      `You are Workhorse, an execution agent. Event input: ${context}. Mastermind output: ${JSON.stringify(mastermind)}. ` +
      `Generate a practical budget breakdown in INR, an interactive-style checklist, and an execution plan. ` +
      `The sum of budget breakdown amounts must equal exactly the total budget. ` +
      `Return ONLY valid JSON with this shape: {"budget":{"total":number,"remaining":number,"currency":"INR","breakdown":[{"category":string,"percentage":number,"amount":number,"color":string}]},"checklist":[{"id":string,"title":string,"owner":string,"completed":false}],"executionPlan":[{"phase":string,"timing":string,"action":string}]}.`
    )

    let advocate
    let iterations = 0
    let plan = {
      eventSummary: mastermind.eventSummary,
      tasks: mastermind.tasks,
      schedule: mastermind.schedule,
      budget: normalizeBudget(workhorse.budget, Number(details.budget)),
      checklist: workhorse.checklist,
      executionPlan: workhorse.executionPlan,
    }

    while (iterations < 2) {
      advocate = await callGemini(
        `You are Devil's Advocate, a strict event-plan reviewer. Event input: ${context}. ` +
        `Review this plan: ${JSON.stringify(plan)}. Detect budget overruns, missing contingency, scheduling conflicts, unrealistic timing, and missing tasks. ` +
        `Return ONLY valid JSON with this shape: {"approved":boolean,"summary":string,"issues":[{"severity":"blocker|warning|suggestion","category":string,"message":string}]}. ` +
        `Set approved false if a blocker exists.`
      )
      const blockers = (advocate.issues || []).filter((issue) => issue.severity === 'blocker')
      if (advocate.approved && blockers.length === 0) break

      iterations += 1
      if (iterations >= 2) break

      workhorse = await callGemini(
        `You are Workhorse correcting a generated plan. Event input: ${context}. Previous plan: ${JSON.stringify(plan)}. ` +
        `The Devil's Advocate found these corrections: ${JSON.stringify(advocate.issues)}. ` +
        `Correct the budget, checklist, and execution plan. The corrected budget breakdown must sum exactly to ${Number(details.budget)} INR. ` +
        `Return ONLY valid JSON with the same Workhorse shape: {"budget":{"total":number,"remaining":number,"currency":"INR","breakdown":[{"category":string,"percentage":number,"amount":number,"color":string}]},"checklist":[{"id":string,"title":string,"owner":string,"completed":false}],"executionPlan":[{"phase":string,"timing":string,"action":string}]}.`
      )
      plan = {
        ...plan,
        budget: normalizeBudget(workhorse.budget, Number(details.budget)),
        checklist: workhorse.checklist,
        executionPlan: workhorse.executionPlan,
      }
    }

    plan.budget = normalizeBudget(plan.budget, Number(details.budget))
    plan.review = advocate
    plan.review.iterations = iterations

    return {
      mode: 'gemini',
      plan,
      agents: [
        { name: 'Mastermind', role: 'Planning & Schedule', status: 'complete', result: `${mastermind.tasks?.length || 0} priority tasks and ${mastermind.schedule?.length || 0} schedule slots created.` },
        { name: 'Workhorse', role: 'Budget & Execution', status: 'complete', result: `${workhorse.checklist?.length || 0} checklist items and a complete budget split generated.` },
        { name: 'Devil\'s Advocate', role: 'Risk Review', status: 'complete', result: advocate.approved ? 'No blocking issues found.' : `${advocate.issues?.filter((issue) => issue.severity === 'blocker').length || 0} blockers flagged for correction.` },
      ],
      notice: null,
    }
  } catch (error) {
    const plan = demoPlan(details)
    return {
      mode: 'demo',
      plan,
      agents: [
        { name: 'Mastermind', role: 'Planning & Schedule', status: 'complete', result: 'Fallback task list and schedule generated.' },
        { name: 'Workhorse', role: 'Budget & Execution', status: 'complete', result: 'Fallback budget and checklist generated.' },
        { name: 'Devil\'s Advocate', role: 'Risk Review', status: 'complete', result: 'Fallback plan reviewed.' },
      ],
      notice: `Gemini could not complete the request. Demo plan shown instead. ${error.message}`,
    }
  }
}

app.get('/api/health', (_request, response) => {
  response.json({
    status: 'ok',
    aiMode: hasGeminiKey ? 'gemini' : 'demo',
  })
})

app.post('/api/plans', async (request, response) => {
  const validationError = validateEvent(request.body)
  if (validationError) {
    return response.status(400).json({ error: validationError })
  }

  const details = {
    eventType: String(request.body.eventType).trim(),
    eventDate: String(request.body.eventDate).trim(),
    budget: Number(request.body.budget),
    guestCount: Number(request.body.guestCount),
  }

  try {
    const result = await runOrchestration(details)
    return response.json({
      id: `plan-${Date.now()}`,
      createdAt: new Date().toISOString(),
      details,
      ...result,
    })
  } catch (error) {
    return response.status(500).json({
      error: 'The event planning service encountered an unexpected error.',
      message: error.message,
    })
  }
})

app.listen(port, () => {
  console.log(`Agent Trio backend running at http://localhost:${port}`)
  console.log(hasGeminiKey ? 'AI mode: Gemini' : 'AI mode: Demo fallback')
})
