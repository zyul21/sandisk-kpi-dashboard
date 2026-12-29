# How the code is organised

The code is grouped by business area, using a simple form of Domain-Driven Design (DDD).

| Folder | What it covers |
| --- | --- |
| `product-tracking/` | Products sent to customers: where they are, their dates, condition, alerts and KPIs. This is the main part. |
| `production-yield/` | Factory production: batches, yield, blocked finished goods and AI insights. |
| `reports/` | PDF and Excel reports, and report schedules. |
| `users/` | Users, the three roles and what each role can do. |
| `shared/` | Small helpers used everywhere, such as dates and the steps of an alert. |
| `app/` | The menu, the top bar and `App.tsx`, which puts the pages together. |

## Inside an area

| Part | What it does |
| --- | --- |
| `domain/` | The business rules. No React, no files, no screens. |
| `import/` | Reads an uploaded file and passes each row to the rules. |
| `ui/` | The screens. They show data and the reason when a change is refused. |
| `use….ts` | Holds the data and connects the screens to the rules. The database will be connected here. |

## Which area can use which

- `shared` uses no other area.
- `users` uses `shared`.
- `product-tracking` and `production-yield` use `shared` and `users`, but not each other.
- `reports` uses all of the areas above.
- `app` uses everything. Nothing uses `app`.

## One way to change a product

Every change goes through one of two functions in `product-tracking/domain/product.ts`:

- `registerProduct` adds a new product.
- `recordUpdate` adds an update to a product's history.

They return the new data, or the reason why the change was refused. The web form and the Excel
upload already use them. The mobile app and the AI must use them too, with `source` set to
`'Mobile'` or `'AI'`, so that every source follows the same rules.

## Words we use

| Word | Meaning |
| --- | --- |
| Product | One box with its own product ID. `quantity` is the number of units inside. |
| Shipment | Products sent together. They have the same shipment number. |
| Place (`TrackingLocation`) | A plant that sends products, or a destination that receives them. |
| Location | Where the product is now, written as text. |
| Status | Packed, In Transit or Delivered. In a file, the dates decide it. |
| Condition | Good, Damaged or Missing. |
| Normal days | How many days a delivery to a destination should take. |
| Late | The delivery took, or is taking, more than the normal days. Missing products are not counted. |
| Alert | Opens when a product becomes Damaged or Missing. It goes from open, to acknowledged, to closed. Closing it needs a note. |
