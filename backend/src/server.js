import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { getHealthStatus, runOrchestration, validateEvent } from './planner.js'

const app = express()
const port = Number(process.env.PORT || 3001)

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }))
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_request, response) => {
  response.json(getHealthStatus())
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
  console.log(getHealthStatus().aiMode === 'gemini' ? 'AI mode: Gemini' : 'AI mode: Demo fallback')
})
