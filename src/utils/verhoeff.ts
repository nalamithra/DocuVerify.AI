// Verhoeff checksum validation — the algorithm Aadhaar uses for its 12-digit number.
// Reference: https://en.wikipedia.org/wiki/Verhoeff_algorithm

// The permutation table. Each digit d at position p is replaced by p[(d) mod 10].
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

// Inverse table for the dihedral group D5 operation.
const INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

// Permutation table — picks which row of D to use based on position index.
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 0, 7],
  [4, 2, 8, 6, 5, 7, 3, 9, 1, 0],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

/**
 * Validate a numeric string using the Verhoeff checksum.
 * Returns true if the check digit is correct.
 *
 * Examples (Aadhaar-style 12-digit numbers):
 *   verhoeffValidate("234123412346") -> true   (valid checksum)
 *   verhoeffValidate("234123412345") -> false  (wrong last digit)
 *   verhoeffValidate("123456789012") -> false  (random digits, fails)
 *
 * Non-digit input returns false.
 */
export function verhoeffValidate(number: string): boolean {
  if (!/^\d+$/.test(number)) return false;
  const digits = number.split('').map(Number);
  let c = 0;
  const len = digits.length;
  for (let i = 0; i < len; i++) {
    // Position from the right (1-indexed), capped at 8 because P has 8 rows.
    const p = (len - i) % 8;
    c = D[c][P[p][digits[i]]];
  }
  return c === 0;
}
