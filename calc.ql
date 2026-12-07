# A calculator whose entire logic is Qalam compiled to WebAssembly.
# The page owns layout and styling; every decision here is Qalam.

var acc = 0.0        # running total
var cur = 0.0        # the number being typed
var pending = 0      # 0 none, 1 +, 2 -, 3 *, 4 /
var fresh = true     # next digit starts a new number
var display = "0"
var tape = ""
var places = 0        # digits typed after the decimal point
var indot = false     # the current number is past its decimal point

fn trim(x: float) -> str {
  let s = fmt(x, 6)
  var end = len(s)
  while end > 0 and substr(s, end - 1, end) == "0" { end -= 1 }
  if end > 0 and substr(s, end - 1, end) == "." { end -= 1 }
  if end == 0 { return "0" }
  return substr(s, 0, end)
}

fn render() {
  dom_text("out", display)
  dom_text("tape", tape)
}

fn opname(op: int) -> str {
  if op == 1 { return "+" }
  if op == 2 { return "-" }
  if op == 3 { return "*" }
  if op == 4 { return "/" }
  return ""
}

fn apply(a: float, b: float, op: int) -> float {
  if op == 1 { return a + b }
  if op == 2 { return a - b }
  if op == 3 { return a * b }
  if op == 4 { if b == 0.0 { return 0.0 } return a / b }
  return b
}

fn pow10(n: int) -> float {
  var r = 1.0
  var i = 0
  while i < n { r = r * 10.0; i += 1 }
  return r
}

# how the current number should look right now
fn dispstr() -> str {
  if places > 0 { return fmt(cur, places) }
  if indot { return trim(cur) + "." }
  return trim(cur)
}

fn on_digit(d: int) {
  if fresh {
    cur = float(d)
    fresh = false
    places = 0
    indot = false
  } else if indot {
    places += 1
    cur = cur + float(d) / pow10(places)
  } else {
    cur = cur * 10.0 + float(d)
  }
  display = dispstr()
  render()
}

fn on_dot() {
  if indot { return }
  if fresh { cur = 0.0; fresh = false }
  indot = true
  places = 0
  display = dispstr()
  render()
}

fn on_op(op: int) {
  if pending != 0 and not fresh { acc = apply(acc, cur, pending) } else { acc = cur }
  pending = op
  fresh = true
  display = trim(acc)
  tape = trim(acc) + " " + opname(op)
  render()
}

fn on_eq() {
  if pending != 0 {
    let r = apply(acc, cur, pending)
    tape = trim(acc) + " " + opname(pending) + " " + trim(cur) + " ="
    acc = r
    cur = r
    pending = 0
    fresh = true
    display = trim(r)
    render()
  }
}

fn on_clear() {
  acc = 0.0
  cur = 0.0
  pending = 0
  fresh = true
  places = 0
  indot = false
  display = "0"
  tape = ""
  render()
}

# called by the page: buttons pass their own code
fn press(code: int) {
  if code >= 0 and code <= 9 { on_digit(code); return }
  if code == 10 { on_dot(); return }
  if code == 11 { on_op(1); return }
  if code == 12 { on_op(2); return }
  if code == 13 { on_op(3); return }
  if code == 14 { on_op(4); return }
  if code == 15 { on_eq(); return }
  if code == 16 { on_clear(); return }
}

# called by the page for keyboard input: one character
fn key(k: str) {
  if len(k) != 1 { return }
  if k >= "0" and k <= "9" { press(int(k)); return }
  if k == "." { press(10); return }
  if k == "+" { press(11); return }
  if k == "-" { press(12); return }
  if k == "*" { press(13); return }
  if k == "/" { press(14); return }
  if k == "=" { press(15); return }
  if k == "c" or k == "C" { press(16); return }
}

fn main() {
  on_clear()
  render()
}
