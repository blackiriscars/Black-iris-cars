# Black Iris Cars

The homepage and fleet share translations, currency conversion and booking links in data.js. Public availability is independent of private bookings.

## App reminders

The Dell stores Admin records in PostgreSQL. Firebase authenticates the owner. Open Contracts and Facturation through Admin so both use the Dell. Cloudflare handles public signing and routing. The admin panel syncs event IDs, times, types, vehicle labels, customer names, locations and task descriptions to Cloudflare. Lock screen previews may show these details. The 9 AM Morocco summary includes open maintenance up to ten calendar days ahead. Confirmed changes go straight to the phone Worker from the dashboard's existing listeners. The phone setting uses one document listener. If a save reaches the Dell but the phone schedule cannot sync before the app closes, the last confirmed schedule remains in use until a connected dashboard syncs again.

The iris-phone-reminders Worker checks every five minutes and sends Web Push to one confirmed Black Iris device. Keep the existing ALERTS binding and IRIS_VAPID secret when deploying phone-worker.mjs and webpush-lib.mjs. Publishing the website alone does not deploy the Worker.

A successful push is recorded per reminder stage. Temporary failures can retry while due. An expired subscription or pause stops delivery. Reconnect from Phone alerts in the Home Screen app by sending and confirming a test.

Run node --test *.test.js *.test.mjs with Node 24. Tests use simulated services and never contact a phone.


## Public car list

Both public pages fetch https://iris-fleet.blackiris-gps.workers.dev/cars. They have no Firestore connection. A failed request retries once, then uses the last successful public list from the same browser for up to one hour if available. A first visit during an outage can show a loading error.

The admin publishes the public fields of its existing inventory snapshot to /publish after the Dell confirms it. Cloudflare checks the owner's Firebase ID token, limits the fields and checks the version before replacing the whole list. Keep authorization headers out of logs. If the network drops, the last published list stays available. A connected inventory tab retries failed publications, and opening Inventory compares the current saved cars against the published list again. Changes made outside the panel require a connected inventory tab to reach the public pages.

Deploy fleet.mjs separately as iris-fleet with the DB binding to D1 iris-public-fleet. Keep cron triggers empty. The published list has no automatic expiry. Existing admin tabs from the previous release can still call /sync after an edit, which reads the public Firestore collection once. The new admin does not use /sync. Initialize a new D1 database with the fleet table and a row at id 1 with a unique version and the current public list as a JSON array.

```sql
CREATE TABLE IF NOT EXISTS fleet(id INTEGER PRIMARY KEY, version TEXT, cars TEXT, active INTEGER DEFAULT 0);
```

## Dashboard reads

At login, the panel listens for bookings ending today or later, including today's earlier returns for Planning, and for unfinished tasks. It includes the alert window around midnight. The boundary is fixed per session. The panel checks task status coverage with two counts. Legacy tasks without status require the original full task query to avoid silently dropping an open reminder.

History, cross-date search, past planning, comparisons, report details, Excel and vehicle removal request the records they need. The two historical listeners are independent and reused. Planning or vehicle setup can also request booking history to reconstruct an original roster if no saved roster is available. Only live bookings and open tasks feed the phone schedule.

## All-time finance

Finance opens with the seven existing totals. Show details, payment filters, other dates and Excel load the full booking, expense and transfer report. Completed maintenance is separate and does not count as an office expense.

The first All Time view reads the three financial collections once and saves a private summary at `admin_settings/{uid}/finance/allTime`. It contains totals, counts, schema, time zone, revision and a server timestamp. It contains no client data. Subsequent sessions listen to one summary document and verify three counts and two booking timestamps using aggregation queries. Financial writes update their source and summary in the same transaction. A concurrent change prevents an older full calculation from replacing new totals.

Use the current admin version for all edits. Count and timestamp checks detect many legacy changes but cannot detect every out-of-band change such as an expense amount edited directly in PostgreSQL. If restoring or editing data outside the app, invalidate the derived summary by clearing its schema field. The next connected Finance view will rebuild it. A device in another time zone can use the detailed calculation for local rental-day accuracy.

### Admin styles

Admin ships compiled utilities so phones can open it without running the Tailwind compiler. After adding utility classes, run this from the repository root and bump the CSS version in admin.html. Keep the license header.

```sh
printf '@tailwind base; @tailwind components; @tailwind utilities;' | npx --yes tailwindcss@3.4.17 -i - --content './admin.html,./admin-tools.js,./access.mjs,./phone.mjs' --minify
```

Replace the generated CSS after the license header in admin-base.css with the output.
