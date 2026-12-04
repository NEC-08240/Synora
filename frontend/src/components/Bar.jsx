import { clampPct } from '../progress.js';

/** Simple horizontal bar; the value is also printed as text by the caller, so colour is never the only cue. */
export default function Bar({ value, label }) {
  return (
    <div role="img" aria-label={label} className="h-2 w-full rounded-full bg-border">
      <div className="h-2 rounded-full bg-primary" style={{ width: `${clampPct(value)}%` }} />
    </div>
  );
}
