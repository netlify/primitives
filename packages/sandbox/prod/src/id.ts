import { createHash } from 'node:crypto'

const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz'
const ID_LENGTH = 10

/**
 * Returns the ID of the sandbox with this name. Like the API, we take the first
 * 50 bits of the name's SHA-256 hash and write them as 10 characters of ALPHABET.
 */
export const idFromName = (name: string): string => {
  const hash = createHash('sha256').update(name).digest()
  let id = ''

  for (let char = 0; char < ID_LENGTH; char++) {
    let value = 0

    for (let bit = char * 5; bit < char * 5 + 5; bit++) {
      value = (value << 1) | ((hash[bit >> 3] >> (7 - (bit & 7))) & 1)
    }

    id += ALPHABET[value]
  }

  return id
}
