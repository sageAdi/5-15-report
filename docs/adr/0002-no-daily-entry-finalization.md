# Daily entries have no draft/finalized status

Daily entries used to carry a `draft` / `finalized` status, with a Finalize button in Daily Entry. Report and Zoho Timesheet Draft generation never filtered on it, so finalizing had no effect beyond a badge. We removed the status: entries are simply saved, edited or deleted. The single commit point is approving the weekly report, where the user reviews and edits the generated text before the Outlook draft is created.

Consequence: a half-written entry in the report week is included in generation. The weekly review step is where that gets caught.
