# Elite Nursing Services

Booking platform for a home healthcare business. Patients pick a service, date and time. Staff review bookings and manage availability from a private dashboard.

**Live site:** https://elite-nursing-services.vercel.app

## Features

- **Booking:** 7 services, 7 daily time slots, a 2-day booking buffer, and dates staff have blocked
- **No double-booking:** the slot and the booking are saved in one Firestore transaction, so when two people submit the same slot, only one succeeds
- **Staff dashboard:** sign-in with Firebase Authentication, search, filters, cancellations that reopen the slot, and an availability calendar
- **Private patient data:** only staff can read bookings. The public calendar reads a separate list of taken times with no personal details
- **Emails:** a staff alert and a patient confirmation through EmailJS

## How it works

| Path | What it does |
| --- | --- |
| `js/scheduling.js` | Scheduling rules and validation, with no database or page code |
| `js/bookings.js` | Transactions for booking and cancelling |
| `js/firebase.js` | Firebase connection. Uses local emulators on localhost |
| `firestore.rules` | Who can read and write what, enforced by the database |
| `test/` | Unit tests, and integration tests against the real rules |

Checks in the browser give quick feedback. The same limits are enforced again in `firestore.rules`, because anyone can bypass a browser.

## Run the tests

Needs Node 22+ and Java 21+.

```bash
npm install
npm test
```

GitHub Actions runs the same tests on every push.

## Known limits

- The database accepts booking requests from anyone, so a bot could fill the calendar. Firebase App Check would help.
- Emails are sent from the browser, so closing the page right after booking can stop them.
