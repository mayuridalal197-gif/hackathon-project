import { runOrchestration, validateEvent } from '../../backend/src/planner.js'

function jsonResponse(statusCode, body, headers = {}) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
    body: JSON.stringify(body),
  }
}

export async function handler(event) {
  const method = event.httpMethod || event.requestContext?.http?.method
  if (method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'POST' })
  }

  let requestBody
  try {
    const body = event.isBase64Encoded
      ? Buffer.from(event.body || '', 'base64').toString('utf8')
      : event.body
    requestBody = typeof body === 'string' ? JSON.parse(body || '{}') : body || {}
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.' })
  }

  const validationError = validateEvent(requestBody)
  if (validationError) {
    return jsonResponse(400, { error: validationError })
  }

  const details = {
    eventType: String(requestBody.eventType).trim(),
    eventDate: String(requestBody.eventDate).trim(),
    budget: Number(requestBody.budget),
    guestCount: Number(requestBody.guestCount),
  }

  try {
    const result = await runOrchestration(details)
    return jsonResponse(200, {
      id: `plan-${Date.now()}`,
      createdAt: new Date().toISOString(),
      details,
      ...result,
    })
  } catch (error) {
    return jsonResponse(500, {
      error: 'The event planning service encountered an unexpected error.',
      message: error.message,
    })
  }
}
