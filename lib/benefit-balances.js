import { commuterBenefits } from './commuter-benefits'

export async function loadBenefitBalances(supabase, userId, employerId) {
  const query = supabase.from('employee_benefit_balances')
    .select('benefit_type, benefit_name, employer_id, employer_name, available_cents, held_cents')
    .eq('user_id', userId).order('sort_order').order('benefit_name').order('employer_name').order('employer_id')
  if (employerId) query.eq('employer_id', employerId)
  const { data, error } = await query
  if (error) return { error, benefits: [] }

  const benefits = new Map()
  for (const row of data) {
    const { benefit_type: id, benefit_name: name } = row
    if (!benefits.has(id)) benefits.set(id, { id, name, accounts: [] })
    benefits.get(id).accounts.push(row)
  }

  // Keep the existing links to older commuter history and contribution settings.
  for (const benefit of commuterBenefits) {
    if (!benefits.has(benefit.id)) benefits.set(benefit.id, { ...benefit, accounts: [] })
  }
  return { benefits: [...benefits.values()] }
}
