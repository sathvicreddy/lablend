import { Router } from 'express';
import Item from '../models/Item.js';
import { httpError } from '../errors.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json(await Item.find().sort('name').collation({ locale: 'en' }));
});

router.post('/', async (req, res) => {
  const { name, total } = req.body ?? {};
  res.status(201).json(await Item.create({ name, total }));
});

router.put('/:id', async (req, res) => {
  const { name, total } = req.body ?? {};
  const input = new Item({ name, total });
  await input.validate();

  // The onLoan condition stops the quantity dropping below what is already lent out.
  const item = await Item.findOneAndUpdate(
    { _id: req.params.id, onLoan: { $lte: input.total } },
    { name: input.name, total: input.total },
    { returnDocument: 'after' },
  );
  if (!item) {
    throw (await Item.exists({ _id: req.params.id }))
      ? httpError(409, 'Quantity cannot be lower than the number on loan')
      : httpError(404, 'Item not found');
  }
  res.json(item);
});

router.delete('/:id', async (req, res) => {
  const item = await Item.findOneAndDelete({ _id: req.params.id, onLoan: 0 });
  if (!item) {
    throw (await Item.exists({ _id: req.params.id }))
      ? httpError(409, 'This item is on loan. Take it back before deleting it')
      : httpError(404, 'Item not found');
  }
  res.status(204).end();
});

export default router;
