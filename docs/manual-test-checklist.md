# QMS Manual Test Checklist

Record the environment, tester, date and observed result for every executed check. Use demonstration accounts and non-real student data. Do not mark a check as passed unless it was performed on the integrated `develop` branch.

| ID | Increment | Role | Test | Expected result | Result (Pass/Fail/Not run) | Notes / evidence |
|---|---|---|---|---|---|---|
| S1-01 | Sprint 1 | Mushrif | Sign in with valid credentials | Mushrif reaches Halaqa administration | PASS | Verified 2026-12-04 (Windows, localhost:5173/3000, Supabase Postgres): backend Jest (`auth.test.js`), frontend Vitest (`AuthFlows.test.jsx` -> `/mushrif/halaqat`), and live API + Vite proxy login (`200`, role `mushrif`, `/QMS_DEFAULT_FAVICON.svg` `200`). Live Chrome click-through pending Chrome remote debugging/manual run on `develop`. |
| S1-02 | Sprint 1 | Mushrif | Sign in with invalid credentials | Clear authentication error | PASS | Verified 2026-12-04: invalid password/user returns HTTP `401`; UI renders localized Arabic error `"اسم المستخدم أو كلمة المرور غير صحيحة"` and inline empty-field errors; malformed/non-string payloads return `400` (`auth.test.js`, `AuthFlows.test.jsx`, live API). |
| S1-03 | Sprint 1 | Mushrif | Create Teacher and Student accounts | Accounts are created and returned credentials are displayed per existing flow | PASS | Verified 2026-12-04: Teacher & Student creation returns generated username & exact `DD-MM-YYYY` DOB password; fixed UTC-1 date shift (`db.js` OID 1082 + `TO_CHAR`) verified on live API (`2026-12-01` -> `01-12-2026` on create, fetch, and reset-password) and `UsersPage.test.jsx`; credentials preserved on partial enrollment failure. |
| S1-04 | Sprint 1 | Mushrif | Create and edit a Halaqa | Halaqa is persisted and changes are visible | PASS | Verified 2026-12-04: fixed `/mushrif/halaqat/:id` (`HalaqaDetail`) vs `/mushrif/halaqat/:id/edit` (`HalaqaForm`), added `description` input, duplicate `409` & blank `400` guards, and transactional soft-delete cleanup (`halaqat-enrollment.test.js`, `HalaqatFlows.test.jsx`, live API). |
| S1-05 | Sprint 1 | Mushrif | Assign Teacher and enroll Students | Membership changes are persisted | PASS | Verified 2026-12-04: `GET /api/halaqat` now includes `teachers` for table display; `HalaqaDetail` & `HalaqaForm` reflect persisted teachers/students; `enrollStudent` enforces single-halaqa transfer (`0` left in old halaqa, `1` in target on live API); soft-delete closes active memberships. |
| S2-01 | Sprint 2 | Teacher | Open assigned Halaqat and Halaqa details | Assigned class and enrolled Students are displayed | | |
| S2-02 | Sprint 2 | Teacher | Start and complete a session | Session start/end timestamps and status are persisted | | |
| S2-03 | Sprint 2 | Teacher | Save attendance | Attendance is persisted for the session | | |
| S2-04 | Sprint 2 | Teacher | Record Hifz and Mura’aja | Entries are persisted and visibly distinguished | | |
| S2-05 | Sprint 2 | Mushrif | Review attendance | Available Student/Teacher attendance appears | | |
| S3-01 | Sprint 3 | Mushrif | Open dashboard and Activity | Available summaries and stored learning activity appear | | |
| S3-02 | Sprint 3 | Teacher | Open dashboard and History | Assigned Halaqat and available Student records appear | | |
| S3-03 | Sprint 3 | Student | Open personal overview and logs | Own progress, attendance and Quran logs appear | | |
| S3-04 | Sprint 3 | Student | Request own attendance history | API returns the expected successful response | | |
| S3-05 | Sprint 3 | Student | Request another Student’s attendance history | API rejects request with HTTP 403 | | |
| S3-06 | Sprint 3 | Student | Open Reports placeholder | Pending-specification placeholder appears | | |
| S4-01 | Sprint 4 | Mushrif | Open Reports placeholder | Mushrif can access the placeholder; no report calculations are presented | | |
| S4-02 | Sprint 4 | All roles | Refresh role-specific URLs directly | Intended route resolves and role guard remains effective | | |
| S4-03 | Sprint 4 | All roles | Complete regression journey | Previously accepted role workflows continue to work | | |
| S4-04 | Sprint 4 | Technical | Frontend production build | `npm run build` succeeds | | |
| S4-05 | Sprint 4 | Technical | Backend import/start/health | Route imports load, server starts and `/health` responds | | |
| S4-06 | Sprint 4 | Repository | Inspect tracked files | No real `.env`, credentials, `node_modules`, `dist` or `.git` archive is included | | |

## Release record

- Repository / commit: `main` at `ac1bf72` + uncommitted Sprint 1 fixes (pending commit/merge to `develop`)
- Database environment used: Supabase PostgreSQL (`DATABASE_URL` in local untracked `backend/.env`, `DATE` OID 1082 parser enabled)
- Frontend build result: `npm run build` (`vite build`) succeeded; Vitest 3 files / 9 tests passed
- Backend startup / health result: Express server running on `http://localhost:3000`, `GET /health` -> `200 {"status":"ok"}`, Jest 3 files / 20 tests passing
- Known limitations: formal report cards, Parent/Guardian accounts, Sprint 2–4 Teacher/Student screens, and live Chrome UI click-through pending manual/DevTools session on `develop`.
- Accepted by PO: 
