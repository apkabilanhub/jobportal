# Talentra frontend

The portal uses React, JavaScript, CSS and Vite. It calls the Express API and uses Socket.IO for notifications.

## Local development

From the project root, initialize MySQL with the schema and seed as described in the [main README](../README.md). Then run the API and UI in separate terminals.

```bash
cd frontend
npm ci
npm run server
```

```bash
cd frontend
npm run dev
```

Vite proxies API requests to the local API. Run `npm run build` for the production bundle and `npm test` for the test suite. API tests require a configured MySQL database.

## Portal views

- Company profiles show 500 real businesses. Official websites and headquarters are shown when known; missing facts are not invented.
- The development catalogue has 1000 sample roles, with two sample roles per company. These are not verified vacancies.
- The first 100 company marks are bundled locally. The other 400 use favicons from each company's official website through the existing favicon service, with initials as a fallback.
- Candidates can view application timelines and build a career roadmap from a target job’s listed skills.
- Recruiters can view their dashboard and open the application pipeline.
- Roadmap checklist progress is saved in the current browser.
