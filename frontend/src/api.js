const apiBaseUrl = import.meta.env.PROD || import.meta.env.MODE === 'netlify'
  ? '/.netlify/functions'
  : '/api'

export async function createEventPlan(eventDetails) {
  const response = await fetch(`${apiBaseUrl}/plans`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(eventDetails),
  })

  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.error || data.message || 'Unable to create the event plan.')
  }
  return data
}
