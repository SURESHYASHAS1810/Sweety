import { useId, useState } from 'react';
import { validateReading } from '../utils/validate';
import { classify } from '../utils/glucose';
import { AlertIcon } from './Icons';

/**
 * Add / edit form. `onSubmit` receives { value, date, slot } and may reject with an
 * Error whose message is shown to the person (e.g. "You already have an After lunch reading...").
 */
export default function ReadingForm({ meta, initial, submitLabel = 'Save reading', onSubmit, onCancel }) {
  const uid = useId();
  const [values, setValues] = useState({
    value: initial.value ?? '',
    date: initial.date,
    slot: initial.slot ?? '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (error) setError('');
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const message = validateReading(values, meta);
    if (message) {
      setError(message);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSubmit({ value: Number(values.value), date: values.date, slot: values.slot });
    } catch (err) {
      setError(err.message || 'Could not save the reading. Please try again.');
      setBusy(false);
    }
  }

  const numeric = Number(values.value);
  const showStatus = values.value !== '' && Number.isInteger(numeric) && numeric >= meta.min && numeric <= meta.max;
  const status = showStatus ? classify(numeric) : null;
  const errorId = `${uid}-error`;

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor={`${uid}-value`}>Glucose value</label>
        <div className="value-input">
          <input
            id={`${uid}-value`}
            type="number"
            inputMode="numeric"
            step="1"
            placeholder="e.g. 112"
            value={values.value}
            onChange={set('value')}
            aria-describedby={error ? errorId : undefined}
            data-autofocus
          />
          <span className="unit">mg/dl</span>
        </div>
        <p className="hint" aria-live="polite">
          {status ? (
            <span className={`chip ${status.key}`}>{status.label}</span>
          ) : (
            `Whole number from ${meta.min} to ${meta.max}.`
          )}
        </p>
      </div>

      <fieldset className="field">
        <legend>Time slot</legend>
        <div className="slot-choices">
          {meta.slots.map((slot) => (
            <label key={slot.key} className={`slot-choice${values.slot === slot.key ? ' is-selected' : ''}`}>
              <input
                type="radio"
                name={`${uid}-slot`}
                value={slot.key}
                checked={values.slot === slot.key}
                onChange={set('slot')}
              />
              <span>{slot.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor={`${uid}-date`}>Date</label>
        <input id={`${uid}-date`} type="date" max={meta.today} value={values.date} onChange={set('date')} />
      </div>

      {error && (
        <div className="alert" role="alert" id={errorId}>
          <AlertIcon />
          <span>{error}</span>
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
