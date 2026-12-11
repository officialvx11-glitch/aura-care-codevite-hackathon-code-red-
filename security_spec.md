# AURA Care AI — Firestore Security Specification

## 1. Data Invariants
1. Every `journeys/{journeyId}`, `appointments/{appointmentId}`, `voiceSessions/{sessionId}`, `escalations/{escalationId}`, and `auditLogs/{logId}` document must belong to a verified `ownerId` matching `request.auth.uid` on creation.
2. Every `voiceSessions/{sessionId}/turns/{turnId}` subcollection turn can only be read or created if the parent `voiceSessions/{sessionId}` document exists and its `ownerId` matches `request.auth.uid` (or staff/admin).
3. `admins/{uid}` and `staffProfiles/{uid}` cannot be self-assigned or elevated by non-admin users.
4. `hospitalKnowledge/{articleId}` is publicly readable (contains zero PII) and writable only by verified staff or admins.
5. `auditLogs/{logId}` are append-only (no client updates or deletes except admin).
6. Document IDs must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
7. `createdAt` is immutable after creation and validated against `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/journeys/jrn_1` -> Denied.
2. Unauthenticated list on `/escalations` -> Denied.
3. Non-owner reading another user's `/journeys/jrn_other` -> Denied.
4. Unverified email (`email_verified: false`) attempting create on `/journeys/jrn_1` -> Denied.
5. Identity spoofing (`ownerId: "victim_uid"`) during create -> Denied.
6. Shadow field injection (`{ ..., isAdmin: true, ghostField: 1 }`) during create -> Denied via `hasOnly`.
7. Self-elevation into `/admins/{uid}` or `/staffProfiles/{uid}` -> Denied.
8. Modifying `createdAt` or `ownerId` on update -> Denied.
9. Injecting a 2KB string into `patientName` (`> 120` chars) -> Denied.
10. Poisoned document ID (`../../etc/passwd` or >128 chars) -> Denied via `isValidId`.
11. Modifying a resolved escalation ticket (`status == 'resolved'`) as non-admin -> Denied.
12. Unauthenticated or non-staff write to `/hospitalKnowledge/kb_1` -> Denied.
