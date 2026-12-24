import { useState } from 'react';

export default function Inventory({ items, onAdd, onLend, onEdit, onDelete }) {
  const [search, setSearch] = useState('');
  const shown = items.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <section aria-labelledby="inventory-title">
      <div className="section-head">
        <h2 id="inventory-title">Equipment</h2>
        <button className="primary" onClick={onAdd}>Add item</button>
      </div>
      <input
        type="search"
        aria-label="Search equipment"
        placeholder="Search equipment"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {shown.length === 0 ? (
        <p className="empty">
          {items.length === 0 ? 'No equipment yet. Add your first item.' : 'No equipment matches that search.'}
        </p>
      ) : (
        <ul className="rows">
          {shown.map((item) => {
            const free = item.total - item.onLoan;
            return (
              <li key={item._id}>
                <div>
                  <strong>{item.name}</strong>
                  <span className={free === 0 ? 'late' : 'muted'}>
                    {free === 0 ? 'None' : free} of {item.total} available
                  </span>
                </div>
                <div className="actions">
                  <button disabled={free === 0} aria-label={`Lend ${item.name}`} onClick={() => onLend(item)}>Lend</button>
                  <button aria-label={`Edit ${item.name}`} onClick={() => onEdit(item)}>Edit</button>
                  <button aria-label={`Delete ${item.name}`} onClick={() => onDelete(item)}>Delete</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
