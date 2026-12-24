const TABS = { active: 'On loan', overdue: 'Overdue', returned: 'Returned' };
const EMPTY = {
  active: 'Nothing is on loan.',
  overdue: 'Nothing is overdue.',
  returned: 'No returns yet.',
};

// Due dates are plain YYYY-MM-DD strings. Adding a time makes the browser read them as local dates.
const showDueDate = (date) => new Date(`${date}T00:00`).toLocaleDateString();

export default function Loans({ loans, status, onStatusChange, onLoadMore, loadingMore, onReturn }) {
  return (
    <section aria-labelledby="loans-title">
      <div className="section-head">
        <h2 id="loans-title">Loans</h2>
        <div className="tabs" role="group" aria-label="Show loans">
          {Object.entries(TABS).map(([key, label]) => (
            <button key={key} aria-pressed={status === key} onClick={() => onStatusChange(key)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {loans.length === 0 ? (
        <p className="empty">{EMPTY[status]}</p>
      ) : (
        <ul className="rows">
          {loans.map((loan) => (
            <li key={loan._id}>
              <div>
                <strong>{loan.itemName}</strong>
                <span className="muted">
                  {loan.borrowerName}, <a href={`mailto:${loan.borrowerEmail}`}>{loan.borrowerEmail}</a>
                </span>
                {loan.returnedAt ? (
                  <span className="muted">Returned {new Date(loan.returnedAt).toLocaleDateString()}</span>
                ) : (
                  <span className={loan.overdue ? 'late' : 'muted'}>
                    {loan.overdue ? 'Overdue since' : 'Due'} {showDueDate(loan.dueDate)}
                  </span>
                )}
              </div>
              {!loan.returnedAt && (
                <button
                  aria-label={`Mark ${loan.itemName} from ${loan.borrowerName} as returned`}
                  onClick={() => onReturn(loan)}
                >
                  Mark returned
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {onLoadMore && (
        <button onClick={onLoadMore} disabled={loadingMore}>
          Load more
        </button>
      )}
    </section>
  );
}
