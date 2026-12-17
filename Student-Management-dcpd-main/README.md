# Student Management System

CRUD application for student records, backed by a **cloud-hosted MongoDB Atlas** database and deployed to **Google Cloud Run**.

- **Backend:** Node.js + Express + Mongoose (`backend/`)
- **Frontend:** React + Vite, served by nginx (`frontend/`)
- **Database:** MongoDB Atlas (free M0 tier is enough)
- **Cloud:** Google Cloud Run, secrets in Google Secret Manager

Student fields: **studentId, name, email, course, marks (0–100)**.

## API

All `/api/students` routes need `Authorization: Bearer <token>` (admin login).

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | API + database status (public) |
| POST | `/api/auth/register` | Create admin (needs `ADMIN_SETUP_KEY`, password ≥ 12 chars) |
| POST | `/api/auth/login` | Returns a JWT (valid 1 h) |
| POST | `/api/students` | Create student |
| GET | `/api/students` | List students, optional `?search=` |
| GET | `/api/students/:id` | Get one (`:id` is the MongoDB `_id`) |
| PUT | `/api/students/:id` | Update (partial updates allowed) |
| DELETE | `/api/students/:id` | Delete |

Status codes: 201 created, 400 validation error / bad id, 401 no/invalid token, 404 not found, 409 duplicate `studentId` or `email`.

```json
{ "studentId": "S1001", "name": "Aarav Sharma", "email": "aarav@example.com", "course": "Computer Science", "marks": 88 }
```

## 1. Run locally

```bash
cd backend
cp .env.example .env     # fill in MONGO_URI, JWT_SECRET, ADMIN_SETUP_KEY
npm install
npm run dev              # http://localhost:5000

cd ../frontend
npm install
npm run dev              # http://localhost:5173 (proxies /api to :5000)
```

Or with Docker: `docker compose up --build` (frontend on :5173, API on :5000).

## 2. Create the cloud database (MongoDB Atlas)

1. Sign up at <https://www.mongodb.com/cloud/atlas> and create a free **M0** cluster.
2. **Database Access** → add a database user with a strong password (read/write on one database).
3. **Network Access** → allow `0.0.0.0/0`. Cloud Run has no fixed egress IP, so the database user's password is the protection; use a strong one. (For a locked-down setup, use Cloud NAT with a static IP and allow only that.)
4. **Connect → Drivers** → copy the connection string and use database name `student_management`:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/student_management?retryWrites=true&w=majority`
   (URL-encode special characters in the password.)

## 3. Deploy to Google Cloud Run

Requires the [gcloud CLI](https://cloud.google.com/sdk/docs/install) and a GCP project with billing enabled.

```bash
gcloud auth login
export PROJECT_ID=your-gcp-project
export MONGO_URI='mongodb+srv://...'          # from step 2
export ADMIN_SETUP_KEY='a-setup-key-you-choose'
./deploy/deploy-cloudrun.sh
```

The script enables the required APIs, stores `MONGO_URI`, `JWT_SECRET` (auto-generated) and `ADMIN_SETUP_KEY` in **Secret Manager**, builds the image from `backend/`, deploys it, and prints the public URL, e.g. `https://student-management-api-xxxxx-el.a.run.app`. No credentials are in the code or image; they are injected as environment variables at runtime.

Check it: `curl https://<your-url>/api/health` → `{"status":"ok","database":"connected"}`.

> Optional: set `CORS_ORIGIN=https://your-frontend-url` to restrict which sites may call the API from a browser.

**Frontend (optional):** the same approach works for `frontend/`. Deploy it as a second Cloud Run service with `BACKEND_URL=https://<api-url>` and `BACKEND_HOST=<api-host-without-https>` as environment variables (nginx proxies `/api` to the backend).

## 4. Test with Postman

1. Import `postman/student-management.postman_collection.json`.
2. Edit the collection variables: `baseUrl` = your Cloud Run URL, `adminSetupKey` = the key from step 3, and choose `adminUser` / `adminPassword` (≥ 12 chars).
3. Run the collection (Collection Runner). It registers the admin, logs in (token saved automatically), then runs create → read → search → update → read-again → delete → read-404 with assertions, plus negative tests (no token, duplicate, invalid marks).

**Persistence check:** in Atlas, open *Browse Collections* → `student_management.students` while stepping through requests 4–12 and watch the document appear, change and disappear. Also try `baseUrl` from a phone on mobile data to confirm public access from another network.

## Security notes

- Secrets only via environment variables / Secret Manager; `.env` is git-ignored.
- Student routes require admin JWT; passwords are bcrypt-hashed; login is rate-limited; clients can only write whitelisted fields.
- Don't reuse the example password in the Postman collection for a real deployment.
