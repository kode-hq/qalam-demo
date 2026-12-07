# A website whose logic is Qalam, compiled to WebAssembly

Live: https://kode-hq.github.io/qalam-demo/

`calc.ql` is the whole calculator: the state, the digit and decimal handling, the
four operations, the tape line, the string formatting. It compiles to `calc.wasm`
with the language's own WASM backend, and the page calls into it.

```
./build.sh                 # one command: calc.ql -> calc.wasm
node verify.js             # drives the page in headless Chrome and checks it
```

`verify.js` serves this folder, starts Chrome with the DevTools protocol, clicks
the buttons, types on the keyboard, reads `#out` and `#tape` back out of the page,
prints one line per check and saves a screenshot. Thirteen checks, no npm
packages.

## What is Qalam and what is not

| File | Role |
|---|---|
| `calc.ql` | all the logic. Numbers, operations, formatting, the tape. |
| `calc.wasm` | built from `calc.ql` by `qalam build --target wasm`. |
| `index.html`, `style.css` | layout and styling only. |
| `qalam-web.js` | plumbing: loads the module, gives it the host functions it imports (`print`, string building, `alloc`, `dom_text`, `dom_value`), maps clicks and key presses to `press(code)` and `key(char)`. No arithmetic, no state. |

The glue is about 90 lines because a WASM module cannot touch the DOM by itself:
something has to pass strings across the boundary. Every decision about what the
calculator *does* is in `calc.ql`.

## What the language needed for this page

Added to Qalam for this example, in the compiler itself:

- `dom_text(id, s)` and `dom_value(id) -> str` as built-ins, accepted by
  `--target wasm` and `--target js` and rejected by `--target c` with
  `dom_text is for the web: build with --target js or wasm`. On WASM they are
  the imports `env.dom_text` and `env.dom_value`; on JS they become
  `document.getElementById(...)`.
- The WASM backend now exports every user function by name, so the page can call
  `press`, `key` and `main` directly. A user function named `main` is called by
  the module's own entry point instead of being exported twice.

Tests for both live in `tests/run.js` (`wasm accepts dom_text / dom_value`,
`site module exports press / key`).
