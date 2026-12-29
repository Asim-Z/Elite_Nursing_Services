// Database operations. `fs` is the Firestore module, passed in so the same code
// runs in the browser (CDN build) and in the tests (npm build).
import { slotId } from "./scheduling.js";

export class SlotTakenError extends Error {
    constructor() {
        super("Sorry, that time was just booked. Please choose another slot.");
        this.name = "SlotTakenError";
    }
}

/**
 * Reserves the slot and saves the booking in one transaction. If two people submit
 * the same slot at once, one succeeds and the other gets SlotTakenError.
 *
 * `slots` is public and holds no personal details. `bookings` is readable by staff only.
 */
export async function createBooking(fs, db, details) {
    const id = slotId(details.date, details.time);
    const slotRef = fs.doc(db, "slots", id);
    const bookingRef = fs.doc(fs.collection(db, "bookings"));
    await fs.runTransaction(db, async tx => {
        if ((await tx.get(slotRef)).exists()) throw new SlotTakenError();
        tx.set(slotRef, { date: details.date, time: details.time, bookingId: bookingRef.id });
        tx.set(bookingRef, { ...details, slotId: id, status: "active", seen: false, createdAt: new Date().toISOString() });
    }).catch(async err => {
        // If the other person's booking lands mid-transaction, the rules reject this one.
        if (err.code === "permission-denied" && (await fs.getDoc(slotRef)).exists()) throw new SlotTakenError();
        throw err;
    });
    return bookingRef.id;
}

export async function takenTimes(fs, db, date) {
    const snap = await fs.getDocs(fs.query(fs.collection(db, "slots"), fs.where("date", "==", date)));
    return snap.docs.map(d => d.data().time);
}

/** Staff only: keeps the record, marks it cancelled and reopens the slot, all or nothing. */
export async function cancelBooking(fs, db, booking) {
    const slotRef = fs.doc(db, "slots", slotId(booking.date, booking.time));
    await fs.runTransaction(db, async tx => {
        const slot = await tx.get(slotRef);
        if (slot.exists() && slot.data().bookingId === booking.id) tx.delete(slotRef);
        tx.update(fs.doc(db, "bookings", booking.id), { status: "cancelled", seen: true });
    });
}

/** Staff only: gives bookings made before `slots` existed a slot, so those times stay taken. */
export async function backfillSlots(fs, db, bookings, today) {
    const upcoming = bookings.filter(b => b.date >= today && b.time && b.status !== "cancelled");
    if (upcoming.length === 0) return 0;
    const have = new Set((await fs.getDocs(fs.collection(db, "slots"))).docs.map(d => d.id));
    const batch = fs.writeBatch(db);
    let added = 0;
    for (const b of upcoming) {
        const id = slotId(b.date, b.time);
        if (have.has(id)) continue;
        have.add(id);
        batch.set(fs.doc(db, "slots", id), { date: b.date, time: b.time, bookingId: b.id });
        added++;
    }
    if (added) await batch.commit();
    return added;
}
