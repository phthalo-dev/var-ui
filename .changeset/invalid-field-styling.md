---
'@var-ui/core': minor
'@var-ui/react': patch
---

Invalid fields look invalid (#320). `TextField`, `TextAreaField`, `PasswordInput`, `NumberInput`, `Select`, `MultiSelector`, `Typeahead`/`Combobox`, `Tokenizer`, the date and time inputs, `ColorInput`, `PinInput`, `FileInput` and `SearchInput` get a danger border when invalid (React Aria's `data-invalid`, or `aria-invalid="true"`), which also wins over hover. Focusing them keeps the danger colour for the border and the focus ring. Recipes share the new `invalidControl()` helper. `Tokenizer` now marks its bordered group `data-invalid` too.
