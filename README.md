# LabLend

An equipment lending tracker for a college lab, club or small team, built with the MERN stack.

Shared equipment usually gets tracked in a notebook or a chat group. Nobody is sure who has the oscilloscope, late returns go unnoticed, and two people get promised the last unit. LabLend keeps one list of equipment and loans, shows what is overdue, and never lends more units than exist.

![Equipment on the left, loans on the right, with one loan overdue](docs/dashboard.jpg)

## Features

- Add, edit, delete and search equipment, each with a quantity.
- Lend a unit to a person with a due date, and mark it returned.
- See loans that are out, overdue or returned.
- Lending is refused when no unit is free, even if several people ask at the same moment.
- An item on loan cannot be deleted, and its quantity cannot drop below the number on loan.
- Forms keep what you typed and explain the problem when something is wrong.

![The add item form rejecting a duplicate name](docs/validation.jpg)

## Technologies

- **MongoDB** with Mongoose
- **Express.js** 5 on **Node.js**
- **React** 19 with Vite
- Node's built-in test runner

## Architecture

```
React (client/)  --/api-->  Express (server/)  -->  MongoDB
```

```
client/src/
  App.jsx          state, data loading and the dialogs
  Inventory.jsx    equipment list and search
  Loans.jsx        loan list and its three views
  FormDialog.jsx   shared modal form with error display
  api.js           the one place that calls the API
server/src/
  index.js         connects to MongoDB and starts the server
  app.js           Express app and routes
  errors.js        turns every error into a status code and message
  models/          Item and Loan schemas, including validation
  routes/          items and loans endpoints
server/test/       API tests
```

**How the last unit is protected.** Each item stores `total` and `onLoan`. Lending runs one MongoDB update that matches the item only if `onLoan < total` and adds 1 in the same step. MongoDB applies updates to a document one at a time, so two requests cannot both take the last unit. Checking first and updating afterwards would leave a gap between the two steps.

### API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/items` | List equipment |
| POST | `/api/items` | Add an item: `name`, `total` |
| PUT | `/api/items/:id` | Change `name` and `total` |
| DELETE | `/api/items/:id` | Delete an item with nothing on loan |
| GET | `/api/loans?status=` | List `active` (default), `overdue` or `returned` loans. `returned` comes newest first, 200 at a time: add `&page=2` for older ones |
| POST | `/api/loans` | Lend: `item`, `borrowerName`, `borrowerEmail`, `dueDate` (YYYY-MM-DD) |
| POST | `/api/loans/:id/return` | Mark a loan returned |

Errors look like `{ "error": "message" }`: 400 for bad input, 404 for not found, 409 when a rule blocks the action.

## Setup

You need Node.js 22.12 or newer and MongoDB running locally (or a MongoDB Atlas connection string).

```
npm install
```

The defaults work with a local MongoDB. To change the port or database, copy `server/.env.example` to `server/.env` and edit it. If you change the port, update the proxy in `client/vite.config.js` too.

## Run

Use two terminals:

```
npm run dev:server
```

```
npm run dev:client
```

Then open http://localhost:5173.

## Tests

```
npm test
```

The tests call the real API against a separate `lablend_test` database, which is wiped on every run. They cover lending and returning, ten simultaneous requests for three units, a failed save giving the unit back, the delete and quantity rules, overdue loans, paging through returned loans, and invalid input.

## Known limitations

- There is no login, so the API only accepts connections from the same machine.
- Returning an item updates the loan and then the item count. A server crash between the two would leave the count one too high. A MongoDB transaction would fix this but needs a replica set.
- "Today" is the server's date, so the server should run in the lab's time zone.
- The React interface was checked by hand. It has no automated tests.

## AI development experience

The first version of this project was built with Claude Code.

<!-- TODO before submitting: replace this section's entries with what you really did in Code0. Add 3 to 5. -->

### Code0 task 1: TODO

- **What I asked Code0 to do:** TODO
- **How it helped:** TODO
- **What I checked myself:** TODO
- **Outcome:** TODO
