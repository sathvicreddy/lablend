import { Router } from 'express';
import Item from '../models/Item.js';
import Loan, { today } from '../models/Loan.js';
import { httpError } from '../errors.js';

const router = Router();

router.get('/', async (req, res) => {
  const { status = 'active' } = req.query;
  // shortcut: newest 200 returned loans only, add paging when someone needs older history.
  const queries = {
    active: () => Loan.find({ returnedAt: null }).sort('dueDate'),
    overdue: () => Loan.find({ returnedAt: null, dueDate: { $lt: today() } }).sort('dueDate'),
    returned: () => Loan.find({ returnedAt: { $ne: null } }).sort('-returnedAt').limit(200),
  };
  if (!Object.hasOwn(queries, status)) {
    throw httpError(400, 'Status must be active, overdue or returned');
  }
  res.json(await queries[status]());
});

router.post('/', async (req, res) => {
  const { item: itemId, borrowerName, borrowerEmail, dueDate } = req.body ?? {};
  const loan = new Loan({ item: itemId, borrowerName, borrowerEmail, dueDate });
  await loan.validate();

  // Check and claim in one step, so two requests can never both take the last unit.
  const item = await Item.findOneAndUpdate(
    { _id: loan.item, $expr: { $lt: ['$onLoan', '$total'] } },
    { $inc: { onLoan: 1 } },
  );
  if (!item) {
    throw (await Item.exists({ _id: loan.item }))
      ? httpError(409, 'Every unit of this item is already on loan')
      : httpError(404, 'Item not found');
  }

  loan.itemName = item.name;
  try {
    await loan.save();
  } catch (err) {
    await Item.updateOne({ _id: item._id }, { $inc: { onLoan: -1 } });
    throw err;
  }
  res.status(201).json(loan);
});

router.post('/:id/return', async (req, res) => {
  // Matching on returnedAt: null means a double click cannot give the unit back twice.
  const loan = await Loan.findOneAndUpdate(
    { _id: req.params.id, returnedAt: null },
    { returnedAt: new Date() },
    { returnDocument: 'after' },
  );
  if (!loan) {
    throw (await Loan.exists({ _id: req.params.id }))
      ? httpError(409, 'This loan was already returned')
      : httpError(404, 'Loan not found');
  }
  // shortcut: a crash right here leaves the count one too high, use a transaction once MongoDB runs as a replica set.
  await Item.updateOne({ _id: loan.item }, { $inc: { onLoan: -1 } });
  res.json(loan);
});

export default router;
