import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import app from '../src/app.js';
import Item from '../src/models/Item.js';
import Loan, { today } from '../src/models/Loan.js';

const uri = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27017/lablend_test';
let server;
let base;

before(async () => {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  // These tests wipe the database, so refuse to run against anything not named as a test one.
  assert.match(mongoose.connection.name, /_test$/);
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await Item.createIndexes();
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
});

async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}

const addItem = async (total = 1, name = 'Oscilloscope') =>
  (await call('POST', '/items', { name, total })).body;

const loanFor = (item, changes) => ({
  item: item._id,
  borrowerName: 'Asha',
  borrowerEmail: 'asha@example.com',
  dueDate: today(),
  ...changes,
});

test('lend and return keep the count and the history right', async () => {
  const item = await addItem(2);
  const lent = await call('POST', '/loans', loanFor(item));
  assert.equal(lent.status, 201);
  assert.equal(lent.body.itemName, 'Oscilloscope');
  assert.equal((await Item.findById(item._id)).onLoan, 1);

  assert.equal((await call('POST', `/loans/${lent.body._id}/return`)).status, 200);
  assert.equal((await call('POST', `/loans/${lent.body._id}/return`)).status, 409);
  assert.equal((await Item.findById(item._id)).onLoan, 0);
  assert.equal((await call('GET', '/loans')).body.length, 0);
  assert.equal((await call('GET', '/loans?status=returned')).body.length, 1);
});

test('ten people asking at once for three units get exactly three', async () => {
  const item = await addItem(3);
  const results = await Promise.all(
    Array.from({ length: 10 }, () => call('POST', '/loans', loanFor(item))),
  );
  assert.equal(results.filter((r) => r.status === 201).length, 3);
  assert.equal(results.filter((r) => r.status === 409).length, 7);
  assert.equal(await Loan.countDocuments(), 3);
});

test('a loan that fails to save gives the unit back', async (t) => {
  const item = await addItem();
  t.mock.method(console, 'error', () => {});
  t.mock.method(Loan.prototype, 'save', async () => {
    throw new Error('disk full');
  });
  const res = await call('POST', '/loans', loanFor(item));
  assert.equal(res.status, 500);
  assert.doesNotMatch(res.body.error, /disk full/);
  assert.equal((await Item.findById(item._id)).onLoan, 0);
});

test('an item on loan cannot be deleted or shrunk below what is out', async () => {
  const item = await addItem(3);
  const { body: loan } = await call('POST', '/loans', loanFor(item));
  await call('POST', '/loans', loanFor(item));

  assert.equal((await call('DELETE', `/items/${item._id}`)).status, 409);
  assert.equal((await call('PUT', `/items/${item._id}`, { name: 'Scope', total: 1 })).status, 409);
  const edited = await call('PUT', `/items/${item._id}`, { name: 'Scope', total: 2 });
  assert.equal(edited.body.name, 'Scope');
  assert.equal(edited.body.total, 2);
  assert.equal(edited.body.onLoan, 2);

  await call('POST', `/loans/${loan._id}/return`);
  assert.equal((await call('DELETE', `/items/${item._id}`)).status, 409);
});

test('an item with nothing on loan can be deleted', async () => {
  const item = await addItem();
  assert.equal((await call('DELETE', `/items/${item._id}`)).status, 204);
  assert.equal((await call('DELETE', `/items/${item._id}`)).status, 404);
});

test('renaming an item to a name already in use changes neither item', async () => {
  await addItem(1, 'Drill');
  const saw = await addItem(2, 'Saw');
  const original = await Item.find().sort('_id').lean();

  const res = await call('PUT', `/items/${saw._id}`, { name: 'Drill', total: 5 });
  assert.equal(res.status, 409);
  assert.match(res.body.error, /already exists/);
  assert.deepEqual(await Item.find().sort('_id').lean(), original);
});

test('overdue lists only late loans that are still out', async () => {
  const item = await addItem(5);
  await call('POST', '/loans', loanFor(item));
  // Written straight to MongoDB because the API rejects past due dates.
  const late = { ...loanFor(item, { dueDate: '2020-01-01' }), item: new mongoose.Types.ObjectId(item._id) };
  await Loan.collection.insertMany([
    { ...late, borrowerName: 'Late', returnedAt: null },
    { ...late, borrowerName: 'Late but returned', returnedAt: new Date() },
  ]);
  const { body } = await call('GET', '/loans?status=overdue');
  assert.deepEqual(body.map((l) => l.borrowerName), ['Late']);
  assert.equal(body[0].overdue, true);
  assert.equal((await call('GET', '/loans?status=active')).body.length, 2);
});

test('loans returned at the same moment are paged without repeats or gaps', async () => {
  const loan = { ...loanFor({ _id: new mongoose.Types.ObjectId() }), returnedAt: new Date() };
  const { insertedIds } = await Loan.collection.insertMany(Array.from({ length: 201 }, () => ({ ...loan })));
  const newestFirst = Object.values(insertedIds).map(String).sort().reverse();
  const idsOn = async (query) =>
    (await call('GET', `/loans?status=returned${query}`)).body.map((l) => l._id);

  const first = await idsOn('&page=1');
  assert.equal(first.length, 200);
  assert.deepEqual([...first, ...(await idsOn('&page=2'))], newestFirst);
  assert.deepEqual(await idsOn(''), first);
  assert.deepEqual(await idsOn('&page=3'), []);
});

test('a bad page is rejected with a readable message', async () => {
  for (const page of ['', '0', '-1', '1.5', 'abc', '9'.repeat(20), '1&page=2']) {
    const res = await call('GET', `/loans?status=returned&page=${page}`);
    assert.equal(res.status, 400, page);
    assert.match(res.body.error, /Page must be a whole number/);
  }
});

test('bad item input is rejected with a readable message', async () => {
  await addItem(1, 'Drill');
  const cases = [
    [undefined, 400, /Name is required/],
    [{ name: '  ', total: 1 }, 400, /Name is required/],
    [{ name: 'Saw', total: 0 }, 400, /at least 1/],
    [{ name: 'Saw', total: 1.5 }, 400, /whole number/],
    [{ name: 'Saw', total: 'many' }, 400, /total is not valid/],
    [{ name: { $gt: '' }, total: 1 }, 400, /name is not valid/],
    [{ name: 'DRILL', total: 1 }, 409, /already exists/],
  ];
  for (const [input, status, message] of cases) {
    const res = await call('POST', '/items', input);
    assert.equal(res.status, status, JSON.stringify(input));
    assert.match(res.body.error, message);
  }
});

test('bad loan input is rejected and claims nothing', async () => {
  const item = await addItem();
  const cases = [
    [{ borrowerName: '' }, 400, /Borrower name is required/],
    [{ borrowerEmail: 'nope' }, 400, /email is not valid/],
    [{ dueDate: '2020-01-01' }, 400, /in the past/],
    [{ dueDate: '2999-02-30' }, 400, /real date/],
    [{ item: 'abc' }, 400, /item is not valid/],
    [{ item: String(new mongoose.Types.ObjectId()) }, 404, /not found/],
  ];
  for (const [changes, status, message] of cases) {
    const res = await call('POST', '/loans', loanFor(item, changes));
    assert.equal(res.status, status, JSON.stringify(changes));
    assert.match(res.body.error, message);
  }
  assert.equal((await Item.findById(item._id)).onLoan, 0);
});

test('bad ids, statuses, routes and JSON get a 4xx, not a crash', async () => {
  assert.equal((await call('DELETE', '/items/abc')).status, 400);
  assert.equal((await call('GET', '/loans?status=constructor')).status, 400);
  assert.equal((await call('GET', '/nope')).status, 404);
  const res = await fetch(`${base}/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{broken',
  });
  assert.equal(res.status, 400);
});
