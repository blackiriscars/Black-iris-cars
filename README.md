# Black Iris Cars

The homepage and fleet share translations, currency conversion and booking links in data.js. Public availability is independent of private bookings.

## App reminders

Firebase holds the admin records. The admin panel syncs event IDs, times, types, vehicle labels, customer names, locations and task descriptions to Cloudflare. Lock screen previews may show these details. The 9 AM Morocco summary includes open maintenance up to ten calendar days ahead. Confirmed changes go straight to the phone Worker from the dashboard's existing listeners. The phone setting uses one document listener. The fleet-reminders workflow is manual only and runs a full repair if explicitly dispatched. Its file path is checked by the Worker. If a save reaches Firebase but the phone schedule cannot sync before the app closes, the last confirmed schedule remains in use until a connected dashboard syncs again.

The iris-phone-reminders Worker checks every five minutes and sends Web Push to one confirmed Black Iris device. Keep the existing ALERTS binding and IRIS_VAPID secret when deploying phone-worker.mjs and webpush-lib.mjs. Publishing the website alone does not deploy the Worker.

A successful push is recorded per reminder stage. Temporary failures can retry while due. An expired subscription or pause stops delivery. Reconnect from Phone alerts in the Home Screen app by sending and confirming a test.

Run node --test *.test.js *.test.mjs with Node 24. Tests use simulated services and never contact a phone.


## Public car list

Both public pages fetch https://iris-fleet.blackiris-gps.workers.dev/cars. They have no Firestore connection. A failed request retries once, then uses the last successful public list from the same browser for up to one hour if available. A first visit during an outage can show a loading error.

The admin publishes the public fields of its existing inventory snapshot to /publish after Firestore confirms it. Cloudflare checks the owner's Firebase ID token, limits the fields and checks the version before replacing the whole list. Keep authorization headers out of logs. If the network drops, the last published list stays available. A connected inventory tab retries failed publications, and opening Inventory compares the current saved cars against the published list again. Changes made outside the panel require a connected inventory tab to reach the public pages.

Deploy fleet.mjs separately as iris-fleet with the DB binding to D1 iris-public-fleet. Keep cron triggers empty. The published list has no automatic expiry. Existing admin tabs from the previous release can still call /sync after an edit, which reads the public Firestore collection once. The new admin does not use /sync. Initialize a new D1 database with the fleet table and a row at id 1 with a unique version and the current public list as a JSON array.

```sql
CREATE TABLE IF NOT EXISTS fleet(id INTEGER PRIMARY KEY, version TEXT, cars TEXT, active INTEGER DEFAULT 0);
```

## Dashboard reads

Bookings and tasks still load for the agenda, availability, history and phone reminders. Inventory, expenses and transfers subscribe once per session on first use. Vehicle comparison and removal need expenses. Finance waits for bookings, transfers and expenses before generating totals or enabling Excel.
