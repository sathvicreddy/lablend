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
- Lending and returning each update the item count and the loan separately. A server crash between the two would leave the count one too high, so a unit looks unavailable when it is free. A MongoDB transaction would fix this but needs a replica set.
- "Today" is the server's date, so the server should run in the lab's time zone.
- The React interface was checked by hand. It has no automated tests.

## AI development experience

I used two AI tools:

- **Claude Code** built the first version of the app and its tests, and helped me review Code0's work.
- **Code0** (the CodeZero VS Code extension) was used for the three tasks below: understanding the code, testing and building a feature.

### Code0 task 1: Understanding the lending flow

- **What I asked Code0 to do:** Explain step by step what happens when two people try to borrow the last unit at the same time.
- **How it helped:** It traced the request through `loans.js` and showed that checking for a free unit and taking it happen in one atomic MongoDB update, so the second person gets a 409. It also pointed out that a server crash between claiming a unit and saving the loan leaves the count one too high.
- **How it was verified:** The explanation was compared with the source using Claude Code. Removing the `$expr` condition made the ten simultaneous requests test fail, and restoring it made the test pass.
- **Outcome:** No code change was needed. The crash case was missing from the known limitations, so it was added.

### Code0 task 2: Testing duplicate names

- **What I asked Code0 to do:** Write a test showing that renaming an item to a name already in use returns 409 and changes neither item.
- **How it helped:** It wrote the test and also changed the quantity in the same request, so a partly saved edit would be caught.
- **How it was verified:** I ran the full test suite. With Claude Code, the unique index was then removed from `Item.js`, which made the new test fail, and restored.
- **Outcome:** The API already behaved correctly, and this rule is now covered by a test.

### Code0 task 3: Paging through returned loans

- **What I asked Code0 to do:** Replace the fixed limit of 200 returned loans with paging and a "Load more" button, with validation and tests.
- **How it helped:** It wrote a plan for approval, then changed the API, the React interface and the tests. It ordered loans returned at the same moment by id, so none are repeated or skipped between pages.
- **How it was verified:** Reviewing the change with Claude Code showed that two agreed points were missing. The button was not disabled while loading, and clicking it during a reload could skip a page. I sent both back to Code0, which fixed them. The button was then tested in a browser with 450 sample loans, including a double click and switching tabs while a page was loading.
- **Outcome:** Older returned loans can now be reached, and all 12 tests pass.
