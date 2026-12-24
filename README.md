# PO Barcode Label Generator (React + Express + PostgreSQL/Neon)

Generates the Baker Hughes-style barcode label (BH Purchase Order No, Material No, Batch
Number, etc.) from a simple form, and saves/loads records from a PostgreSQL database (e.g. Neon).

- **Column A** (field name) is fixed in `frontend/src/fields.js`.
- **Column B** (the value) is whatever you type into the form.
- Barcodes render live using `JsBarcode` (Code128).
- Records are saved via a Node/Express API into PostgreSQL.
- Printing opens a clean pop-up window with just the label, so it works reliably across browsers.

## Project structure

```
po-barcode-mern/
├── backend/            Express + PostgreSQL API
│   ├── db.js            Postgres connection pool
│   ├── initSchema.js    Creates the labels table if it doesn't exist
│   ├── routes/labelRoutes.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
└── frontend/           React app
    ├── public/index.html
    ├── src/
    │   ├── components/LabelForm.js
    │   ├── components/LabelPreview.js
    │   ├── components/SavedLabels.js
    │   ├── fields.js
    │   ├── api.js
    │   ├── App.js
    │   ├── index.js
    │   └── styles.css
    └── package.json
```

## Prerequisites

- Node.js 18+
- A PostgreSQL database — this project is set up for [Neon](https://neon.tech) (free serverless
  Postgres), but any Postgres connection string works.

## 1. Backend setup

```bash
cd backend
npm install
cp .env.example .env
# edit .env and set DATABASE_URL to your Neon/Postgres connection string
npm run dev
```

The API starts on `http://localhost:5000`. On first run it automatically creates a `labels`
table if one doesn't already exist — no manual SQL needed.

It exposes:

| Method | Endpoint            | Description          |
|--------|----------------------|-----------------------|
| GET    | /api/labels          | List all saved labels |
| GET    | /api/labels/:id      | Get one label         |
| POST   | /api/labels          | Create a new label    |
| PUT    | /api/labels/:id      | Update a label        |
| DELETE | /api/labels/:id      | Delete a label        |

## 2. Frontend setup

In a second terminal:

```bash
cd frontend
npm install
npm start
```

This opens `http://localhost:3000`. The `"proxy"` setting in `frontend/package.json` forwards
`/api/...` calls to the backend on port 5000, so no extra config is needed in development.

## 3. Using the app

1. Fill in the form on the left (PO Number, Material No, Revision, Line No, Description, Batch,
   Standard, dates, Vendor Code, Compound Code, Quantity, Size, Country of Origin).
2. Watch the barcode label update live on the right.
3. Click **Save to Database** to store the record in PostgreSQL, or **Load** an existing one from
   the Saved Labels list to edit/reprint it.
4. Use **Print Label** (opens a clean print window) or **Download PNG** to get your output.

## Customizing dropdown values

Edit the `options` arrays in `frontend/src/fields.js` for Revision, BH Standard, Vendor Code,
Compound Code, and Country of Origin to match your real master data. These fields are
select-or-type (`<input list>` + `<datalist>`), so users can also type a new value that isn't
in the list yet.

## A note on your database credentials

Never commit your `.env` file or share your real `DATABASE_URL` (it contains your password).
If a connection string was ever pasted somewhere outside your own machine, rotate the password
in your Neon dashboard afterward.

## Deploying

- Backend: deploy `backend/` to any Node host (Render, Railway, Fly.io, etc.) and set
  `DATABASE_URL` as an environment variable there — pointing at your Neon database.
- Frontend: run `npm run build` inside `frontend/` and serve the resulting `build/` folder as a
  static site (Netlify, Vercel, or served directly by the Express backend).
