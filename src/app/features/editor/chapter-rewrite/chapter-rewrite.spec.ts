import { draftDocument, hasRichContent } from './chapter-rewrite';

describe('chapter rewrite helpers', () => {
  it('builds one paragraph per item', () => {
    expect(draftDocument(['Um.', 'Dois.'])).toEqual({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Um.' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Dois.' }] },
      ],
    });
  });

  it('warns when the chapter has images, mentions or footnotes', () => {
    expect(hasRichContent(draftDocument(['Só texto.']))).toBe(false);
    expect(hasRichContent({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'mention', attrs: { id: 'x' } }] }] }))
      .toBe(true);
  });
});
