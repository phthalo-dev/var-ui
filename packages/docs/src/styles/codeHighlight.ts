import { designTokens as t, typestyles } from '@var-ui/core';

const c = t.color.code;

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
      '.hljs-keyword, .hljs-meta .hljs-keyword, .hljs-template-tag, .hljs-template-variable, .hljs-type, .hljs-variable.language_':
        { color: c.keyword.var },
      '.hljs-title, .hljs-title.class_, .hljs-title.class_.inherited__, .hljs-title.function_': {
        color: c.title.var,
      },
      '.hljs-attr, .hljs-attribute, .hljs-literal, .hljs-meta, .hljs-number, .hljs-operator, .hljs-variable, .hljs-selector-attr, .hljs-selector-class, .hljs-selector-id':
        { color: c.attr.var },
      '.hljs-regexp, .hljs-string, .hljs-meta .hljs-string': { color: c.string.var },
      '.hljs-built_in, .hljs-symbol': { color: c.builtIn.var },
      '.hljs-comment, .hljs-code, .hljs-formula': { color: c.comment.var },
      '.hljs-name, .hljs-quote, .hljs-selector-tag, .hljs-selector-pseudo': {
        color: c.name.var,
      },
      '.hljs-subst': { color: c.base.var },
      '.hljs-section': { color: c.section.var, fontWeight: 'bold' },
      '.hljs-bullet': { color: c.bullet.var },
      '.hljs-emphasis': { color: c.base.var, fontStyle: 'italic' },
      '.hljs-strong': { color: c.base.var, fontWeight: 'bold' },
      '.hljs-addition': {
        color: c.addition.var,
        backgroundColor: c.additionBackground.var,
      },
      '.hljs-deletion': {
        color: c.deletion.var,
        backgroundColor: c.deletionBackground.var,
      },
    },
  }),
});
