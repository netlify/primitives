import { expect, test } from 'vitest'

import { idFromName } from './id.js'

// These IDs come from IDFromName in Play's shared/sandbox package.
test.each([
  ['build', '8hbnsxdjgm'],
  ['my-agent', '2y491h72v9'],
  ['café ☕', 'mzj6tn18k0'],
  ['0123456789', 'gkc9gxzgtg'],
])('the ID of %j is the one the API gives it', (name, id) => {
  expect(idFromName(name)).toBe(id)
})
