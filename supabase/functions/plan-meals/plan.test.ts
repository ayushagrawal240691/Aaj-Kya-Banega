import { assertEquals, assertStringIncludes } from 'jsr:@std/assert@1.0.13'
import { cleanPlan, planPrompt, readPlanRequest, SYSTEM_PROMPT, usedLeftovers } from './plan.ts'
import type { PlanRequest } from './plan.ts'

const request: PlanRequest = {
  leftovers: [
    { item: 'rice', quantity: '1 bowl' },
    { item: 'aloo gobi', quantity: '' },
  ],
  people: ['adult, veg, never: onion', 'toddler, soft food only'],
  everyone: 'nothing spicy',
  meals: ['breakfast', 'lunch', 'dinner'],
  planned: [],
  avoid: [],
}

Deno.test('reads a good request and drops junk', () => {
  const r = readPlanRequest({
    leftovers: [{ item: ' Rice ', quantity: '1 bowl' }, { item: '' }, 'junk'],
    people: ['adult, veg', 42],
    everyone: 'mild',
    meals: ['lunch', 'lunch', 'snack'],
    planned: [{ meal: 'dinner', name: 'Khichdi', uses: ['rice'] }, { meal: 'brunch', name: 'x', uses: [] }],
    avoid: ['Poha'],
  })
  assertEquals(r, {
    leftovers: [{ item: 'rice', quantity: '1 bowl' }],
    people: ['adult, veg'],
    everyone: 'mild',
    meals: ['lunch'],
    planned: [{ meal: 'dinner', name: 'Khichdi', uses: ['rice'] }],
    avoid: ['Poha'],
  })
})

Deno.test('rejects a request with no family or no meals', () => {
  assertEquals(readPlanRequest(null), 'Expected a JSON body')
  assertEquals(readPlanRequest({ people: [], meals: ['lunch'] }), 'No family members were sent')
  assertEquals(readPlanRequest({ people: ['adult'], meals: [] }), 'No meals to plan')
})

Deno.test('tells the AI the family, the leftovers and what to plan', () => {
  const prompt = planPrompt(request)
  assertStringIncludes(prompt, '- Person 2: toddler, soft food only')
  assertStringIncludes(prompt, 'Leftovers to use up today: rice (1 bowl), aloo gobi')
  assertStringIncludes(prompt, 'Plan exactly: 2 breakfast options, 1 lunch dish, 1 dinner dish.')
})

Deno.test('for More options, says which leftovers this one meal must use', () => {
  const prompt = planPrompt({
    ...request,
    meals: ['lunch'],
    planned: [{ meal: 'dinner', name: 'Khichdi', uses: ['rice'] }],
    avoid: ['Lemon Rice'],
  })
  assertStringIncludes(prompt, "this plan must: aloo gobi")
  assertStringIncludes(prompt, "Don't suggest these again: Lemon Rice")
  assertStringIncludes(prompt, 'Plan exactly: 1 lunch dish.')
})

Deno.test('a leftover counts at breakfast only if every breakfast option uses it', () => {
  const used = usedLeftovers([
    { meal: 'breakfast', uses: ['upma', 'batter'] },
    { meal: 'breakfast', uses: ['batter'] },
    { meal: 'lunch', uses: ['dal'] },
  ])
  assertEquals([...used].sort(), ['batter', 'dal'])
})

Deno.test('tells the AI not to make meals only of leftovers', () => {
  assertStringIncludes(SYSTEM_PROMPT, 'Never suggest a meal made only of leftovers')
  assertStringIncludes(SYSTEM_PROMPT, 'A meal may use one leftover, a few, or none.')
})

Deno.test('keeps two breakfast options, different from each other', () => {
  const dish = (name: string) => ({ meal: 'breakfast', name, minutes: 20, serves: 4, uses_leftovers: [], leftover_use: '', why: '', family_tip: '', ingredients: [], steps: [] })
  const answer = JSON.stringify({ dishes: [dish('Poha'), dish('Poha'), dish('Dosa'), dish('Idli')] })
  assertEquals(cleanPlan(answer, request).map((d) => d.name), ['Poha', 'Dosa'])
})

Deno.test('tidies the plan: asked-for meals only, one each, real leftover names', () => {
  const answer = JSON.stringify({
    dishes: [
      { meal: 'lunch', name: 'Aloo Gobi Paratha', minutes: 30, serves: 2, uses_leftovers: ['Aloo Gobi', 'paneer'], leftover_use: 'Stuffed with the leftover aloo gobi', why: 'Uses the sabzi', family_tip: '', ingredients: ['atta'], steps: ['Knead'] },
      { meal: 'lunch', name: 'Second lunch', minutes: 10, serves: 2, uses_leftovers: [], leftover_use: '', why: '', family_tip: '', ingredients: [], steps: [] },
      { meal: 'breakfast', name: 'Lemon Rice', minutes: -5, serves: 0, uses_leftovers: ['rice'], leftover_use: '', why: '', family_tip: 'Less oil for one', ingredients: [], steps: [] },
    ],
  })
  const dishes = cleanPlan(answer, request)
  assertEquals(dishes.map((d) => [d.meal, d.name]), [['breakfast', 'Lemon Rice'], ['lunch', 'Aloo Gobi Paratha']])
  assertEquals(dishes[1].usesLeftovers, ['aloo gobi'])
  assertEquals(dishes[1].leftoverUse, 'Stuffed with the leftover aloo gobi')
  assertEquals([dishes[0].minutes, dishes[0].serves], [30, 2])
})
