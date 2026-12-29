// Scheduling rules with no database or page code, so they can be unit tested.

export const TIME_SLOTS = ["08:30 AM", "10:00 AM", "11:30 AM", "01:00 PM", "02:30 PM", "04:00 PM", "05:30 PM"];
export const LEAD_DAYS = 2;
export const BUSINESS_TIME_ZONE = "America/Chicago";

/** Today's date as YYYY-MM-DD where the business is, whatever the visitor's own time zone. */
export function businessToday(now = new Date()) {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: BUSINESS_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit"
    }).format(now);
}

export function addDays(dateStr, days) {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function earliestBookableDate(now = new Date()) {
    return addDays(businessToday(now), LEAD_DAYS);
}

export function isDateBookable(dateStr, blockedDates, now = new Date()) {
    return dateStr >= earliestBookableDate(now) && !blockedDates.has(dateStr);
}

/** One fixed id per appointment slot. Two bookings for the same slot collide on this id. */
export function slotId(date, time) {
    return `${date}_${time.replace(/[: ]/g, "")}`;
}

/** Returns a list of problems; an empty list means the booking is valid. */
export function validateBooking(b, blockedDates = new Set(), now = new Date()) {
    const problems = [];
    for (const field of ["service", "firstName", "lastName", "email", "phone", "address"]) {
        if (!String(b[field] ?? "").trim()) problems.push(`${field} is required`);
    }
    if (b.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) problems.push("email is not valid");
    if (!TIME_SLOTS.includes(b.time)) problems.push("time is not an available slot");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date ?? "")) problems.push("date is required");
    else if (!isDateBookable(b.date, blockedDates, now)) problems.push("date is not available");
    if (String(b.notes ?? "").length > 2000) problems.push("notes are too long");
    return problems;
}

/** Makes text typed by a visitor safe to place inside HTML. */
export function escapeHtml(value) {
    const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return String(value ?? "").replace(/[&<>"']/g, c => map[c]);
}

export function matchesSearch(booking, text) {
    const q = text.trim().toLowerCase();
    if (!q) return true;
    return [`${booking.firstName} ${booking.lastName}`, booking.service, booking.email, booking.phone, booking.date]
        .some(v => String(v ?? "").toLowerCase().includes(q));
}
