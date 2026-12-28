# Marketplace upgrades

The current React and Express portal includes application conversations, saved job alerts, recruiter shortlists and comparisons, candidate skill review, interview responses and calendar downloads, employer dashboards, hiring metrics, relevance sorting and job-result pagination. Candidates can adjust recommendation weights and optionally include saved and applied roles. Administrators can assign companies to employers and recruiters before they publish jobs.

## Existing MySQL databases

Back up the database before applying the additive migration. The migration creates tables and preserves existing records.

```bash
mysql < sql/06_marketplace_features.sql
mysql < sql/07_marketplace_matching.sql
mysql < sql/08_calendar_sync.sql
```

Fresh installations should run the schema, seed and migration in that order. Compose runs the migration when creating a new MySQL volume. Existing volumes still need the command above.

The second migration replaces the recommendation procedure to account for listing location, expiry and currencies. Apply it during a maintenance window if the portal is already serving traffic.

In the admin overview, assign an employer to a company first, then assign recruiters to the company. New job postings use the selected assignment. Existing sample postings are unchanged.

## Licensed job feeds

Use a feed you are authorized to import. The importer accepts a local JSON file and requires each company name to match an existing company profile. It does not retrieve listings from websites or establish employer partnerships.

The following shows the file format using illustrative values only.

```json
{
  "source": "Your licensed provider",
  "listings": [{
    "externalId": "provider-listing-id",
    "companyName": "Exact company name in the catalogue",
    "title": "Role title",
    "location": "City, country or Remote",
    "type": "Full-time",
    "description": "Description supplied by the provider",
    "sourceUrl": "https://example.com/listing",
    "applyUrl": "https://example.com/apply",
    "postedOn": "2026-01-01",
    "expiresOn": "2026-02-01",
    "salaryMin": 0,
    "salaryMax": 0,
    "currency": "INR",
    "experienceRequired": 0,
    "skills": []
  }]
}
```

From the repository root, set the existing database connection environment variables as needed. Preview the file first, then explicitly import it.

```bash
node scripts/importJobFeed.js licensed-feed.json
node scripts/importJobFeed.js licensed-feed.json --apply
```

The source and external ID identify a listing on subsequent imports. Expired source listings are hidden from search and closed during the next import. Omitted listings remain until their stated expiry. Applications for imported listings go to the provider’s application URL. New listings generate matching in-app alerts. No licensed feed is bundled. The original catalogue still includes sample roles.

Provide a three-letter currency code when the feed includes salary amounts. Salary filters use INR and exclude other currencies. Salary sorting groups listings by currency. Live exchange-rate conversion is not connected.

## Employer job boards

For boards you are authorized to use, configure a JSON file with exact company names from the catalogue. The example values below are placeholders.

```json
{"boards":[{"provider":"greenhouse","board":"board-token","companyName":"Exact catalogue name"},{"provider":"lever","board":"board-token","region":"global","companyName":"Another catalogue name"}]}
```

```bash
node scripts/syncJobBoards.js boards.json
node scripts/syncJobBoards.js boards.json --apply
```

The first command fetches and validates without writing database records. The second imports each complete board. Lever supports `global` and `eu`. Imported listings expire seven days after the last sync unless refreshed. Schedule recurring runs if you use this integration. `--close-absent` with `--apply` closes listings missing from a successfully fetched board. An empty board requires the additional `--allow-empty` flag. Review before closing listings. Public board endpoints do not establish a commercial partnership or permission to republish.

## Resume review and calendars

Candidates can review suggested education, employment and certification records extracted from resume text. The parser is conservative and asks candidates to supply missing dates and details. Existing records remain editable.

Calendar downloads remain available as ICS files. The Express API can also queue shared-calendar events for Google or Microsoft when a valid externally managed access token is supplied. Google requires `GOOGLE_CALENDAR_ACCESS_TOKEN` and `GOOGLE_CALENDAR_ID`. Microsoft uses `MICROSOFT_CALENDAR_ACCESS_TOKEN` for the token holder's default calendar. The worker retries failed operations and queues changes when interviews are scheduled, rescheduled or cancelled. Existing interviews can be queued from the recruiter workspace.

This integration uses one configured calendar per provider. Individual account connection and automatic token renewal are not implemented. Configure valid tokens through your deployment process and restart the API when they change. Live provider calls require a permitted calendar and valid tokens. No provider connection is enabled by default.

## Spring preview and migration rehearsal

The default portal continues to use Express/MySQL. To preview the separate Spring frontend with a running Spring API and PostgreSQL, set `VITE_PORTAL_MODE=spring` when starting Vite. `VITE_PLATFORM_API_BASE_URL` defaults to `http://localhost:8080/api/v1`.

The preview covers candidate, recruiter and administrator workspaces, including application messages and timelines, recruiter shortlists, saved jobs, configurable recommendations, resume attachments and external vacancy links. It remains opt-in. Legacy gig, wallet and consultant workflows and live calendar synchronization still differ. See [migration guide](MIGRATION.md) for the rollback-only rehearsal and remaining transfer work.

Azure resources have not been provisioned. See the [Phase 1 and Phase 3 rollout guide](PHASE_1_3_ROLLOUT.md) for verification, scheduled board synchronization and staging requirements.
