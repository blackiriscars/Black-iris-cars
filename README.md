# Black Iris Cars

The homepage and fleet share translations, currency conversion and booking links in data.js. Public availability is independent of private bookings.

## App reminders

Firebase holds the admin records. The admin panel syncs a limited schedule to Cloudflare. The fleet-reminders workflow periodically refreshes that schedule from Firebase using GitHub identity. Its file path is checked by the Worker.

The iris-phone-reminders Worker checks every five minutes and sends Web Push to one confirmed Black Iris device. Keep the existing ALERTS binding and IRIS_VAPID secret when deploying phone-worker.mjs and webpush-lib.mjs. Publishing the website alone does not deploy the Worker.

A successful push is recorded per reminder stage. Temporary failures can retry while due. An expired subscription or pause stops delivery. Reconnect from Phone alerts in the Home Screen app by sending and confirming a test.

Run node --test *.test.js *.test.mjs with Node 24. Tests use simulated services and never contact a phone.
