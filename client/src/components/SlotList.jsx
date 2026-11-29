import { classify } from '../utils/glucose';
import { PencilIcon, PlusIcon, TrashIcon } from './Icons';

export default function SlotList({ slots, bySlot, activeSlot, onHover, onAdd, onEdit, onDelete }) {
  return (
    <ul className="slot-list">
      {slots.map((slot) => {
        const reading = bySlot[slot.key];
        const status = reading ? classify(reading.value) : null;
        return (
          <li
            key={slot.key}
            className={`slot-row${activeSlot === slot.key ? ' is-active' : ''}${reading ? ` ${status.key}` : ''}`}
            onMouseEnter={() => onHover(slot.key)}
            onMouseLeave={() => onHover(null)}
          >
            <span className="slot-name">{slot.label}</span>

            {reading ? (
              <>
                <span className="slot-reading">
                  <strong>{reading.value}</strong> <small>mg/dl</small>
                  <span className={`chip ${status.key}`}>{status.label}</span>
                </span>
                <span className="slot-actions">
                  <button className="icon-btn" onClick={() => onEdit(reading)} aria-label={`Edit ${slot.label} reading`}>
                    <PencilIcon />
                  </button>
                  <button
                    className="icon-btn danger"
                    onClick={() => onDelete(reading)}
                    aria-label={`Delete ${slot.label} reading`}
                  >
                    <TrashIcon />
                  </button>
                </span>
              </>
            ) : (
              <>
                <span className="slot-empty">Not logged</span>
                <span className="slot-actions">
                  <button className="btn btn-small" onClick={() => onAdd(slot.key)} aria-label={`Add ${slot.label} reading`}>
                    <PlusIcon width={16} height={16} /> Add
                  </button>
                </span>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
