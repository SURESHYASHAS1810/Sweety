import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import DayDial from '../components/DayDial';
import { ChevronLeft, ChevronRight, LogoutIcon, Logo, PlusIcon, AlertIcon } from '../components/Icons';
import Modal from '../components/Modal';
import ReadingForm from '../components/ReadingForm';
import Reports from '../components/Reports';
import SlotList from '../components/SlotList';
import { addDays, formatDay, formatLongDay } from '../utils/dates';
import { TARGET_HIGH, TARGET_LOW } from '../utils/glucose';

// The chart library is the biggest dependency, so it loads on demand.
const MonthChart = lazy(() => import('../components/MonthChart'));

export default function Dashboard() {
  const { user, logout } = useAuth();

  const [meta, setMeta] = useState(null);
  const [metaError, setMetaError] = useState('');
  const [date, setDate] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState({ loading: true, error: '', reports: null, monthReadings: [] });
  const [modal, setModal] = useState(null); // { mode: 'add', slot } | { mode: 'edit', reading }
  const [toDelete, setToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [activeSlot, setActiveSlot] = useState(null);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);

  // Slots, limits and "today" come from the server so the rules live in one place.
  const loadMeta = useCallback(() => {
    setMetaError('');
    api
      .meta()
      .then((m) => {
        setMeta(m);
        setDate((d) => d ?? m.today);
      })
      .catch((err) => setMetaError(err.message));
  }, []);
  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  // Load all three reports (plus the month's readings for the chart) for the selected date.
  useEffect(() => {
    if (!date) return undefined;
    let cancelled = false;
    setData((d) => ({ ...d, loading: true, error: '' }));
    const monthStart = `${date.slice(0, 8)}01`;
    Promise.all([
      api.report('daily', date),
      api.report('month-to-date', date),
      api.report('monthly', date),
      api.readings({ from: monthStart, to: date, order: 'asc', limit: 200 }),
    ])
      .then(([daily, monthToDate, monthly, month]) => {
        if (cancelled) return;
        setData({ loading: false, error: '', reports: { daily, monthToDate, monthly }, monthReadings: month.data });
      })
      .catch((err) => {
        if (!cancelled) setData((d) => ({ ...d, loading: false, error: err.message }));
      });
    return () => {
      cancelled = true;
    };
  }, [date, refresh]);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const dayReadings = data.reports?.daily.readings ?? [];
  const bySlot = useMemo(() => Object.fromEntries(dayReadings.map((r) => [r.slot, r])), [dayReadings]);

  function flash(message) {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3500);
  }

  function openAdd(slotKey) {
    const firstEmpty = meta.slots.find((s) => !bySlot[s.key])?.key ?? '';
    setModal({ mode: 'add', slot: slotKey ?? firstEmpty });
  }

  function selectSegment(slotKey) {
    const reading = bySlot[slotKey];
    if (reading) setModal({ mode: 'edit', reading });
    else openAdd(slotKey);
  }

  async function saveReading(values) {
    const editing = modal.mode === 'edit';
    if (editing) await api.updateReading(modal.reading.id, values);
    else await api.addReading(values);
    setModal(null);
    setDate(values.date); // jump to the day that was just saved
    setRefresh((k) => k + 1);
    flash(editing ? 'Reading updated.' : 'Reading saved.');
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await api.deleteReading(toDelete.id);
      setToDelete(null);
      setRefresh((k) => k + 1);
      flash('Reading deleted.');
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  if (metaError) {
    return (
      <div className="splash">
        <div className="alert" role="alert">
          <AlertIcon />
          <span>{metaError}</span>
        </div>
        <button className="btn btn-primary" onClick={loadMeta}>
          Try again
        </button>
      </div>
    );
  }
  if (!meta || !date) return <div className="splash muted">Loading…</div>;

  const count = dayReadings.length;
  const subtitle =
    count === 0
      ? 'Nothing logged for this day yet.'
      : `${count} of ${meta.slots.length} readings logged${count === meta.slots.length ? ' — the day is complete.' : '.'}`;
  const monthStart = `${date.slice(0, 8)}01`;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <Logo />
          <span>Sweety</span>
        </div>
        <div className="topbar-user">
          <span className="topbar-name">{user.name}</span>
          <button className="btn btn-ghost btn-small" onClick={logout}>
            <LogoutIcon width={16} height={16} /> Log out
          </button>
        </div>
      </header>

      <main className="shell">
        <div className="page-head">
          <div>
            <h1>{formatLongDay(date)}</h1>
            <p className="muted">{subtitle}</p>
          </div>

          <div className="head-actions">
            <div className="date-controls">
              <button className="icon-btn" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}>
                <ChevronLeft />
              </button>
              <input
                type="date"
                aria-label="Selected date"
                value={date}
                max={meta.today}
                onChange={(e) => e.target.value && setDate(e.target.value > meta.today ? meta.today : e.target.value)}
              />
              <button
                className="icon-btn"
                aria-label="Next day"
                disabled={date >= meta.today}
                onClick={() => setDate(addDays(date, 1))}
              >
                <ChevronRight />
              </button>
              {date !== meta.today && (
                <button className="btn btn-ghost btn-small" onClick={() => setDate(meta.today)}>
                  Today
                </button>
              )}
            </div>
            <button className="btn btn-primary" onClick={() => openAdd()}>
              <PlusIcon /> Add reading
            </button>
          </div>
        </div>

        {data.error && (
          <div className="alert alert-wide" role="alert">
            <AlertIcon />
            <span>{data.error}</span>
            <button className="link-btn" onClick={() => setRefresh((k) => k + 1)}>
              Try again
            </button>
          </div>
        )}

        <div className="layout">
          <section className={`panel panel-dark on-dark day-panel${data.loading ? ' is-loading' : ''}`} aria-labelledby="day-title">
            <h2 id="day-title" className="panel-title">
              Readings
            </h2>
            <DayDial
              key={date}
              slots={meta.slots}
              bySlot={bySlot}
              activeSlot={activeSlot}
              onSelect={selectSegment}
              onHover={setActiveSlot}
            />
            <SlotList
              slots={meta.slots}
              bySlot={bySlot}
              activeSlot={activeSlot}
              onHover={setActiveSlot}
              onAdd={openAdd}
              onEdit={(reading) => setModal({ mode: 'edit', reading })}
              onDelete={(reading) => {
                setDeleteError('');
                setToDelete(reading);
              }}
            />
          </section>

          <Reports reports={data.reports} loading={data.loading} onAdd={openAdd} />
        </div>

        <Suspense fallback={<section className="panel chart-panel muted">Loading chart…</section>}>
          <MonthChart
            title="Month at a glance"
            readings={data.monthReadings}
            from={monthStart}
            to={date}
            slots={meta.slots}
          />
        </Suspense>

        <p className="footnote">
          Colours follow a general {TARGET_LOW}–{TARGET_HIGH} mg/dl target: below {TARGET_LOW} is low, above{' '}
          {TARGET_HIGH} is high. Follow the targets your care team gives you. Sweety is a logbook, not medical advice.
        </p>
      </main>

      {modal && (
        <Modal title={modal.mode === 'edit' ? 'Edit reading' : 'Add reading'} onClose={() => setModal(null)}>
          <ReadingForm
            meta={meta}
            initial={
              modal.mode === 'edit'
                ? { value: modal.reading.value, date: modal.reading.date, slot: modal.reading.slot }
                : { date, slot: modal.slot }
            }
            submitLabel={modal.mode === 'edit' ? 'Save changes' : 'Save reading'}
            onSubmit={saveReading}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}

      {toDelete && (
        <Modal title="Delete this reading?" onClose={() => setToDelete(null)}>
          <p className="confirm-text">
            {toDelete.slotLabel} · <strong>{toDelete.value} mg/dl</strong> on {formatDay(toDelete.date)}. This
            can’t be undone.
          </p>
          {deleteError && (
            <div className="alert" role="alert">
              <AlertIcon />
              <span>{deleteError}</span>
            </div>
          )}
          <div className="form-actions">
            <button className="btn btn-ghost" onClick={() => setToDelete(null)} data-autofocus>
              Cancel
            </button>
            <button className="btn btn-danger" onClick={confirmDelete} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete reading'}
            </button>
          </div>
        </Modal>
      )}

      <div className="toast-region" role="status" aria-live="polite">
        {toast && <div className="toast">{toast}</div>}
      </div>
    </div>
  );
}
