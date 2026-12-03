// Oxlint JS plugin for `*.browser.test.tsx`: flag `data-testid` so new tests query by role, label
// or text (AGENTS.md, "Writing a browser test"). Oxlint has no `no-restricted-syntax`.
const message =
  'Query by role, label or text (page.getByRole, getByLabelText). Use data-testid only for an element with no accessible identity.';

export default {
  meta: { name: 'browser-tests' },
  rules: {
    'no-test-id': {
      meta: { type: 'suggestion', messages: { testId: message } },
      create(context) {
        const check = (node, text) => {
          if (typeof text === 'string' && text.includes('data-testid'))
            context.report({ node, messageId: 'testId' });
        };
        return {
          JSXAttribute: (node) => check(node, node.name.name),
          Literal: (node) => check(node, node.value),
          TemplateElement: (node) => check(node, node.value.raw),
        };
      },
    },
  },
};
