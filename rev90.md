Scheduled review bfcb2a017ccd5c350151ed9de5d16553096fdb53

**Disagree — one blocking issue in the changed files.**

**Issue** — `client/src/views/Practice.tsx:62`: the banner `<div className="path__tier">` is emitted as a direct child of `<ol className="path">` (inside the keyed `Fragment`, before the `<li>`). Per the HTML spec an `<ol>` may contain only `<li>`/`script`/`template` children, and list semantics are computed from the `li` children only — a screen reader traversing the list may never announce the tier names, which are the whole feature. It also invalidates DOM helpers that assume list children.

**Suggested change** — render the banner inside the list item so the `<ol>` keeps only `li` children:

```tsx
<Fragment key={p.id}>
  <li className="path__stop">
    {tierByIndex.has(i) && <div className="path__tier">…</div>}
    <button /* unchanged path__node */>…</button>
    <span className="path__label">…</span>
  </li>
</Fragment>
```

No tests need to change — `.path__tier` selectors and the 390px assertions already target the class, not its parent. Re-run `npm test` after the move.

Everything else reviewed clean: `tierStops` is a pure, server-tested derivation (4 cases incl. change-back), dead inline union replaced by `TsumegoDifficulty`, copy separated from data, evidence current, screenshots embedded. Fix the one issue above and this is ready.
