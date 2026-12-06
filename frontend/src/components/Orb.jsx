import { useId } from 'react';

/**
 * The Synora orb: a voice-coloured core inside concentric rings. state is orbState() from voice.js:
 * idle | listening | thinking | speaking | error. Decorative; callers keep a text status for screen readers.
 * With reduced motion the animations stop but each state still looks different (ring weight, orbit dot, grey).
 */
export default function Orb({ state = 'idle', size = 64, className = '' }) {
  const id = useId();
  return (
    <svg className={`orb ${className}`} data-state={state} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}core`} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#B7C4FF" />
          <stop offset="45%" stopColor="#6574F0" />
          <stop offset="100%" stopColor="#5B3FC4" />
        </radialGradient>
      </defs>
      <circle className="orb-ring orb-ring-outer" cx="60" cy="60" r="55" />
      <circle className="orb-ring orb-ring-inner" cx="60" cy="60" r="45" />
      <g className="orb-orbit"><circle cx="60" cy="9" r="4" /></g>
      <circle className="orb-core" cx="60" cy="60" r="32" fill={`url(#${id}core)`} />
    </svg>
  );
}
