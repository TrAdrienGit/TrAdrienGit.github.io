import { expect, test } from 'vitest';
import { keepSpaces } from '@/bll/typography';

test('keeps French punctuation with its word', () => {
  expect(keepSpaces('Il faut « ceci » : oui !')).toBe('Il faut «\u00a0ceci\u00a0»\u00a0: oui\u00a0!');
  expect(keepSpaces('Two words: yes!')).toBe('Two words: yes!');
});
