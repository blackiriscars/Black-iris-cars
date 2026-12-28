# Black Iris Cars

The homepage and fleet share translations, currency conversion and booking links in data.js. Public availability is independent of private bookings.

## App reminders

Firebase holds the admin records. The admin panel syncs event IDs, times, types, vehicle labels, customer names, locations and task descriptions to Cloudflare. Lock screen previews may show these details. The 9 AM Morocco summary includes open maintenance up to ten calendar days ahead. Confirmed changes go straight to the phone Worker from the dashboard's existing listeners. The phone setting uses one document listener. The fleet-reminders workflow is manual only and runs a full repair if explicitly dispatched. Its file path is checked by the Worker. If a save reaches Firebase but the phone schedule cannot sync before the app closes, the last confirmed schedule remains in use until a connected dashboard syncs again.

The iris-phone-reminders Worker checks every five minutes and sends Web Push to one confirmed Black Iris device. Keep the existing ALERTS binding and IRIS_VAPID secret when deploying phone-worker.mjs and webpush-lib.mjs. Publishing the website alone does not deploy the Worker.

A successful push is recorded per reminder stage. Temporary failures can retry while due. An expired subscription or pause stops delivery. Reconnect from Phone alerts in the Home Screen app by sending and confirming a test.

Run node --test *.test.js *.test.mjs with Node 24. Tests use simulated services and never contact a phone.


## Public car list

The two public pages ask https://iris-fleet.blackiris-gps.workers.dev/cars for listings. The Worker reads the public cars collection in sortOrder order, keeping only fields used by the public pages. It never receives bookings or finance records. The admin sends its Firebase ID token over HTTPS to authorize inventory refreshes. The Worker checks Google signatures, the project and the owner. Keep request headers out of logs.

An authenticated begin request before each edit makes visitors use the original Firestore query until the matching sync request has refreshed the copy. Concurrent edits use separate IDs. Cloudflare failures do not block Firebase saves. If both requests fail the copy can lag until the next successful scheduled refresh. Pages also fall back if the copy is more than 35 minutes old or unavailable.

Deploy fleet.mjs separately as iris-fleet with the DB binding to D1 iris-public-fleet. The schedule runs at minutes 14 and 44 each hour to repair missed updates, reading the public listings only. Each refresh reads one document per listing with a minimum of one. A successful refresh also clears abandoned edits older than two minutes.

```sql
CREATE TABLE IF NOT EXISTS fleet(id INTEGER PRIMARY KEY, version TEXT, cars TEXT, active INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS fleet_edits(edit TEXT PRIMARY KEY, started INTEGER NOT NULL);
```

## Dashboard reads

Bookings and tasks still load for the agenda, availability, history and phone reminders. Inventory, expenses and transfers subscribe once per session on first use. Vehicle comparison and removal need expenses. Finance waits for bookings, transfers and expenses before generating totals or enabling Excel.
