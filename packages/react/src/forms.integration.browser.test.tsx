/**
 * react-hook-form `Controller` on the composite controls that need a real browser (native
 * popovers, segmented date fields, roving focus). The jsdom half is `forms.integration.test.tsx`.
 */
import { CalendarDate, Time } from '@internationalized/date';
import type { ReactNode } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import {
  Controller,
  useForm,
  type FieldValues,
  type UseFormProps,
  type UseFormReturn,
} from 'react-hook-form';
import { raf, closed } from './test/browser';
import { renderUI } from './test/render';
import { ColorInput } from './components/ColorInput';
import { Combobox } from './components/Combobox';
import { DateInput } from './components/DateInput';
import { MultiSelector } from './components/MultiSelector';
import { Rating } from './components/Rating';
import { SegmentedControl } from './components/SegmentedControl';
import { Select } from './components/Select';
import { TimeInput } from './components/TimeInput';
import { ToggleGroup } from './components/ToggleGroup';
import { Tokenizer } from './components/Tokenizer';
import { BirthdayField, NewsletterForm, UsernameForm, focusFirst } from './test/formsGuide';

type Api<T extends FieldValues> = { current: UseFormReturn<T> };

/** One `Controller` field in a real `<form>`; returns the form API and the submitted values. */
function renderField<T extends FieldValues>(
  renderControl: (props: { field: any; error: string | undefined }) => ReactNode,
  options: UseFormProps<T>,
  validate?: (value: unknown) => true | string,
) {
  const onValid = vi.fn();
  const api: Api<T> = { current: undefined as never };
  function Harness() {
    const form = useForm<T>(options);
    api.current = form;
    void form.formState.touchedFields;
    void form.formState.errors;
    void form.formState.isDirty;
    const name = Object.keys(options.defaultValues ?? {})[0] as never;
    return (
      <form onSubmit={form.handleSubmit(onValid)}>
        <Controller
          control={form.control}
          name={name}
          rules={validate ? { validate } : undefined}
          render={({ field, fieldState }) => (
            <>{renderControl({ field, error: fieldState.error?.message })}</>
          )}
        />
        <button type="submit">Submit</button>
      </form>
    );
  }
  const { unmount } = renderUI(<Harness />);
  const submit = async () => {
    await userEvent.click(page.getByRole('button', { name: 'Submit' }));
    await raf();
    await vi.waitFor(() => expect(api.current.formState.isSubmitting).toBe(false));
  };
  return { unmount, form: () => api.current, onValid, submit };
}

const FRUIT = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
];

const option = (name: string) => page.getByRole('option', { name });
/** The open list's popup, to skip its exit transition once a pick closes it. */
const popup = () => page.getByRole('listbox').element().closest('[popover]');
/** Pick `name` from the open list and wait until the list has closed. */
async function pick(name: string) {
  const open = popup();
  await userEvent.click(option(name));
  await closed(open);
}
const errorShown = () => expect.element(page.getByText('Required')).toBeVisible();
const required = (value: unknown) =>
  (Array.isArray(value) ? value.length > 0 : Boolean(value)) || 'Required';

describe('Controller: Select', () => {
  const control = ({ field, error }: { field: any; error: string | undefined }) => (
    <Select
      label="Fruit"
      options={FRUIT}
      name={field.name}
      ref={field.ref}
      value={field.value || null}
      onValueChange={(value) => field.onChange(value ?? '')}
      onBlur={field.onBlur}
      errorMessage={error}
    />
  );
  const trigger = page.getByRole('button', { name: /Fruit/ });

  test('submits the picked value; setValue() and reset() update the trigger', async () => {
    const { form, submit, onValid } = renderField<{ fruit: string }>(control, {
      defaultValues: { fruit: 'banana' },
    });
    await expect.element(trigger).toHaveTextContent('Banana');
    await userEvent.click(trigger);
    await pick('Cherry');
    await submit();
    expect(onValid.mock.calls[0]![0]).toEqual({ fruit: 'cherry' });
    form().setValue('fruit', 'apple');
    await expect.element(trigger).toHaveTextContent('Apple');
    form().reset();
    await expect.element(trigger).toHaveTextContent('Banana');
  });

  test('onBlur marks it touched, a failed rule shows errorMessage and focuses the trigger', async () => {
    const { form, submit, onValid } = renderField<{ fruit: string }>(
      control,
      { defaultValues: { fruit: '' } },
      required,
    );
    (trigger.element() as HTMLElement).focus();
    await userEvent.tab();
    expect(form().formState.touchedFields.fruit).toBe(true);
    await submit();
    expect(onValid).not.toHaveBeenCalled();
    await errorShown();
    await expect.element(trigger).toHaveAccessibleDescription(/Required/);
    // `field.ref` is the trigger button, so RHF can focus it.
    await expect.element(trigger).toHaveFocus();
  });
});

describe('Controller: MultiSelector', () => {
  test('submits string[]; setValue() and reset() update the summary', async () => {
    const { form, submit, onValid } = renderField<{ fruit: string[] }>(
      ({ field, error }) => (
        <MultiSelector
          label="Fruit"
          options={FRUIT}
          name={field.name}
          ref={field.ref}
          value={field.value}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
          errorMessage={error}
        />
      ),
      { defaultValues: { fruit: ['apple'] } },
      required,
    );
    const trigger = page.getByRole('button', { name: /Fruit/ });
    await expect.element(trigger).toHaveTextContent('Apple');
    await userEvent.click(trigger);
    await userEvent.click(option('Cherry'));
    const open = popup();
    await userEvent.click(trigger);
    await closed(open);
    await submit();
    expect(onValid.mock.calls[0]![0]).toEqual({ fruit: ['apple', 'cherry'] });
    form().setValue('fruit', []);
    await expect.element(trigger).not.toHaveTextContent('Apple');
    await submit();
    await errorShown();
    await expect.element(trigger).toHaveFocus();
    form().reset();
    await expect.element(trigger).toHaveTextContent('Apple');
    // onBlur reaches the trigger.
    (trigger.element() as HTMLElement).focus();
    (trigger.element() as HTMLElement).blur();
    expect(form().formState.touchedFields.fruit).toBe(true);
  });
});

describe('Controller: Tokenizer', () => {
  test('submits string[]; removing a token and reset() update the chips', async () => {
    const { form, submit, onValid } = renderField<{ fruit: string[] }>(
      ({ field, error }) => (
        <Tokenizer
          label="Fruit"
          options={FRUIT}
          name={field.name}
          ref={field.ref}
          value={field.value}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
          errorMessage={error}
        />
      ),
      { defaultValues: { fruit: ['apple'] } },
      required,
    );
    const input = page.getByRole('combobox');
    await userEvent.click(input);
    await userEvent.keyboard('Ban');
    await pick('Banana');
    await submit();
    expect(onValid.mock.calls[0]![0]).toEqual({ fruit: ['apple', 'banana'] });
    await userEvent.click(page.getByRole('button', { name: /Remove Apple/ }));
    await userEvent.click(page.getByRole('button', { name: /Remove Banana/ }));
    await submit();
    await errorShown();
    // `field.ref` is the search input.
    await expect.element(input).toHaveFocus();
    form().reset();
    await expect.element(page.getByRole('button', { name: /Remove Apple/ })).toBeInTheDocument();
    (input.element() as HTMLElement).focus();
    (input.element() as HTMLElement).blur();
    expect(form().formState.touchedFields.fruit).toBe(true);
  });
});

describe('Controller: Combobox', () => {
  test('submits the picked value; reset() restores it; the Input part takes field.ref', async () => {
    const { form, submit, onValid } = renderField<{ fruit: string | null }>(
      ({ field, error }) => (
        <Combobox.Root
          aria-label="Fruit"
          name={field.name}
          value={field.value}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
          invalid={Boolean(error)}
        >
          <Combobox.Input ref={field.ref} placeholder="Search…" />
          <Combobox.Popover>
            <Combobox.ListBox items={FRUIT}>
              {(item) => <Combobox.Item value={item.value}>{item.label}</Combobox.Item>}
            </Combobox.ListBox>
          </Combobox.Popover>
          <Combobox.Error>{error}</Combobox.Error>
        </Combobox.Root>
      ),
      { defaultValues: { fruit: 'apple' as string | null } },
      required,
    );
    const input = page.getByRole('combobox');
    await expect.element(input).toHaveValue('Apple');
    await userEvent.fill(input, 'Che');
    await pick('Cherry');
    await submit();
    expect(onValid.mock.calls[0]![0]).toEqual({ fruit: 'cherry' });
    form().setValue('fruit', 'banana');
    await expect.element(input).toHaveValue('Banana');
    form().reset();
    await expect.element(input).toHaveValue('Apple');
    (input.element() as HTMLElement).focus();
    (input.element() as HTMLElement).blur();
    expect(form().formState.touchedFields.fruit).toBe(true);
  });
});

describe('Controller: DateInput and TimeInput', () => {
  test('DateInput: submits a CalendarDate; setValue() and reset() update the segments', async () => {
    const { form, submit, onValid } = renderField<{ day: CalendarDate | null }>(
      ({ field, error }) => (
        <DateInput
          label="Day"
          name={field.name}
          value={field.value}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
          errorMessage={error}
        />
      ),
      { defaultValues: { day: new CalendarDate(2026, 7, 15) as CalendarDate | null } },
      required,
    );
    const day = page.getByRole('spinbutton', { name: /day/ });
    await expect.element(day).toHaveTextContent('15');
    await submit();
    expect(onValid.mock.calls[0]![0].day.toString()).toBe('2026-07-15');
    form().setValue('day', new CalendarDate(2026, 8, 3));
    await expect.element(day).toHaveTextContent('3');
    form().reset();
    await expect.element(day).toHaveTextContent('15');
    // Typing into a segment reaches the form state; blur marks it touched.
    (day.element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(form().getValues('day')!.toString()).toBe('2026-07-16');
    await userEvent.tab({ shift: true });
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    expect(form().formState.touchedFields.day).toBe(true);
  });

  test('TimeInput: submits a Time; a segment edit reaches the form state', async () => {
    const { form, submit, onValid } = renderField<{ at: Time | null }>(
      ({ field, error }) => (
        <TimeInput
          label="At"
          name={field.name}
          value={field.value}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
          errorMessage={error}
        />
      ),
      { defaultValues: { at: new Time(9, 30) as Time | null } },
    );
    const hour = page.getByRole('spinbutton', { name: /hour/ });
    await expect.element(hour).toHaveTextContent('9');
    await submit();
    expect(onValid.mock.calls[0]![0].at.toString()).toBe('09:30:00');
    form().setValue('at', new Time(14, 5));
    await expect.element(hour).toHaveTextContent('2');
    (hour.element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowUp}');
    await vi.waitFor(() => expect(form().getValues('at')!.toString()).toBe('15:05:00'));
  });
});

describe('Controller: ColorInput', () => {
  test('submits the hex; the typed value and reset() reach the field', async () => {
    const { form, submit, onValid } = renderField<{ brand: string }>(
      ({ field, error }) => (
        <ColorInput
          label="Brand"
          name={field.name}
          ref={field.ref}
          value={field.value}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
          errorMessage={error}
        />
      ),
      { defaultValues: { brand: '#ff0000' } },
    );
    const hex = page.getByRole('textbox', { name: 'Brand' });
    await expect.element(hex).toHaveValue(expect.stringMatching(/^#ff0000$/i));
    await userEvent.fill(hex, '#00ff00');
    await userEvent.tab();
    await submit();
    expect(String(onValid.mock.calls[0]![0].brand).toLowerCase()).toBe('#00ff00');
    expect(form().formState.touchedFields.brand).toBe(true);
    form().reset();
    await expect.element(hex).toHaveValue(expect.stringMatching(/^#ff0000$/i));
  });
});

describe('Controller: Rating', () => {
  const rating = ({ field, error }: { field: any; error?: string }) => (
    <Rating
      label="Quality"
      name={field.name}
      ref={field.ref}
      value={field.value}
      onValueChange={field.onChange}
      onBlur={field.onBlur}
      errorMessage={error}
      clearable
    />
  );
  const star = (n: number) => page.getByRole('radio', { name: `${n} of 5` });

  test('submits the number; setValue(), clearing and reset() update the stars', async () => {
    const { form, submit, onValid } = renderField<{ stars: number }>(rating, {
      defaultValues: { stars: 2 },
    });
    await expect.element(star(2)).toBeChecked();
    await userEvent.click(star(4));
    await submit();
    expect(onValid.mock.calls[0]![0]).toEqual({ stars: 4 });
    form().setValue('stars', 1);
    await expect.element(star(1)).toBeChecked();
    await userEvent.click(star(1));
    await vi.waitFor(() => expect(form().getValues('stars')).toBe(0));
    form().reset();
    await expect.element(star(2)).toBeChecked();
  });

  test('a failed rule shows errorMessage; field.ref focuses a star; blur marks it touched', async () => {
    const { form, submit, onValid } = renderField<{ stars: number }>(
      rating,
      { defaultValues: { stars: 0 } },
      required,
    );
    await submit();
    expect(onValid).not.toHaveBeenCalled();
    await errorShown();
    await expect.element(star(1)).toHaveFocus();
    await userEvent.tab();
    expect(form().formState.touchedFields.stars).toBe(true);
  });
});

describe('Controller: ToggleGroup and SegmentedControl', () => {
  const button = (name: string) => page.getByRole('button', { name });

  test('ToggleGroup (single): submits string | null', async () => {
    const { form, submit, onValid } = renderField<{ align: string | null }>(
      ({ field }) => (
        <ToggleGroup
          aria-label="Align"
          ref={field.ref}
          value={field.value}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
        >
          <ToggleGroup.Item value="left">Left</ToggleGroup.Item>
          <ToggleGroup.Item value="right">Right</ToggleGroup.Item>
        </ToggleGroup>
      ),
      { defaultValues: { align: 'left' as string | null } },
    );
    await expect.element(button('Left')).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(button('Right'));
    await submit();
    expect(onValid.mock.calls[0]![0]).toEqual({ align: 'right' });
    form().setValue('align', null);
    await expect.element(button('Right')).toHaveAttribute('aria-pressed', 'false');
    form().reset();
    await expect.element(button('Left')).toHaveAttribute('aria-pressed', 'true');
    (button('Left').element() as HTMLElement).focus();
    await userEvent.tab();
    await userEvent.tab();
    expect(form().formState.touchedFields.align).toBe(true);
  });

  test('ToggleGroup (multiple): submits string[]', async () => {
    const { submit, onValid } = renderField<{ marks: string[] }>(
      ({ field }) => (
        <ToggleGroup aria-label="Marks" multiple value={field.value} onValueChange={field.onChange}>
          <ToggleGroup.Item value="bold">Bold</ToggleGroup.Item>
          <ToggleGroup.Item value="italic">Italic</ToggleGroup.Item>
        </ToggleGroup>
      ),
      { defaultValues: { marks: ['bold'] } },
    );
    await userEvent.click(button('Italic'));
    await submit();
    expect(onValid.mock.calls[0]![0]).toEqual({ marks: ['bold', 'italic'] });
  });

  test('SegmentedControl: submits string; setValue() and reset() move the selection', async () => {
    const { form, submit, onValid } = renderField<{ view: string | null }>(
      ({ field }) => (
        <SegmentedControl
          aria-label="View"
          options={[
            { value: 'list', label: 'List' },
            { value: 'grid', label: 'Grid' },
          ]}
          ref={field.ref}
          value={field.value}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
        />
      ),
      { defaultValues: { view: 'list' as string | null } },
    );
    const radio = (name: string) => page.getByRole('radio', { name });
    await userEvent.click((radio('Grid').element() as HTMLInputElement).labels![0]!);
    await submit();
    expect(onValid.mock.calls[0]![0]).toEqual({ view: 'grid' });
    form().setValue('view', 'list');
    await expect.element(radio('List')).toBeChecked();
    form().reset({ view: 'grid' });
    await expect.element(radio('Grid')).toBeChecked();
  });
});

describe('field.ref on controls whose ref is a container', () => {
  test('DateInput: the raw ref cannot be focused, focusFirst() reaches the first segment', async () => {
    for (const wrap of [false, true]) {
      const { form, submit, unmount } = renderField<{ day: CalendarDate | null }>(
        ({ field, error }) => (
          <DateInput
            label="Day"
            ref={wrap ? focusFirst(field.ref) : field.ref}
            value={field.value}
            onValueChange={field.onChange}
            errorMessage={error}
          />
        ),
        { defaultValues: { day: null as CalendarDate | null } },
        required,
      );
      await submit();
      expect(form().formState.errors.day?.message).toBe('Required');
      const segment = page.getByRole('spinbutton').first();
      if (wrap) await expect.element(segment).toHaveFocus();
      else await expect.element(segment).not.toHaveFocus();
      unmount();
    }
  });

  test('SegmentedControl and ToggleGroup: focusFirst() focuses a button', async () => {
    const { submit } = renderField<{ view: string | null }>(
      ({ field, error }) => (
        <>
          <SegmentedControl
            aria-label="View"
            options={[
              { value: 'list', label: 'List' },
              { value: 'grid', label: 'Grid' },
            ]}
            ref={focusFirst(field.ref)}
            value={field.value}
            onValueChange={field.onChange}
          />
          <span>{error}</span>
        </>
      ),
      { defaultValues: { view: null as string | null } },
      required,
    );
    await submit();
    await expect.element(page.getByRole('radio', { name: 'List' })).toHaveFocus();
  });
});

/** `text` as an exact-match pattern for `toHaveAccessibleDescription`. */
const includes = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

describe('<Form>: the browser validation message reaches the field', () => {
  test('TextField: shows validationMessage, describes the input with it and focuses it', async () => {
    const onSubscribe = vi.fn();
    renderUI(<NewsletterForm onSubscribe={onSubscribe} />);
    await userEvent.click(page.getByRole('button', { name: 'Subscribe' }));
    const email = page.getByLabelText('Email');
    await expect.element(email).toHaveFocus();
    expect(onSubscribe).not.toHaveBeenCalled();
    const message = (email.element() as HTMLInputElement).validationMessage;
    expect(message).not.toBe('');
    await expect.element(page.getByText(message)).toBeVisible();
    await expect.element(email).toHaveAccessibleDescription(includes(message));
    await expect.element(email).toHaveAttribute('aria-invalid', 'true');
  });

  test('Field: shows validationMessage for a plain input', async () => {
    renderUI(<UsernameForm onSave={vi.fn()} />);
    await userEvent.fill(page.getByLabelText('Username'), 'NOT OK');
    await userEvent.click(page.getByRole('button', { name: 'Save' }));
    const input = page.getByLabelText('Username');
    await expect.element(input).toHaveFocus();
    const message = (input.element() as HTMLInputElement).validationMessage;
    expect(message).not.toBe('');
    await expect.element(input).toHaveAccessibleDescription(includes(message));
  });
});

describe('guide: date-field', () => {
  test('BirthdayField: a failed rule shows the message and focuses the first segment', async () => {
    function Harness() {
      const form = useForm<{ birthday: CalendarDate | null }>({
        defaultValues: { birthday: null },
      });
      return (
        <form onSubmit={form.handleSubmit(() => {})}>
          <BirthdayField control={form.control} />
          <button type="submit">Submit</button>
        </form>
      );
    }
    renderUI(<Harness />);
    await userEvent.click(page.getByRole('button', { name: 'Submit' }));
    await expect.element(page.getByText('Enter your birthday')).toBeVisible();
    await expect.element(page.getByRole('spinbutton').first()).toHaveFocus();
  });
});
