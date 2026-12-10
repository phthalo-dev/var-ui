import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import type { Direction } from '../direction';
import { Carousel } from './Carousel';

const region = () => page.getByRole('region', { name: 'Featured' });
const scroller = () => page.getByRole('group', { name: 'Featured' });
const previous = () => page.getByRole('button', { name: 'Previous' });
const next = () => page.getByRole('button', { name: 'Next' });

/** Slides wholly inside the scroll viewport, by accessible name. */
function slidesInView(): string[] {
  const box = scroller().element().getBoundingClientRect();
  return page
    .getByRole('group', { name: / of 4$/ })
    .elements()
    .filter((slide) => {
      const r = slide.getBoundingClientRect();
      return r.left >= box.left - 1 && r.right <= box.right + 1;
    })
    .map((slide) => slide.getAttribute('aria-label')!);
}

/** One 200px slide fits the 240px strip at a time. */
function Strip({ direction }: { direction?: Direction }) {
  return (
    <div style={{ width: 240 }} dir={direction}>
      <Carousel label="Featured" itemWidth="200px">
        {['Alpha', 'Beta', 'Gamma', 'Delta'].map((name) => (
          <article key={name}>{name}</article>
        ))}
      </Carousel>
    </div>
  );
}

describe('Carousel', () => {
  test('names the carousel, its scroll viewport and each slide', async () => {
    renderUI(<Strip />);
    await expect.element(region()).toHaveAttribute('aria-roledescription', 'carousel');
    await expect.element(scroller()).toBeVisible();
    const slide = page.getByRole('group', { name: '2 of 4' });
    await expect.element(slide).toHaveAttribute('aria-roledescription', 'slide');
    await expect.element(slide).toHaveTextContent('Beta');
    await expectAccessible(region());
  });

  test('custom viewport and slide labels name the parts', async () => {
    renderUI(
      <Carousel
        label="Featured"
        viewportLabel="Slides"
        getSlideLabel={(i, n) => `Diapositiva ${i} de ${n}`}
      >
        <div>one</div>
      </Carousel>,
    );
    await expect.element(page.getByRole('group', { name: 'Slides' })).toBeVisible();
    await expect.element(page.getByRole('group', { name: 'Diapositiva 1 de 1' })).toBeVisible();
  });

  test('Next and Previous bring the following and preceding slide into view', async () => {
    renderUI(<Strip />);
    await expect.poll(slidesInView).toEqual(['1 of 4']);
    await userEvent.click(next());
    await expect.poll(slidesInView).toEqual(['2 of 4']);
    await userEvent.click(next());
    await expect.poll(slidesInView).toEqual(['3 of 4']);
    await userEvent.click(previous());
    await expect.poll(slidesInView).toEqual(['2 of 4']);
  });

  test('in a right-to-left page, Next still brings the following slide into view', async () => {
    renderUI(<Strip direction="rtl" />, { direction: 'rtl' });
    await expect.poll(slidesInView).toEqual(['1 of 4']);
    await userEvent.click(next());
    await expect.poll(slidesInView).toEqual(['2 of 4']);
    await userEvent.click(previous());
    await expect.poll(slidesInView).toEqual(['1 of 4']);
  });

  test('the viewport takes focus, and arrow keys move one slide at a time', async () => {
    renderUI(<Strip />);
    await userEvent.tab();
    await expect.element(scroller()).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(slidesInView).toEqual(['2 of 4']);
    await userEvent.keyboard('{ArrowLeft}');
    await expect.poll(slidesInView).toEqual(['1 of 4']);
    await userEvent.tab();
    await expect.element(previous()).toHaveFocus();
    await userEvent.tab();
    await expect.element(next()).toHaveFocus();
  });

  test('Next and Previous announce the slide they bring into view', async () => {
    renderUI(<Strip />);
    // A polite status, empty until a button moves the carousel: scrolling alone changes no
    // content, so a live region around the slides would stay silent.
    const status = page.getByRole('status');
    await expect.element(status).toHaveTextContent('');
    await userEvent.click(next());
    await expect.poll(slidesInView).toEqual(['2 of 4']);
    await expect.element(status).toHaveTextContent('2 of 4');
    await userEvent.click(previous());
    await expect.element(status).toHaveTextContent('1 of 4');
  });

  test('the announcement uses the custom slide labels', async () => {
    renderUI(
      <div style={{ width: 240 }}>
        <Carousel
          label="Featured"
          itemWidth="200px"
          getSlideLabel={(i, n) => `Diapositiva ${i} de ${n}`}
        >
          <div>one</div>
          <div>two</div>
        </Carousel>
      </div>,
    );
    await userEvent.click(next());
    await expect.element(page.getByRole('status')).toHaveTextContent('Diapositiva 2 de 2');
  });
});
