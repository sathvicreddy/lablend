import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import FormDialog from './FormDialog.jsx';
import Inventory from './Inventory.jsx';
import Loans from './Loans.jsx';

const PAGE_SIZE = 200; // Keep in step with server/src/routes/loans.js.

export default function App() {
  const [items, setItems] = useState(null);
  const [loans, setLoans] = useState([]);
  // The next page of returned loans, or null when there are no more or the list is reloading.
  const [nextPage, setNextPage] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [status, setStatus] = useState('active');
  const [error, setError] = useState('');
  // Which dialog is open: null, { type: 'item', item? } or { type: 'lend', item }.
  const [dialog, setDialog] = useState(null);
  const latestLoad = useRef(0);

  const load = useCallback(async () => {
    const thisLoad = ++latestLoad.current;
    setNextPage(null);
    setLoadingMore(false);
    try {
      const [newItems, newLoans] = await Promise.all([api('/items'), api(`/loans?status=${status}`)]);
      // Switching tabs quickly can make an older, slower answer arrive last. Ignore it.
      if (thisLoad !== latestLoad.current) return;
      setItems(newItems);
      setLoans(newLoans);
      setNextPage(status === 'returned' && newLoans.length === PAGE_SIZE ? 2 : null);
      setError('');
    } catch (err) {
      if (thisLoad === latestLoad.current) setError(err.message);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  async function loadMore() {
    // Only read here: a refresh or tab switch that starts meanwhile makes this answer stale.
    const thisLoad = latestLoad.current;
    setLoadingMore(true);
    try {
      const older = await api(`/loans?status=returned&page=${nextPage}`);
      if (thisLoad !== latestLoad.current) return;
      // A loan returned since the last page moves older ones down, so some may already be shown.
      setLoans((shown) => {
        const ids = new Set(shown.map((loan) => loan._id));
        return [...shown, ...older.filter((loan) => !ids.has(loan._id))];
      });
      setNextPage(older.length === PAGE_SIZE ? nextPage + 1 : null);
      setError('');
    } catch (err) {
      if (thisLoad === latestLoad.current) setError(err.message);
    } finally {
      // An ignored request must not re-enable the button while a newer one is running.
      if (thisLoad === latestLoad.current) setLoadingMore(false);
    }
  }

  const closeDialog = () => setDialog(null);

  // For buttons outside a dialog: show a failure at the top of the page.
  async function run(path, options) {
    try {
      await api(path, options);
      await load();
    } catch (err) {
      await load();
      setError(err.message);
    }
  }

  async function saveItem({ name, total }) {
    const { item } = dialog;
    await api(item ? `/items/${item._id}` : '/items', {
      method: item ? 'PUT' : 'POST',
      body: { name, total },
    });
    await load();
  }

  async function lend(values) {
    await api('/loans', { method: 'POST', body: { ...values, item: dialog.item._id } });
    await load();
  }

  function deleteItem(item) {
    if (window.confirm(`Delete ${item.name}? This cannot be undone.`)) {
      run(`/items/${item._id}`, { method: 'DELETE' });
    }
  }

  return (
    <>
      <header>
        <h1>LabLend</h1>
        <p>Who has what, and when it is due back.</p>
      </header>
      {error && (
        <p className="error" role="alert">
          {error} <button onClick={load}>Refresh</button>
        </p>
      )}
      {!items && !error && <p className="empty">Loading…</p>}
      {items && (
        <main>
          <Inventory
            items={items}
            onAdd={() => setDialog({ type: 'item' })}
            onEdit={(item) => setDialog({ type: 'item', item })}
            onLend={(item) => setDialog({ type: 'lend', item })}
            onDelete={deleteItem}
          />
          <Loans
            loans={loans}
            status={status}
            onStatusChange={setStatus}
            onLoadMore={status === 'returned' && nextPage ? loadMore : null}
            loadingMore={loadingMore}
            onReturn={(loan) => run(`/loans/${loan._id}/return`, { method: 'POST' })}
          />
        </main>
      )}
      {dialog?.type === 'item' && (
        <FormDialog
          title={dialog.item ? 'Edit item' : 'Add item'}
          submitLabel="Save"
          onSubmit={saveItem}
          onClose={closeDialog}
        >
          <label>
            Name
            <input name="name" required maxLength={80} defaultValue={dialog.item?.name} />
          </label>
          <label>
            Quantity
            <input
              name="total"
              type="number"
              required
              min={Math.max(1, dialog.item?.onLoan ?? 1)}
              defaultValue={dialog.item?.total ?? 1}
            />
          </label>
        </FormDialog>
      )}
      {dialog?.type === 'lend' && (
        <FormDialog
          title={`Lend ${dialog.item.name}`}
          submitLabel="Lend"
          onSubmit={lend}
          onClose={closeDialog}
        >
          <label>
            Borrower name
            <input name="borrowerName" required maxLength={80} />
          </label>
          <label>
            Borrower email
            <input name="borrowerEmail" type="email" required maxLength={254} />
          </label>
          <label>
            Due date
            <input name="dueDate" type="date" required min={new Date().toLocaleDateString('en-CA')} />
          </label>
        </FormDialog>
      )}
    </>
  );
}
