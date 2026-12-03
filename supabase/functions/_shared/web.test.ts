import { assertEquals } from 'jsr:@std/assert@1.0.13'
import { corsHeaders, dailyLimit, text } from './web.ts'

Deno.test('daily limit defaults to 20 and ignores nonsense', () => {
  assertEquals(dailyLimit(undefined), 20)
  assertEquals(dailyLimit('5'), 5)
  assertEquals(dailyLimit('-1'), 20)
  assertEquals(dailyLimit('lots'), 20)
  assertEquals(dailyLimit('100000'), 20)
})

Deno.test('only answers browsers on the app’s own addresses', () => {
  assertEquals(corsHeaders('http://localhost:5173')['Access-Control-Allow-Origin'], 'http://localhost:5173')
  assertEquals(corsHeaders('https://evil.example')['Access-Control-Allow-Origin'], 'https://ayushagrawal240691.github.io')
})

Deno.test('text trims and cuts', () => {
  assertEquals(text('  dal  ', 10), 'dal')
  assertEquals(text('abcdef', 3), 'abc')
  assertEquals(text(5, 3), '')
})
