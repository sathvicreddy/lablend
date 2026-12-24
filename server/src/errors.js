export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

// Turns every error into { error: "message" } with a fitting status code.
// Express recognises an error handler by its four arguments, so `next` must stay.
export function errorHandler(err, req, res, next) {
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) =>
      e.name === 'CastError' ? `${e.path} is not valid` : e.message,
    );
    return res.status(400).json({ error: messages.join('. ') });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'That id is not valid' });
  }
  // MongoDB's duplicate key error, raised by the unique index on item names.
  if (err.code === 11000) {
    return res.status(409).json({ error: 'An item with that name already exists' });
  }
  if (err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
}
