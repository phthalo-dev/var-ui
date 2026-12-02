import { designTokens as t, typestyles } from '@var-ui/core';

const c = t.color.code;

/** `& .a, & .b` for a comma-separated list of highlight.js token classes. */
const tokens = (list: string) =>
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
      [tokens(
        '.hljs-keyword, .hljs-meta .hljs-keyword, .hljs-template-tag, .hljs-template-variable, .hljs-type, .hljs-variable.language_',
      )]: { color: c.keyword.var },
      [tokens(
        '.hljs-title, .hljs-title.class_, .hljs-title.class_.inherited__, .hljs-title.function_',
      )]: { color: c.title.var },
      [tokens(
        '.hljs-attr, .hljs-attribute, .hljs-literal, .hljs-meta, .hljs-number, .hljs-operator, .hljs-variable, .hljs-selector-attr, .hljs-selector-class, .hljs-selector-id',
      )]: { color: c.attr.var },
      [tokens('.hljs-regexp, .hljs-string, .hljs-meta .hljs-string')]: { color: c.string.var },
      [tokens('.hljs-built_in, .hljs-symbol')]: { color: c.builtIn.var },
      [tokens('.hljs-comment, .hljs-code, .hljs-formula')]: { color: c.comment.var },
      [tokens('.hljs-name, .hljs-quote, .hljs-selector-tag, .hljs-selector-pseudo')]: {
        color: c.name.var,
      },
      [tokens('.hljs-subst')]: { color: c.base.var },
      [tokens('.hljs-section')]: { color: c.section.var, fontWeight: 'bold' },
      [tokens('.hljs-bullet')]: { color: c.bullet.var },
      [tokens('.hljs-emphasis')]: { color: c.base.var, fontStyle: 'italic' },
      [tokens('.hljs-strong')]: { color: c.base.var, fontWeight: 'bold' },
      [tokens('.hljs-addition')]: {
        color: c.addition.var,
        backgroundColor: c.additionBackground.var,
      },
      [tokens('.hljs-deletion')]: {
        color: c.deletion.var,
        backgroundColor: c.deletionBackground.var,
      },
    },
  }),
});
