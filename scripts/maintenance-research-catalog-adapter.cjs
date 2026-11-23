'use strict';
// Read-only research adapter. Never returns service intervals or enables reminders.
function buildResearchCatalog(queue, calendarYear = new Date().getUTCFullYear()) {
  if (!Number.isSafeInteger(calendarYear) || calendarYear < 2025 || calendarYear > 9999) throw Error('invalid-calendar-year');
  const allowedYears = [calendarYear - 1, calendarYear];
  if (queue?.schema !== 'egypt-maintenance-research-work-queue/1' || !Array.isArray(queue.rows)) throw Error('invalid-research-queue');
  const seen = new Set();
  return queue.rows.filter(row => {
    if (!row?.id || seen.has(row.id)) throw Error('duplicate-or-missing-research-id');
    seen.add(row.id);
    return row.in_2025_2026_proven_scope === true && allowedYears.includes(row.model_year);
  }).map(row => {
    if (row.current_approved_for_reminders !== false) throw Error('unexpected-reminder-approval');
    return Object.freeze({
      id: row.id, make: row.make, model: row.model, modelYear: row.model_year,
      market: 'EG', listingUrl: row.official_egypt_listing_url || null,
      ownerReferenceUrl: row.owner_manual_or_portal_link || null,
      scheduleReferenceUrl: row.schedule_link || null,
      ownerReferenceStatus: row.owner_link_raw_status || null,
      scheduleReferenceStatus: row.schedule_link_raw_status || null,
      exactVariantMatched: false, approvedForReminders: false,
      status: 'research_only', nextAction: row.next_action || null
    });
  });
}
module.exports = { buildResearchCatalog };
