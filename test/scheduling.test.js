import { test } from "node:test";
import assert from "node:assert/strict";
import { businessToday, addDays, earliestBookableDate, isDateBookable, slotId, validateBooking, escapeHtml, matchesSearch, TIME_SLOTS } from "../js/scheduling.js";

const NOW = new Date("2026-12-28T18:00:00Z"); // noon in Texas
const booking = { service: "Wound Care", date: "2027-01-04", time: "10:00 AM", firstName: "Test", lastName: "Patient",
    email: "test@example.com", phone: "555-0100", address: "1 Test St", notes: "" };

test("today follows the business's time zone, not UTC", () => {
    assert.equal(businessToday(new Date("2026-12-29T02:00:00Z")), "2026-12-28"); // 8 PM in Texas
});
test("adding days crosses months, years and leap days", () => {
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});
test("the booking buffer is two days", () => {
    assert.equal(earliestBookableDate(NOW), "2026-12-30");
    assert.equal(isDateBookable("2026-12-29", new Set(), NOW), false);
    assert.equal(isDateBookable("2026-12-30", new Set(), NOW), true);
});
test("dates blocked by staff are not bookable", () => {
    assert.equal(isDateBookable("2027-01-04", new Set(["2027-01-04"]), NOW), false);
});
test("every time slot gets its own id", () => {
    assert.equal(slotId("2027-01-04", "08:30 AM"), "2027-01-04_0830AM");
    assert.equal(new Set(TIME_SLOTS.map(t => slotId("2027-01-04", t))).size, TIME_SLOTS.length);
});
test("a complete booking is valid", () => assert.deepEqual(validateBooking(booking, new Set(), NOW), []));
test("bad bookings are explained", () => {
    assert.deepEqual(validateBooking({ ...booking, firstName: "  " }, new Set(), NOW), ["firstName is required"]);
    assert.deepEqual(validateBooking({ ...booking, email: "nope" }, new Set(), NOW), ["email is not valid"]);
    assert.deepEqual(validateBooking({ ...booking, time: "3 AM" }, new Set(), NOW), ["time is not an available slot"]);
    assert.deepEqual(validateBooking({ ...booking, date: "2026-12-01" }, new Set(), NOW), ["date is not available"]);
});
test("visitor text cannot inject HTML", () => {
    assert.equal(escapeHtml(`<img src=x onerror="a('b')">`), "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;");
    assert.equal(escapeHtml(undefined), "");
});
test("search matches name, service and date, ignoring case", () => {
    assert.ok(matchesSearch(booking, "test pat") && matchesSearch(booking, "WOUND") && matchesSearch(booking, "2027-01"));
    assert.ok(!matchesSearch(booking, "someone else"));
});
