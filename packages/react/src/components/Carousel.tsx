import type { ComponentPropsWithRef, JSX, ReactNode } from 'react';
import { Children, useRef, useState } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { carousel } from '@var-ui/core/components/carousel';
import { useDirection } from '../DirectionProvider';
import { Icon } from '../icons';
import { VisuallyHidden } from './VisuallyHidden';
import { mergeProps } from 'typestyles';

export type CarouselProps = Omit<ComponentPropsWithRef<'section'>, 'children'> & {
  /** Slides to render inside the scroll viewport. */
  children?: ReactNode;
  /** Accessible name for the carousel region. */
  label: string;
  /** Accessible name for the scrollable viewport. @default `label` */
  viewportLabel?: string;
  /**
   * Accessible name for each slide group, also announced when Next or Previous brings the slide
   * into view. @default (index, count) => `${index} of ${count}`
   */
  getSlideLabel?: (index: number, count: number) => string;
  /** CSS length for each snap item. @default 280px */
  itemWidth?: string;
  /** Accessible label for the previous button. @default Previous */
  previousLabel?: string;
  /** Accessible label for the next button. @default Next */
  nextLabel?: string;
};

function defaultSlideLabel(index: number, count: number): string {
  return `${index} of ${count}`;
}

/**
 * How far `slide`'s inline-start edge is past `viewport`'s, in px. It is positive further along
 * the reading direction: rightward in LTR, leftward in RTL.
 */
function inlineStartOffset(viewport: HTMLElement, slide: Element, rtl: boolean): number {
  const v = viewport.getBoundingClientRect();
  const r = slide.getBoundingClientRect();
  return rtl ? v.right - r.right : r.left - v.left;
}

/**
 * Scroll-snap carousel with prev/next nudge buttons. CSS-first: no index
 * state, no autoplay — the viewport is natively scrollable and focusable.
 *
 * ```tsx
 * <Carousel label="Featured">{cards}</Carousel>
 * ```
 */
export function Carousel({
  children,
  label,
  viewportLabel,
  getSlideLabel = defaultSlideLabel,
  itemWidth,
  previousLabel = 'Previous',
  nextLabel = 'Next',
  className,
  ref,
  ...rest
}: CarouselProps): JSX.Element {
  const s = carousel();
  const viewportRef = useRef<HTMLDivElement>(null);

  const slides = Children.toArray(children);
  const slideCount = slides.length;

  const { isRtl } = useDirection();
  // Scrolling changes no content, so a live region around the slides would stay silent. The
  // buttons say which slide they brought into view instead.
  const [announcement, setAnnouncement] = useState('');

  /** Scroll the slide before (-1) or after (1) the current one to the viewport's inline start. */
  const nudge = (step: 1 | -1) => {
    const viewport = viewportRef.current;
    if (!viewport?.children.length) return;
    const rtl = getComputedStyle(viewport).direction === 'rtl';
    const offsets = Array.from(viewport.children, (slide) =>
      inlineStartOffset(viewport, slide, rtl),
    );
    // The current slide is the one whose start is nearest the viewport's start.
    const current = offsets.reduce(
      (best, offset, index) => (Math.abs(offset) < Math.abs(offsets[best]) ? index : best),
      0,
    );
    const target = Math.min(Math.max(current + step, 0), offsets.length - 1);
    // `scrollBy` is physical: scrolling further along is leftward in RTL.
    const distance = offsets[target];
    viewport.scrollBy({ left: rtl ? -distance : distance, behavior: 'smooth' });
    setAnnouncement(getSlideLabel(target + 1, slideCount));
  };

  return (
    <section
      {...rest}
      {...mergeProps(s.root, className)}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      ref={ref}
    >
      <div
        ref={viewportRef}
        {...mergeProps(s.viewport)}
        data-var-ui-carousel-viewport
        tabIndex={0}
        role="group"
        aria-label={viewportLabel ?? label}
        style={itemWidth ? { gridAutoColumns: itemWidth } : undefined}
      >
        {slides.map((child, index) => (
          <div
            key={index}
            {...mergeProps(s.item)}
            data-var-ui-carousel-item
            role="group"
            aria-roledescription="slide"
            aria-label={getSlideLabel(index + 1, slideCount)}
          >
            {child}
          </div>
        ))}
      </div>
      <div {...mergeProps(s.controls)}>
        <AriaButton {...mergeProps(s.control)} aria-label={previousLabel} onPress={() => nudge(-1)}>
          <Icon name="chevronLeft" size="sm" data-mirror={isRtl || undefined} />
        </AriaButton>
        <AriaButton {...mergeProps(s.control)} aria-label={nextLabel} onPress={() => nudge(1)}>
          <Icon name="chevronRight" size="sm" data-mirror={isRtl || undefined} />
        </AriaButton>
      </div>
      <VisuallyHidden role="status">{announcement}</VisuallyHidden>
    </section>
  );
}
