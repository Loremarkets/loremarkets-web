const XANO_BASE = process.env.NEXT_PUBLIC_XANO_API_URL!

export async function xanoPost(endpoint: string, body: object, jwt?: string) {
  const res = await fetch(`${XANO_BASE}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Xano error: ${res.status}`)
  return res.json()
}

export async function xanoGet(endpoint: string, jwt?: string) {
  const res = await fetch(`${XANO_BASE}${endpoint}`, {
    headers: {
      ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
    },
  })
  if (!res.ok) throw new Error(`Xano error: ${res.status}`)
  return res.json()
}
