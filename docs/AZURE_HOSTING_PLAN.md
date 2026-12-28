# Azure hosting plan

The staging template and rollout instructions are available in the [Phase 1 and Phase 3 rollout guide](PHASE_1_3_ROLLOUT.md). The template has been compiled locally. Azure provisioning and live validation remain pending.

## Recommended first release

Host the current React, Express and MySQL portal on Azure Container Apps. Keep the Spring and PostgreSQL service out of the first release until the authenticated frontend and data migration are complete. The existing Compose stack is for local development.

| Component | Proposed Azure service | Notes |
| --- | --- | --- |
| Web portal | Container Apps, frontend container | Nginx serves the built React app and forwards `/api` and `/socket.io` to the API app. Set `API_UPSTREAM=api` when the API app is named `api` in the same environment. |
| API | Container Apps, API container | Target port 4000. Start with one replica while validating notification delivery and uploads. |
| Database | Azure Database for MySQL Flexible Server | Evaluate MySQL 8.4 in staging. The local Compose image uses MySQL 9, so rehearse the export and import and run the SQL suite against the chosen version. |
| Resume files | Azure Files mount on the API container | Mount a persistent share at `/app/uploads` and set `UPLOAD_DIRECTORY` to that path. Include file restoration in the database restore rehearsal. |
| Cache | Azure Managed Redis, if needed | Measure cache usage first. Validate the selected tier and client compatibility before enabling it. The API can run with no Redis URL. |
| Images | Azure Container Registry | Build and publish the frontend and API images from the `frontend` directory using their respective Dockerfiles. |
| Operations | Azure Monitor and Log Analytics | Collect application and system logs, track response times and errors, and set up alerts with an owner. |

Microsoft references

- [Container Apps communication](https://learn.microsoft.com/en-us/azure/container-apps/connect-apps)
- [Container Apps storage mounts](https://learn.microsoft.com/en-us/azure/container-apps/storage-mounts)
- [MySQL version support](https://learn.microsoft.com/en-us/azure/mysql/flexible-server/concepts-supported-versions)
- [Azure Managed Redis](https://learn.microsoft.com/en-us/azure/redis/overview)
- [Container Apps observability](https://learn.microsoft.com/en-us/azure/container-apps/observability)

## Staging image and rollout helper

`scripts/deployAzureStaging.sh` packages the API, web and board-sync worker images for an existing Azure Container Registry. The default command prints a plan and makes no Azure calls.

```bash
bash scripts/deployAzureStaging.sh --plan
```

For a configured staging environment, set `AZURE_SUBSCRIPTION_ID`, `AZURE_RESOURCE_GROUP`, `AZURE_REGISTRY_NAME`, `AZURE_API_APP`, `AZURE_WEB_APP` and a unique `AZURE_DEPLOY_TAG`. With Azure CLI signed in, `--build` builds and pushes tagged images. `--deploy` builds the images and updates the two existing apps. Both options incur Azure usage. The helper does not provision resources, apply database migrations or configure application settings. Apply the relevant migrations and verify the staging configuration before deploying. Record the previous image tags and follow the release checks below after each update.

Command references [Azure Container Registry build](https://learn.microsoft.com/en-us/cli/azure/acr#az-acr-build) and [Container Apps update](https://learn.microsoft.com/en-us/cli/azure/containerapp#az-containerapp-update).

## Deployment sequence

1. Choose the Azure subscription, region, environment names, expected traffic and monthly budget. Estimate compute, database, file storage, logs and optional Redis in the [Azure pricing calculator](https://azure.microsoft.com/pricing/calculator/).
2. Create a staging Container Apps environment, image registry, MySQL server, file share and monitoring workspace. Build images using `frontend/Dockerfile` and `frontend/Dockerfile.frontend` with `frontend` as the build context.
3. Deploy the API first on port 4000. Set its database connection, application settings and upload directory for staging. Enable internal ingress for the API. Deploy the frontend with external ingress on port 80 and `API_UPSTREAM=api` if the API app is named `api`.
4. Restore a rehearsal copy of the intended data. Review MySQL routines, triggers and version compatibility. Run the SQL suite against a disposable schema and check record counts, application histories and resume downloads. The demo seed contains sample vacancies and accounts and must stay out of the production dataset.
5. Exercise candidate, recruiter, employer, consultant and admin workflows in staging. Verify job search, application submission, pipeline changes, file upload and download, notifications, and any configured email or payment integrations using test accounts and provider test environments.
6. Rehearse a restore and a rollback to the previous application revision. Schedule the production data transfer, reconcile the imported records and files, then direct traffic to the new frontend. Track errors and response times during the rollout.
7. Increase replicas after checking database connection capacity and realtime notifications across replicas. The current Socket.IO server has no shared cross-replica adapter. Plan and verify a shared adapter and polling affinity if scaling the API horizontally.

## Remaining work

- Review the staging Bicep template with Azure what-if and validate it in the selected subscription and region. No Azure resources have been provisioned by this plan.
- Validate MySQL 8.4 compatibility with the repository schema, routines and application queries. Check the target service's handling of the migration statements and run a restore rehearsal.
- Replace the local upload directory with the persistent mount and test file access across revisions. Plan storage capacity and recovery together with database backups.
- Set up production monitoring, operational ownership and a tested recovery procedure. Agree on recovery time and recovery point targets.
- Configure and exercise email and payment providers if those features will be launched. Payment and notification delivery need real provider integration checks.
- Obtain verified employer listings or a licensed feed. The existing 1,000 roles are sample data and do not establish company partnerships.
- The Spring preview and rollback-only migration rehearsal are available. Full feature parity and data transfer are still required before a cutover. See [migration guide](MIGRATION.md).

## Release checks

Confirm the frontend loads, `/api/health` succeeds through the frontend, Socket.IO notifications arrive, each dashboard loads, and a test resume survives a new API revision. Check database counts and restore results against the approved staging baseline. Keep the previous working revision and record the rollout decision.
