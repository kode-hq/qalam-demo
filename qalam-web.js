// Loads a Qalam WASM module and gives it the host it expects: printing, strings,
// math, and two DOM calls. The page's logic lives in the .ql file, not here.
// This file is plumbing: it moves strings across the boundary and forwards events.
(function () {
  const SCRATCH = 61440;          // a page of memory below the wasm heap at 65536
  let inst = null, mem = null, view = null, bytes = null, heap = 1 << 16;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const log = [];

  function refresh() { mem = inst.exports.memory; view = new DataView(mem.buffer); bytes = new Uint8Array(mem.buffer); }
  function grow(need) { if (need > mem.buffer.byteLength) mem.grow(Math.ceil((need - mem.buffer.byteLength) / 65536) + 1); refresh(); }
  function alloc(n) { const p = heap; heap += (n + 7) & ~7; grow(heap); return p; }
  function put(str) {
    const b = enc.encode(str); const p = alloc(4 + b.length);
    view.setInt32(p, b.length, true); bytes.set(b, p + 4); return p;
  }
  function get(p) { const n = view.getInt32(p, true); return dec.decode(bytes.subarray(p + 4, p + 4 + n)); }

  const env = {
    put_str: p => log.push(get(p)),
    put_i64: v => log.push(String(v)),
    put_f64: v => log.push(Number(v).toFixed(6)),
    put_bool: v => log.push(v ? 'true' : 'false'),
    put_sp: () => log.push(' '),
    put_nl: () => { const el = document.getElementById('log'); if (el) el.textContent = log.join(''); log.push('\n'); },
    flush: () => { const el = document.getElementById('log'); if (el) el.textContent = log.join(''); },
    fail: c => { throw new Error('qalam runtime error ' + c); },
    fmt_i64: v => put(String(v)),
    fmt_f64: v => put(Number(v).toFixed(6)),
    fmt_bool: v => put(v ? 'true' : 'false'),
    cat: (a, b) => put(get(a) + get(b)),
    fmt: (v, d) => put(Number(v).toFixed(Number(d))),
    slen: p => view.getInt32(p, true),
    substr: (p, x, y) => { const t = get(p); let a = Number(x), b = Number(y); if (a < 0) a = 0; if (b > t.length) b = t.length; if (b < a) b = a; return put(t.slice(a, b)); },
    streq: (a, b) => (get(a) === get(b) ? 1 : 0),
    strcmp: (a, b) => { const x = get(a), y = get(b); return x < y ? -1 : x > y ? 1 : 0; },
    parse_i: p => BigInt(parseInt(get(p).trim(), 10) || 0),
    parse_f: p => parseFloat(get(p).trim()) || 0,
    alloc,
    arr_push: (p, bits) => { let len = view.getInt32(p, true), cap = view.getInt32(p + 4, true);
      if (len >= cap) { const nc = cap ? cap * 2 : 4; const np = alloc(8 + 8 * nc); bytes.copyWithin(np, p, p + 8 + 8 * len); view.setInt32(np, len, true); view.setInt32(np + 4, nc, true); p = np; }
      view.setBigInt64(p + 8 + 8 * len, BigInt.asIntN(64, bits), true); view.setInt32(p, len + 1, true); return p; },
    arr_pop: p => { const len = view.getInt32(p, true); if (!len) throw new Error('pop from empty array'); view.setInt32(p, len - 1, true); return view.getBigInt64(p + 8 + 8 * (len - 1), true); },
    sin: Math.sin, cos: Math.cos, exp: Math.exp, log: Math.log, pow: Math.pow, floor: Math.floor,
    clock: () => performance.now() / 1000,
    random: () => Math.random(),
    dom_text: (idp, sp) => { const el = document.getElementById(get(idp)); if (el) el.textContent = get(sp); },
    dom_value: idp => { const el = document.getElementById(get(idp)); const s = el ? (el.value ?? el.textContent ?? '') : '';
      const b = enc.encode(s); view.setInt32(SCRATCH, b.length, true); bytes.set(b, SCRATCH + 4); return SCRATCH; },
  };

  window.qalamLoad = async function (url) {
    const r = await fetch(url); const mod = await WebAssembly.instantiateStreaming(r, { env }).catch(async () => {
      const buf = await (await fetch(url)).arrayBuffer(); return WebAssembly.instantiate(buf, { env });
    });
    inst = mod.instance || mod; refresh();
    const ex = inst.exports;
    if (ex.main) ex.main();
    document.querySelectorAll('[data-code]').forEach(b => b.addEventListener('click', () => { if (ex.press) ex.press(BigInt(Number(b.dataset.code))); }));
    window.addEventListener('keydown', e => {
      if (!ex.key) return;
      if (e.key.length === 1) { ex.key(put(e.key)); e.preventDefault(); }
    });
    document.documentElement.dataset.qalamReady = '1';
    return inst;
  };
})();
