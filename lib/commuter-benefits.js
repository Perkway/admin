export const commuterBenefits = [
  { id: 'transit', name: 'Transit' },
  { id: 'parking', name: 'Parking' },
]

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function formatCents(cents) {
  return usd.format(cents / 100)
}

export function parseCents(input) {
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(String(input ?? '').trim())
  if (!match) return null
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return cents <= 2147483647 ? cents : null
}
