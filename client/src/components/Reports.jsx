import { useRef, useState } from 'react';
import { classify } from '../utils/glucose';

const TABS = [
  { key: 'daily', label: 'Daily' },
  { key: 'monthToDate', label: 'Month to date' },
  { key: 'monthly', label: 'Last month' },
];

function Stat({ label, value, status }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        <span className="stat-number">{value}</span>
        {status && <span className={`chip ${status.key}`}>{status.label}</span>}
      </dd>
    </div>
  );
}

function ReportBody({ report, onAdd }) {
  const { stats } = report;

  if (stats.count === 0) {
    return (
      <div className="empty">
        <p className="empty-title">
          {report.type === 'daily' ? `Nothing logged for ${report.rangeLabel} yet.` : `No readings for ${report.rangeLabel}.`}
        </p>
        <p>
          {report.type === 'daily'
            ? 'Add a reading to see your highest, lowest and average here.'
            : 'Once you log readings in this period, your numbers will show up here.'}
        </p>
        {report.type === 'daily' && (
          <button className="btn btn-primary" onClick={() => onAdd()}>
            Add reading
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <dl className="stats">
        <Stat label="Highest" value={stats.highest} status={classify(stats.highest)} />
        <Stat label="Lowest" value={stats.lowest} status={classify(stats.lowest)} />
        <Stat label="Average" value={stats.average.toFixed(1)} status={classify(stats.average)} />
        <Stat label="Readings" value={stats.count} />
      </dl>
      <p className="stats-unit">Values in mg/dl. Average is rounded to one decimal.</p>

      {report.type === 'daily' && (
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Readings for {report.rangeLabel}</caption>
            <thead>
              <tr>
                <th scope="col">Time slot</th>
                <th scope="col">Reading</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {report.readings.map((r) => {
                const status = classify(r.value);
                return (
                  <tr key={r.id}>
                    <th scope="row">{r.slotLabel}</th>
                    <td>
                      <strong>{r.value}</strong> <small>mg/dl</small>
                    </td>
                    <td>
                      <span className={`chip ${status.key}`}>{status.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function Reports({ reports, loading, onAdd }) {
  const [active, setActive] = useState('daily');
  const tabRefs = useRef({});

  function onKeyDown(e, index) {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const next = TABS[(index + move + TABS.length) % TABS.length].key;
    setActive(next);
    tabRefs.current[next]?.focus();
  }

  const report = reports?.[active];

  return (
    <section className="panel reports" aria-labelledby="reports-title">
      <h2 id="reports-title" className="panel-title">Reports</h2>
      <div className="tabs" role="tablist" aria-label="Report period">
        {TABS.map((tab, i) => (
          <button
            key={tab.key}
            ref={(el) => (tabRefs.current[tab.key] = el)}
            role="tab"
            id={`tab-${tab.key}`}
            aria-selected={active === tab.key}
            aria-controls="report-panel"
            tabIndex={active === tab.key ? 0 : -1}
            className={`tab${active === tab.key ? ' is-active' : ''}`}
            onClick={() => setActive(tab.key)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id="report-panel"
        role="tabpanel"
        aria-labelledby={`tab-${active}`}
        className={`report-body${loading ? ' is-loading' : ''}`}
        aria-busy={loading}
      >
        {report ? (
          <>
            <p className="range-label">{report.rangeLabel}</p>
            <ReportBody report={report} onAdd={onAdd} />
          </>
        ) : (
          <p className="muted">Loading report…</p>
        )}
      </div>
    </section>
  );
}

