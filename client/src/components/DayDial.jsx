import { classify } from '../utils/glucose';

const C = 120; // centre of the 240x240 viewBox
const R = 86; // ring radius

function point(deg, radius = R) {
  const rad = ((deg - 90) * Math.PI) / 180; // 0deg = top, clockwise
  return [C + radius * Math.cos(rad), C + radius * Math.sin(rad)];
}

function arcPath(index) {
  const [x1, y1] = point(index * 90 + 7);
  const [x2, y2] = point((index + 1) * 90 - 7);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/**
 * The day at a glance: one ring segment per time slot, coloured by how the reading
 * sits against the target range. Clicking a segment adds or edits that slot.
 * Without `onSelect` it renders as a plain illustration.
 */
export default function DayDial({ slots, bySlot, activeSlot = null, onSelect, onHover }) {
  const interactive = Boolean(onSelect);
  const count = slots.filter((s) => bySlot[s.key]).length;

  return (
    <svg
      className="dial"
      viewBox="0 0 240 240"
      role={interactive ? 'group' : 'img'}
      aria-label={`${count} of ${slots.length} readings logged`}
    >
      {slots.map((slot, i) => {
        const reading = bySlot[slot.key];
        const status = reading ? classify(reading.value) : null;
        const [tx, ty] = point(i * 90 + 45);
        const label = reading
          ? `${slot.label}: ${reading.value} mg/dl, ${status.label.toLowerCase()}. Edit reading`
          : `${slot.label}: not logged. Add reading`;

        const handlers = interactive
          ? {
              role: 'button',
              tabIndex: 0,
              'aria-label': label,
              onClick: () => onSelect(slot.key),
              onKeyDown: (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(slot.key);
                }
              },
              onMouseEnter: () => onHover?.(slot.key),
              onMouseLeave: () => onHover?.(null),
              onFocus: () => onHover?.(slot.key),
              onBlur: () => onHover?.(null),
            }
          : {};

        return (
          <g
            key={slot.key}
            className={`dial-seg${interactive ? ' is-interactive' : ''}${activeSlot === slot.key ? ' is-active' : ''}`}
            {...handlers}
          >
            <path d={arcPath(i)} className="dial-track" />
            {reading && (
              <path d={arcPath(i)} className={`dial-fill ${status.key}`} pathLength="1" style={{ '--i': i }} />
            )}
            {interactive && <path d={arcPath(i)} className="dial-hit" />}
            {reading && (
              <text x={tx} y={ty} className="dial-value" aria-hidden="true">
                {reading.value}
              </text>
            )}
          </g>
        );
      })}

      <text x={C} y={C - 2} className="dial-count" aria-hidden="true">
        {count}
        <tspan className="dial-of">/{slots.length}</tspan>
      </text>
      <text x={C} y={C + 24} className="dial-caption" aria-hidden="true">
        logged
      </text>
    </svg>
  );
}
