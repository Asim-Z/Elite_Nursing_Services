// Runs against the Firestore emulator with the real firestore.rules.
import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as fs from "firebase/firestore";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { createBooking, cancelBooking, takenTimes, backfillSlots, SlotTakenError } from "../js/bookings.js";
import { addDays, businessToday, slotId } from "../js/scheduling.js";

const DATE = addDays(businessToday(), 10);
const details = { service: "Wound Care", date: DATE, time: "10:00 AM", firstName: "Test", lastName: "Patient",
    email: "test@example.com", phone: "555-0100", address: "1 Test St", notes: "" };
let env, visitor, visitor2, staff, stranger;

before(async () => {
    fs.setLogLevel("silent");
    env = await initializeTestEnvironment({ projectId: "demo-elite-nursing", firestore: { rules: readFileSync("firestore.rules", "utf8") } });
});
beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(c => fs.setDoc(fs.doc(c.firestore(), "staff/nurse1"), { name: "Nurse" }));
    visitor = env.unauthenticatedContext().firestore();
    visitor2 = env.unauthenticatedContext().firestore();
    staff = env.authenticatedContext("nurse1").firestore();
    stranger = env.authenticatedContext("stranger").firestore();
});
after(() => env.cleanup());

test("a visitor can book, and the slot shows as taken", async () => {
    await createBooking(fs, visitor, details);
    assert.deepEqual(await takenTimes(fs, visitor2, DATE), ["10:00 AM"]);
});
test("a taken slot is refused", async () => {
    await createBooking(fs, visitor, details);
    await assert.rejects(createBooking(fs, visitor2, details), SlotTakenError);
});
test("ten simultaneous requests for one slot make exactly one booking", async () => {
    const results = await Promise.allSettled(Array.from({ length: 10 }, () =>
        createBooking(fs, env.unauthenticatedContext().firestore(), details)));
    assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
    for (const r of results.filter(r => r.status === "rejected")) assert.ok(r.reason instanceof SlotTakenError, String(r.reason));
    assert.equal((await fs.getDocs(fs.collection(staff, "bookings"))).size, 1);
});
test("only staff can read patient details", async () => {
    const id = await createBooking(fs, visitor, details);
    for (const db of [visitor, stranger]) {
        await assertFails(fs.getDoc(fs.doc(db, "bookings", id)));
        await assertFails(fs.getDocs(fs.collection(db, "bookings")));
    }
    await assertSucceeds(fs.getDocs(fs.query(fs.collection(staff, "bookings"), fs.orderBy("createdAt", "desc"))));
});
test("public slots contain no patient details", async () => {
    await createBooking(fs, visitor, details);
    const slot = await fs.getDoc(fs.doc(visitor, "slots", slotId(DATE, "10:00 AM")));
    assert.deepEqual(Object.keys(slot.data()).sort(), ["bookingId", "date", "time"]);
});
test("visitors cannot change bookings, slots, availability or staff", async () => {
    const id = await createBooking(fs, visitor, details);
    for (const db of [visitor, stranger]) {
        await assertFails(fs.updateDoc(fs.doc(db, "bookings", id), { seen: true }));
        await assertFails(fs.deleteDoc(fs.doc(db, "slots", slotId(DATE, "10:00 AM"))));
        await assertFails(fs.setDoc(fs.doc(db, "unavailability", DATE), { blocked: true }));
    }
    await assertFails(fs.setDoc(fs.doc(stranger, "staff/stranger"), { name: "me" }));
    await assertFails(fs.setDoc(fs.doc(staff, "staff/friend"), { name: "friend" }));
});
test("the database refuses bookings that skip the website's checks", async () => {
    const attempts = [{ date: "2020-01-01" }, { time: "03:00 AM" }, { firstName: "" }, { notes: "x".repeat(2001) }, { role: "admin" }];
    for (const bad of attempts) await assertFails(createBooking(fs, visitor, { ...details, ...bad }));
    await assertFails(fs.setDoc(fs.doc(visitor, "slots", slotId(DATE, "10:00 AM")), { date: DATE, time: "10:00 AM", bookingId: "none" }));
    await assertFails(fs.addDoc(fs.collection(visitor, "bookings"),
        { ...details, slotId: slotId(DATE, details.time), status: "active", seen: false, createdAt: "now" }));
});
test("a date blocked by staff cannot be booked", async () => {
    await assertSucceeds(fs.setDoc(fs.doc(staff, "unavailability", DATE), { blocked: true }));
    await assertFails(createBooking(fs, visitor, details));
});
test("cancelling keeps the record and reopens the slot", async () => {
    const id = await createBooking(fs, visitor, details);
    await cancelBooking(fs, staff, { id, ...details });
    assert.equal((await fs.getDoc(fs.doc(staff, "bookings", id))).data().status, "cancelled");
    assert.deepEqual(await takenTimes(fs, visitor, DATE), []);
    await createBooking(fs, visitor2, details);
});
test("older bookings get slots, once, so their times stay taken", async () => {
    const old = [{ id: "old1", date: DATE, time: "10:00 AM" }, { id: "old2", date: "2020-01-01", time: "10:00 AM" }];
    assert.equal(await backfillSlots(fs, staff, old, businessToday()), 1);
    assert.equal(await backfillSlots(fs, staff, old, businessToday()), 0);
    await assert.rejects(createBooking(fs, visitor, details), SlotTakenError);
});
