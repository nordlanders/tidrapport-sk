import { describe, expect, it } from 'vitest';
import { parseHelpMarkup } from './help-markup';

describe('parseHelpMarkup', () => {
  it('splits bold and emphasised parts from plain text', () => {
    expect(parseHelpMarkup('Gå till <b>Tidregistrering</b> under <i>Chef</i>.')).toEqual([
      { text: 'Gå till ', style: 'plain' },
      { text: 'Tidregistrering', style: 'bold' },
      { text: ' under ', style: 'plain' },
      { text: 'Chef', style: 'emphasis' },
      { text: '.', style: 'plain' },
    ]);
  });

  it('keeps any other markup as plain text', () => {
    expect(parseHelpMarkup('<script>x</script> och <b>öppen')).toEqual([
      { text: '<script>x</script> och <b>öppen', style: 'plain' },
    ]);
  });
});
