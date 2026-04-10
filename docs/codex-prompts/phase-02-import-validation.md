# Phase 02: Import and Validation

Implement Excel/CSV import for entrants.

Requirements:
- support `.csv`, `.xlsx`, and `.xls`
- parse the first sheet for spreadsheet uploads
- validate rows with Zod
- show a preview before applying rows
- flag duplicates and invalid rows
- keep invalid rows out of the live entrant list

Template columns:
- `fullName`
- `ticketNumber`
- `phone`
- `email`
- `present`
- `eligible`
- `notes`
- `tags`

Done when:
- a user can upload a file
- preview rows show valid vs invalid state
- only valid rows are added to the event
