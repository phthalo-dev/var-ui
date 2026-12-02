import { designTokens as t, typestyles } from '@var-ui/core';

const c = t.color.code;

/**
 * `& .a, & .b` for a comma-separated list of highlight.js token classes. TypeStyles needs `&` on
 * every item of a nested list (`'& .a, .b'` would leave `.b` global); drop this once nested lists
 * are relative selectors (phthalo-dev/typestyles#392).
 */
const descendants = (list: string) =>
  list
    .split(',')
    .map((selector) => `& ${selector.trim()}`)
    .join(', ');

/**
 * Colours highlight.js output with the theme's `color.code.*` tokens: the same palette as the
 * design-token Shiki theme used for MDX fences, in both colour modes. `highlightCodeClassName()`
 * puts this class on the highlighted `<code>` element, next to `hljs language-*`.
 */
export const codeHighlight = typestyles.recipe({
  name: 'docs-code-highlight',
  layer: 'components',
  styles: () => ({
    base: {
      color: c.base.var,
      background: 'transparent',
      [descendants(
        '.hljs-keyword, .hljs-meta .hljs-keyword, .hljs-template-tag, .hljs-template-variable, .hljs-type, .hljs-variable.language_',
      )]: { color: c.keyword.var },
      [descendants(
        '.hljs-title, .hljs-title.class_, .hljs-title.class_.inherited__, .hljs-title.function_',
      )]: { color: c.title.var },
      [descendants(
        '.hljs-attr, .hljs-attribute, .hljs-literal, .hljs-meta, .hljs-number, .hljs-operator, .hljs-variable, .hljs-selector-attr, .hljs-selector-class, .hljs-selector-id',
      )]: { color: c.attr.var },
      [descendants('.hljs-regexp, .hljs-string, .hljs-meta .hljs-string')]: { color: c.string.var },
      [descendants('.hljs-built_in, .hljs-symbol')]: { color: c.builtIn.var },
      [descendants('.hljs-comment, .hljs-code, .hljs-formula')]: { color: c.comment.var },
      [descendants('.hljs-name, .hljs-quote, .hljs-selector-tag, .hljs-selector-pseudo')]: {
        color: c.name.var,
      },
      [descendants('.hljs-subst')]: { color: c.base.var },
      [descendants('.hljs-section')]: { color: c.section.var, fontWeight: 'bold' },
      [descendants('.hljs-bullet')]: { color: c.bullet.var },
      [descendants('.hljs-emphasis')]: { color: c.base.var, fontStyle: 'italic' },
      [descendants('.hljs-strong')]: { color: c.base.var, fontWeight: 'bold' },
      [descendants('.hljs-addition')]: {
        color: c.addition.var,
        backgroundColor: c.additionBackground.var,
      },
      [descendants('.hljs-deletion')]: {
        color: c.deletion.var,
        backgroundColor: c.deletionBackground.var,
      },
    },
  }),
});
