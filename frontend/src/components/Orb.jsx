/**
 * The Synora orb: a teal sphere with a marigold glint (styles in index.css). state is orbState() from voice.js:
 * idle | listening | thinking | speaking | error. Decorative; callers keep a text status for screen readers.
 * With reduced motion the animations stop but each state still looks different (rings, dashes, grey).
 */
export default function Orb({ state = 'idle', size = 64, className = '' }) {
  return (
    <span className={`orb ${className}`} data-state={state} style={{ width: size, height: size }} aria-hidden="true">
      <span className="orb-ring" />
      <span className="orb-ring" />
    </span>
  );
}
