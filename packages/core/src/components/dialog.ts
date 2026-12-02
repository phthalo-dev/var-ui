import { atProperty, variant, type RecipeVariants } from 'typestyles';
import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';
import { border } from '../internal/border';
import { focusRing } from '../internal/focusRing';
import { nativeBackdrop, nativeDialogReset, nativeEnterExit } from '../shared/overlayMotion';

export const dialog = typestyles.recipe({
  name: 'dialog',
  layer: 'components',
  slots: ['popup', 'content', 'header', 'heading', 'description', 'closeButton', 'actions'],
  variants: {
    role: variant.enum(['dialog', 'alertdialog'], { default: 'dialog' }),
    size: variant.enum(['sm', 'md', 'lg', 'xl'], { default: 'xl' }),
  },
  vars: {
    overlayBackground: {
      ...atProperty.color,
      value: t.color.overlay.default.var,
    },
    modalBackground: {
      ...atProperty.color,
      value: t.color.background.surface.var,
    },
    modalBorder: {
      ...atProperty.color,
      value: t.color.border.default.var,
    },
    descriptionColor: {
      ...atProperty.color,
      value: t.color.text.secondary.var,
    },
  },
  styles: ({ vars }) => {
    return {
      base: {
        // The native `<dialog>` itself. No padding: the whole box is content so a click whose
        // target is the dialog is always a backdrop click. `margin: auto` centers a modal dialog.
        popup: {
          ...nativeDialogReset,
          ...nativeEnterExit({ scale: true, backdrop: true }),
          ...nativeBackdrop(vars.overlayBackground.var),
          width: `min(${t.size.panel.xl.var}, calc(100% - 2 * ${t.space.md.var}))`,
          maxWidth: 'none',
          margin: 'auto',
          backgroundColor: vars.modalBackground.var,
          borderRadius: t.radius.lg.var,
          ...border(vars.modalBorder.var),
          boxShadow: t.shadow.md.var,
        },
        content: {
          padding: t.space.md.var,
          display: 'grid',
          // One column as wide as the popup: an implicit `auto` column sizes to the widest child
          // and pushes the header and actions past the popup edge (#321).
          gridTemplateColumns: 'minmax(0, 1fr)',
          gap: t.space.sm.var,
        },
        header: {
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: t.space.sm.var,
        },
        heading: {
          fontSize: t.fontSize.lg.var,
          fontWeight: t.fontWeight.semibold.var,
          margin: 0,
        },
        closeButton: {
          appearance: 'none',
          border: 'none',
          background: 'transparent',
          color: t.color.text.secondary.var,
          cursor: 'pointer',
          display: 'inline-flex',
          padding: t.space.xxs.var,
          marginInlineEnd: `calc(${t.space.xxs.var} * -1)`,
          borderRadius: t.radius.sm.var,
          '&:hover': {
            backgroundColor: t.color.background.subtle.var,
            color: t.color.text.primary.var,
          },
          '&:focus-visible': {
            ...focusRing,
          },
        },
        description: {
          margin: 0,
          fontSize: t.fontSize.sm.var,
          color: vars.descriptionColor.var,
        },
        actions: {
          display: 'flex',
          justifyContent: 'flex-end',
          gap: t.space.xs.var,
          marginTop: t.space.xs.var,
        },
      },
      variants: {
        role: {
          dialog: {},
          alertdialog: {
            popup: {
              borderColor: t.color.border.strong.var,
            },
          },
        },
        size: {
          sm: {
            popup: { width: `min(${t.size.panel.sm.var}, calc(100% - 2 * ${t.space.md.var}))` },
          },
          md: {
            popup: { width: `min(${t.size.panel.md.var}, calc(100% - 2 * ${t.space.md.var}))` },
          },
          lg: {
            popup: { width: `min(${t.size.panel.lg.var}, calc(100% - 2 * ${t.space.md.var}))` },
          },
          xl: {},
        },
      },
    };
  },
});

/** Visual props derived from the schema. */
export type DialogVariantProps = RecipeVariants<typeof dialog>;
