import { useEffect, useRef, useState } from 'react';

// A modal form. It stays open and shows the message if onSubmit fails, so nothing typed is lost.
export default function FormDialog({ title, submitLabel, onSubmit, onClose, children }) {
  const ref = useRef(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    ref.current.showModal();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setSaving(true);
    try {
      await onSubmit(values);
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="dialog-title">
      <form onSubmit={handleSubmit}>
        <h2 id="dialog-title">{title}</h2>
        {children}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={saving}>{submitLabel}</button>
        </div>
      </form>
    </dialog>
  );
}
