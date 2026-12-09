import { getHealthStatus } from '../../backend/src/planner.js'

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
  if (method === 'HEAD') {
    return { ...jsonResponse(200, getHealthStatus()), body: '' }
  }
  if (method !== 'GET') {
    return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'GET, HEAD' })
  }

  return jsonResponse(200, getHealthStatus())
}
