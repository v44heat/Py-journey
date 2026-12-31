import { expect, test } from 'vitest'
import { toCsv } from '../src/utils/csv'

test('quotes values and neutralises formulas', () => {
  expect(toCsv([{ a: '=1+1', b: 'say "hi"' }])).toBe(
    '"a","b"\r\n"\'=1+1","say ""hi"""',
  )
})
