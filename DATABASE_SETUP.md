# AURA Care AI — Database & Environment Setup Guide

## 1. Environment Variables
Configure secrets in **Settings > Secrets** (never in client-side `VITE_*` variables):

- `GEMINI_API_KEY`: Required for server-side Gemini receptionist orchestration (`@google/genai`, `gemini-4-hydrogen`).
- `SARVAM_API_KEY`: Optional server-side subscription key for Sarvam streaming speech-to-text (`saarika:v2`) and text-to-speech (`bulbul:v2`). When unset, System Health and Voice Receptionist mark Sarvam as **Not Connected** without simulating audio processing.
- `APP_URL`: Cloud Run / preview host URL injected by AI Studio.

## 2. Firebase Configuration
Firebase is configured via `firebase-applet-config.json` in the project root:
- **Firestore Database ID**: Passed explicitly to `getFirestore(app, firebaseConfig.firestoreDatabaseId)` on the client and targeted via Firestore v1 REST API on the server using the verified user's Firebase ID token (`Authorization: Bearer <idToken>`).
- **Authentication**: Firebase Google Sign-In (`signInWithPopup`) is enabled for both Staff authorization and persistent Patient Portal ownership.

## 3. Firestore Collections (19 Domain Collections + RBAC/Safety Support)
1. `patients` — Synthetic patient profiles (`ownerUid`-scoped)
2. `verification_sessions` — Clearly labeled demo identity verification records (never production OTP auth)
3. `departments` — AURA Demo Hospital outpatient departments (public non-PII catalog)
4. `doctors` — Fictional consultant directory (public non-PII catalog)
5. `appointment_slots` — Transactional slot inventory (public non-PII availability)
6. `appointments` — Confirmed appointments (`ownerUid` + staff)
7. `patient_journeys` — Persistent patient-journey state machine records
8. `conversations` — Voice/chat receptionist sessions
9. `conversation_events` — Individual transcript turns, tool executions, and safety alerts
10. `checkins` — Hospital arrival check-ins
11. `queues` — Department queue tokens and wait estimates
12. `billing_records` — Administrative invoices & cashless TPA insurance statuses
13. `lab_reports` — Diagnostic report readiness statuses (non-clinical)
14. `notifications` — Synthetic in-app patient notifications (never claims real SMS/WhatsApp)
15. `followups` — Post-visit administrative follow-up schedules
16. `hospital_knowledge` — Grounded administrative policy documents
17. `human_handoffs` — Structured human escalation summaries
18. `audit_logs` — Redacted append-only operational and safety audit events
19. `evaluation_results` — Live safety and routing evaluation suite runs

Supporting security collections:
- `admins` — Authorized hospital admin UIDs (bootstrap admin: `tharun01d@gmail.com`)
- `staff_profiles` — Authorized hospital staff roles (`supervisor`, `coordinator`, `admin`)
- `action_confirmations` — Bound, expiring confirmation tokens for booking, rescheduling, and cancelling
- `idempotency_keys` — Request deduplication records preventing duplicate writes on retry

## 4. Security Rules & Indexes
- Security rules live in `firestore.rules` (deny-by-default catch-all, verified email checks, `ownerUid` isolation, `request.time` timestamp validation, and admin/staff RBAC).
- Composite indexes live in `firestore.indexes.json`. If deploying with Firebase CLI outside AI Studio:
  ```bash
  firebase deploy --only firestore:rules,firestore:indexes
  ```

## 5. Development Seed Operation
1. Sign in to `/staff/login` as an authorized Staff/Admin account.
2. Open **System Health** or **Operations Overview** and click **Seed AURA Demo Hospital**.
3. The idempotent server endpoint `POST /api/admin/seed` creates 5 departments, 10 fictional doctors, 15 fictional patients, 60 current/future appointment slots, synthetic appointments, queue entries, billing records, lab reports, and approved administrative knowledge documents in Firestore.
