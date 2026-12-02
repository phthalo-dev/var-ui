import { atProperty, variant, type RecipeVariants } from 'typestyles';
import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';
import { focusRing } from '../internal/focusRing';
import { border } from '../internal/border';
import { forced } from '../internal/forcedColors';
import { atForcedColors } from '../theme/conditions';
import { controlSize, type ControlSize } from '../shared/variantAxes';
import { controlSizeVariants } from '../internal/controlSize';
import { fieldMinWidth } from '../internal/fieldChrome';

/** Picker geometry per control size: saturation panel, hue/alpha rail, thumbs, preset swatches. */
const colorPickerSize: Record<
  ControlSize,
  { panel: string; rail: string; thumb: string; swatch: string; gap: string }
> = {
  sm: {
    panel: `calc(8 * ${t.space.md.var})`,
    rail: t.space.xs.var,
    thumb: t.space.sm.var,
    swatch: t.size.icon.md.var,
    gap: t.space.xs.var,
  },
  md: {
    panel: `calc(10 * ${t.space.md.var})`,
    rail: t.space.sm.var,
    thumb: t.size.icon.sm.var,
    swatch: t.size.icon.lg.var,
    gap: t.space.sm.var,
  },
  lg: {
    panel: `calc(12 * ${t.space.md.var})`,
    rail: t.space.md.var,
    thumb: t.size.icon.lg.var,
    swatch: t.space.lg.var,
    gap: t.space.md.var,
  },
};

/**
 * HSV color picker panel: saturation/value area, hue slider, optional alpha
 * slider, and preset swatches. Pair with `ColorPicker` in React.
 */
export const colorPicker = typestyles.recipe({
  name: 'color-picker',
  layer: 'components',
  slots: [
    'root',
    'saturation',
    'saturationThumb',
    'hue',
    'hueThumb',
    'alpha',
    'alphaThumb',
    'alphaGradient',
    'swatches',
    'swatch',
  ],
  variants: {
    size: controlSize,
    swatchColumns: variant.enum(['seven', 'ten'], { default: 'seven' }),
  },
  vars: {
    panelHeight: { ...atProperty.length, value: colorPickerSize.md.panel },
    sliderHeight: { ...atProperty.length, value: colorPickerSize.md.rail },
    thumbSize: { ...atProperty.length, value: colorPickerSize.md.thumb },
    border: { ...atProperty.color, value: t.color.border.default.var },
    thumbBorder: { ...atProperty.color, value: t.color.background.surface.var },
    thumbShadow: { value: t.shadow.sm.var, syntax: '*', initial: 'none' },
    swatchSize: { ...atProperty.length, value: colorPickerSize.md.swatch },
    swatchSelectedRing: { ...atProperty.color, value: t.color.border.focus.var },
    checkerLight: { ...atProperty.color, value: t.color.background.subtle.var },
    checkerDark: { ...atProperty.color, value: t.color.border.subtle.var },
    hueColor: { ...atProperty.color, value: '#ff0000' },
    saturationThumbX: { ...atProperty.percentage, value: '0%' },
    saturationThumbY: { ...atProperty.percentage, value: '100%' },
    thumbColor: { ...atProperty.color, value: '#ff0000' },
    hueThumbX: { ...atProperty.percentage, value: '0%' },
    alphaColor: { ...atProperty.color, value: '#ff0000' },
    alphaThumbX: { ...atProperty.percentage, value: '100%' },
    swatchColor: { ...atProperty.color, value: 'transparent' },
  },
  styles: ({ vars }) => {
    return {
      base: {
        root: {
          display: 'grid',
          width: '100%',
          minWidth: fieldMinWidth,
        },
        saturation: {
          position: 'relative',
          width: '100%',
          height: vars.panelHeight.var,
          borderRadius: t.radius.md.var,
          ...border(vars.border.var),
          cursor: 'crosshair',
          touchAction: 'none',
          overflow: 'hidden',
          ...atForcedColors(forced.swatch),
          backgroundColor: vars.hueColor.var,
          backgroundImage:
            'linear-gradient(to right, #fff, transparent), linear-gradient(to top, #000, transparent)',
        },
        saturationThumb: {
          position: 'absolute',
          left: vars.saturationThumbX.var,
          top: vars.saturationThumbY.var,
          backgroundColor: vars.thumbColor.var,
          width: vars.thumbSize.var,
          height: vars.thumbSize.var,
          marginInlineStart: `calc(${vars.thumbSize.var} / -2)`,
          marginTop: `calc(${vars.thumbSize.var} / -2)`,
          borderRadius: t.radius.full.var,
          ...border(vars.thumbBorder.var, t.borderWidth.thick.var),
          boxShadow: vars.thumbShadow.var,
          pointerEvents: 'none',
          boxSizing: 'border-box',
        },
        hue: {
          position: 'relative',
          width: '100%',
          height: vars.sliderHeight.var,
          borderRadius: t.radius.full.var,
          cursor: 'pointer',
          touchAction: 'none',
          ...atForcedColors(forced.swatch),
          backgroundImage:
            'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
        },
        hueThumb: {
          position: 'absolute',
          top: '50%',
          width: vars.thumbSize.var,
          height: vars.thumbSize.var,
          marginInlineStart: `calc(${vars.thumbSize.var} / -2)`,
          marginTop: `calc(${vars.thumbSize.var} / -2)`,
          borderRadius: t.radius.full.var,
          ...border(vars.thumbBorder.var, t.borderWidth.thick.var),
          boxShadow: vars.thumbShadow.var,
          pointerEvents: 'none',
          boxSizing: 'border-box',
          left: vars.hueThumbX.var,
          backgroundColor: t.color.background.surface.var,
        },
        alpha: {
          position: 'relative',
          width: '100%',
          height: vars.sliderHeight.var,
          borderRadius: t.radius.full.var,
          cursor: 'pointer',
          touchAction: 'none',
          backgroundColor: vars.checkerLight.var,
          backgroundImage: `linear-gradient(45deg, ${vars.checkerDark.var} 25%, transparent 25%, transparent 75%, ${vars.checkerDark.var} 75%, ${vars.checkerDark.var}), linear-gradient(45deg, ${vars.checkerDark.var} 25%, transparent 25%, transparent 75%, ${vars.checkerDark.var} 75%, ${vars.checkerDark.var})`,
          backgroundSize: '0.5rem 0.5rem',
          backgroundPosition: '0 0, 0.25rem 0.25rem',
          overflow: 'hidden',
          ...atForcedColors(forced.swatch),
        },
        alphaGradient: {
          position: 'absolute',
          inset: 0,
          borderRadius: 'inherit',
          backgroundImage: `linear-gradient(to right, transparent, ${vars.alphaColor.var})`,
        },
        alphaThumb: {
          position: 'absolute',
          top: '50%',
          width: vars.thumbSize.var,
          height: vars.thumbSize.var,
          marginInlineStart: `calc(${vars.thumbSize.var} / -2)`,
          marginTop: `calc(${vars.thumbSize.var} / -2)`,
          borderRadius: t.radius.full.var,
          ...border(vars.thumbBorder.var, t.borderWidth.thick.var),
          boxShadow: vars.thumbShadow.var,
          pointerEvents: 'none',
          boxSizing: 'border-box',
          left: vars.alphaThumbX.var,
          backgroundColor: t.color.background.surface.var,
        },
        swatches: {
          display: 'grid',
          gap: t.space.xxs.var,
        },
        swatch: {
          width: vars.swatchSize.var,
          height: vars.swatchSize.var,
          borderRadius: t.radius.sm.var,
          ...border(vars.border.var),
          padding: 0,
          cursor: 'pointer',
          boxSizing: 'border-box',
          backgroundColor: vars.swatchColor.var,
          ...atForcedColors(forced.swatch),
          '&[data-selected]': {
            outline: `0.125rem solid ${vars.swatchSelectedRing.var}`,
            outlineOffset: '0.0625rem',
          },
          '&:focus-visible': {
            ...focusRing,
          },
        },
      },
      variants: {
        size: controlSizeVariants((size) => {
          const m = colorPickerSize[size];
          return {
            root: {
              gap: m.gap,
              [vars.panelHeight.name]: m.panel,
              [vars.sliderHeight.name]: m.rail,
              [vars.thumbSize.name]: m.thumb,
              [vars.swatchSize.name]: m.swatch,
            },
          };
        }),
        swatchColumns: {
          seven: { swatches: { gridTemplateColumns: 'repeat(7, 1fr)' } },
          ten: { swatches: { gridTemplateColumns: 'repeat(10, 1fr)' } },
        },
      },
    };
  },
});

/**
 * Standalone color swatch chip — display or selection affordance.
 */
export const colorSwatch = typestyles.recipe({
  name: 'color-swatch',
  layer: 'components',
  slots: ['root'],
  variants: {
    size: controlSize,
  },
  vars: {
    size: { ...atProperty.length, value: '1.5rem' },
    border: { ...atProperty.color, value: t.color.border.default.var },
    selectedRing: { ...atProperty.color, value: t.color.border.focus.var },
    color: { ...atProperty.color, value: 'transparent' },
  },
  styles: ({ vars }) => {
    return {
      base: {
        root: {
          display: 'inline-block',
          width: vars.size.var,
          height: vars.size.var,
          borderRadius: t.radius.sm.var,
          ...border(vars.border.var),
          backgroundColor: vars.color.var,
          boxSizing: 'border-box',
          ...atForcedColors(forced.swatch),
          '&[data-selected]': {
            outline: `0.125rem solid ${vars.selectedRing.var}`,
            outlineOffset: '0.0625rem',
          },
        },
      },
      variants: {
        size: {
          sm: { root: { [vars.size.name]: '1rem' } },
          md: {},
          lg: { root: { [vars.size.name]: '2rem' } },
        },
      },
    };
  },
});

/** Visual props derived from the schema. */
export type ColorPickerVariantProps = RecipeVariants<typeof colorPicker>;

/** Visual props derived from the schema. */
export type ColorSwatchVariantProps = RecipeVariants<typeof colorSwatch>;
