import assert from 'node:assert/strict';
import test from 'node:test';
import {
  JOURNEY_STATES,
  type PatientJourneyRecord,
} from '../../shared/types.ts';
import { TOOL_DECLARATIONS } from '../ai/geminiOrchestrator.ts';
import {
  decodeFirestoreValue,
  encodeFirestoreValue,
  FirestoreHttpError,
  fsCommitWrites,
  fsGetDoc,
  fsListCollection,
} from '../db/firestoreClient.ts';
import {
  assertValidTransition,
  buildJourneyResumeSnapshot,
  createInitialJourney,
  evaluateSessionReverification,
  InvalidJourneyTransitionError,
  normalizePersistedJourney,
  recordTopicChangeInquiry,
  toFirestoreJourneyDoc,
  transitionJourney,
  validateConfirmationCurrency,
} from '../hospital/journeyEngine.ts';

test('1. Full 17-state forward lifecycle progresses with monotonic versions and milestones', () => {
  let j = createInitialJourney({
    ownerUid: 'uid_test_1',
    patientId: 'pat_test_1',
    patientName: 'Aarav Sharma (Synthetic)',
    mrn: 'AURA-SYN-9001',
    phone: '+91-98000-10001',
    conversationId: 'conv_1',
    initialState: 'NEW_CONTACT',
    subflow: 'onboarding',
  });
  assert.equal(j.currentState, 'NEW_CONTACT');
  assert.equal(j.stateVersion, 1);

  const forwardPath = [
    'IDENTITY_PENDING',
    'REGISTRATION_PENDING',
    'VERIFIED',
    'INTAKE_PENDING',
    'INTAKE_COMPLETE',
    'SCHEDULING',
    'CONFIRMATION_PENDING',
    'APPOINTMENT_BOOKED',
    'PREPARATION',
    'CHECKED_IN',
    'WAITING_IN_QUEUE',
    'VISIT_COMPLETED',
    'FOLLOWUP_PENDING',
    'JOURNEY_COMPLETED',
  ] as const;

  for (const target of forwardPath) {
    j = transitionJourney(j, {
      toState: target,
      subflow: target === 'JOURNEY_COMPLETED' ? 'none' : 'onboarding',
      actor: 'aura_orchestrator',
      note: `Transitioned to ${target}`,
      verifiedSessionId: target === 'VERIFIED' ? 'vsess_test_1' : undefined,
      verifiedInfoPatch:
        target === 'VERIFIED'
          ? { dobVerified: true }
          : target === 'INTAKE_COMPLETE'
          ? { intakeSummary: 'Wheelchair assistance requested' }
          : undefined,
    });
    assert.equal(j.currentState, target);
  }

  assert.equal(j.stateVersion, 1 + forwardPath.length);
  assert.equal(j.completedMilestones.length, 1 + forwardPath.length);
  assert.equal(j.verifiedAdministrativeInfo.dobVerified, true);
  assert.equal(j.verifiedAdministrativeInfo.intakeSummary, 'Wheelchair assistance requested');
  assert.ok(j.timestamps.completedAt);
});

test('2. Illegal state transitions are strictly rejected by server state machine', () => {
  const j = createInitialJourney({
    patientId: 'pat_test_2',
    patientName: 'Test Patient',
    mrn: 'AURA-SYN-9002',
    initialState: 'NEW_CONTACT',
  });

  assert.throws(
    () =>
      assertValidTransition('NEW_CONTACT', 'APPOINTMENT_BOOKED'),
    InvalidJourneyTransitionError
  );

  assert.throws(
    () =>
      transitionJourney(j, {
        toState: 'CHECKED_IN',
        actor: 'aura_orchestrator',
        note: 'Attempt skip',
      }),
    InvalidJourneyTransitionError
  );

  const handoff = transitionJourney(j, {
    toState: 'HUMAN_HANDOFF_PENDING',
    subflow: 'handoff',
    actor: 'safety_gate',
    note: 'Emergency red flag',
  });

  // Cannot jump directly from HUMAN_HANDOFF_PENDING back to scheduling without acknowledgment
  assert.throws(
    () =>
      transitionJourney(handoff, {
        toState: 'APPOINTMENT_BOOKED',
        actor: 'aura_orchestrator',
        note: 'Bypass handoff ack',
      }),
    InvalidJourneyTransitionError
  );
  // Original unmutated stateVersion preserved
  assert.equal(j.stateVersion, 1);
  assert.equal(handoff.stateVersion, 2);
});

test('3. Non-linear subflows: rescheduling, cancellation, and topic-change task preservation', () => {
  let j = createInitialJourney({
    patientId: 'pat_test_3',
    patientName: 'Meera Iyer (Synthetic)',
    mrn: 'AURA-SYN-9003',
    phone: '+91-98000-10002',
    conversationId: 'conv_subflow',
    verifiedSessionId: 'vsess_3',
    initialState: 'APPOINTMENT_BOOKED',
    subflow: 'booking',
    activeAppointmentId: 'apt_100',
  });

  // Pause on a reschedule confirmation task
  j = transitionJourney(j, {
    toState: 'SCHEDULING',
    subflow: 'reschedule',
    actor: 'aura_orchestrator',
    note: 'Patient asked to move Cardiology slot to afternoon.',
    pendingAction: {
      type: 'reschedule_appointment',
      subflow: 'reschedule',
      summary: 'Move appointment apt_100 to Dr. Mehta 15:00 slot',
      appointmentId: 'apt_100',
      newSlotId: 'slot_pm_1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  });

  // Topic change: unrelated inquiry about ICU visiting hours preserves pending reschedule task
  j = recordTopicChangeInquiry(j, {
    conversationId: 'conv_subflow',
    topicSummary: 'Asked about ICU visiting hours & Gate 2 parking',
  });
  assert.equal(j.currentState, 'SCHEDULING');
  assert.equal(j.subflow, 'status_inquiry');
  assert.ok(j.pendingAction);
  assert.equal(j.pendingAction?.appointmentId, 'apt_100');
  assert.equal(j.pendingAction?.preservedAcrossTopicChange, true);

  // Resume reschedule -> CONFIRMATION_PENDING -> APPOINTMENT_BOOKED
  j = transitionJourney(j, {
    toState: 'CONFIRMATION_PENDING',
    subflow: 'reschedule',
    actor: 'aura_orchestrator',
    note: 'Issued reschedule confirmation',
  });
  j = transitionJourney(j, {
    toState: 'APPOINTMENT_BOOKED',
    subflow: 'reschedule',
    actor: 'patient_portal',
    note: 'Rescheduled atomically to slot_pm_1',
    pendingAction: null,
    verifiedInfoPatch: {
      activeAppointmentId: 'apt_100',
      activeSlotId: 'slot_pm_1',
      slotTime: '15:00',
    },
    committedTransaction: {
      idempotencyKey: 'resched_1',
      operation: 'reschedule_appointment',
      resultId: 'apt_100',
      summary: 'Rescheduled to 15:00',
      committedAt: new Date().toISOString(),
    },
  });
  assert.equal(j.currentState, 'APPOINTMENT_BOOKED');
  assert.equal(j.pendingAction, null);
  assert.equal(j.verifiedAdministrativeInfo.activeSlotId, 'slot_pm_1');

  // Cancellation subflow returns cleanly to VERIFIED without losing patient verification
  j = transitionJourney(j, {
    toState: 'CONFIRMATION_PENDING',
    subflow: 'cancel',
    actor: 'aura_orchestrator',
    note: 'Issued cancel confirmation',
  });
  j = transitionJourney(j, {
    toState: 'VERIFIED',
    subflow: 'cancel',
    actor: 'patient_portal',
    note: 'Cancelled appointment apt_100 and released slot.',
    verifiedInfoPatch: { activeAppointmentId: '', activeSlotId: '' },
  });
  assert.equal(j.currentState, 'VERIFIED');
  assert.equal(j.verifiedAdministrativeInfo.dobVerified, true);
});

test('4. Confirmation currency rejects expired, consumed, or state-drifted confirmations', () => {
  const futureIso = new Date(Date.now() + 60_000).toISOString();
  const pastIso = new Date(Date.now() - 60_000).toISOString();

  // Valid confirmation
  const ok = validateConfirmationCurrency({
    confirmation: {
      id: 'conf_ok',
      status: 'pending',
      expiresAt: futureIso,
      patientContextVersion: 2,
      journeyStateVersion: 5,
    },
    currentPatientContextVersion: 2,
    currentJourneyStateVersion: 5,
  });
  assert.equal(ok.valid, true);

  // Expired TTL
  const expiredTtl = validateConfirmationCurrency({
    confirmation: {
      id: 'conf_old',
      status: 'pending',
      expiresAt: pastIso,
      patientContextVersion: 2,
      journeyStateVersion: 5,
    },
    currentPatientContextVersion: 2,
    currentJourneyStateVersion: 5,
  });
  assert.equal(expiredTtl.valid, false);

  // Patient context drift (e.g. intake edited)
  const contextDrift = validateConfirmationCurrency({
    confirmation: {
      id: 'conf_ctx',
      status: 'pending',
      expiresAt: futureIso,
      patientContextVersion: 2,
      journeyStateVersion: 5,
    },
    currentPatientContextVersion: 3,
    currentJourneyStateVersion: 5,
  });
  assert.equal(contextDrift.valid, false);
  assert.match(contextDrift.reason || '', /patient context changed/i);

  // Journey state version drift
  const stateDrift = validateConfirmationCurrency({
    confirmation: {
      id: 'conf_st',
      status: 'pending',
      expiresAt: futureIso,
      patientContextVersion: 2,
      journeyStateVersion: 5,
    },
    currentPatientContextVersion: 2,
    currentJourneyStateVersion: 6,
  });
  assert.equal(stateDrift.valid, false);
  assert.match(stateDrift.reason || '', /journey state advanced/i);

  // Already consumed
  const consumed = validateConfirmationCurrency({
    confirmation: {
      id: 'conf_used',
      status: 'consumed',
      expiresAt: futureIso,
      patientContextVersion: 2,
      journeyStateVersion: 5,
    },
    currentPatientContextVersion: 2,
    currentJourneyStateVersion: 5,
  });
  assert.equal(consumed.valid, false);
});

test('5. Session reverification & non-repetition preserve already-verified administrative info', () => {
  const j = createInitialJourney({
    patientId: 'pat_test_5',
    patientName: 'Rohan Kulkarni (Synthetic)',
    mrn: 'AURA-SYN-9005',
    phone: '+91-98000-10005',
    conversationId: 'session_A',
    verifiedSessionId: 'vsess_A',
    initialState: 'APPOINTMENT_BOOKED',
    intakeSummary: 'Needs Hindi interpreter',
    activeAppointmentId: 'apt_5',
  });

  // Same session with unexpired verification session -> no reverification needed
  const sameSession = evaluateSessionReverification({
    journey: j,
    sessionId: 'session_A',
    activeVerificationExpiresAt: new Date(Date.now() + 600_000).toISOString(),
  });
  assert.equal(sameSession.reverificationRequired, false);

  // New session after browser refresh/reconnect -> reverification required, info NOT repeated/lost
  const newSessionSnap = buildJourneyResumeSnapshot({
    journey: j,
    sessionId: 'session_B',
    activeVerificationExpiresAt: new Date(Date.now() + 600_000).toISOString(),
  });
  assert.equal(newSessionSnap.reverificationRequired, true);
  assert.ok(
    newSessionSnap.knownAdministrativeSummary.some((s) => s.includes('DOB: verified (do not re-ask)'))
  );
  assert.ok(
    newSessionSnap.knownAdministrativeSummary.some((s) => s.includes('Needs Hindi interpreter'))
  );
});

test('6. Universal human handoff succeeds from EVERY state and resumes back to preHandoffState', () => {
  for (const startState of JOURNEY_STATES) {
    const j = createInitialJourney({
      patientId: `pat_${startState}`,
      patientName: 'Universal Handoff Check',
      mrn: 'AURA-SYN-9999',
      initialState: startState,
      subflow: 'onboarding',
    });

    const pendingHandoff = transitionJourney(j, {
      toState: 'HUMAN_HANDOFF_PENDING',
      subflow: 'handoff',
      actor: 'safety_gate',
      note: `Escalated from ${startState}`,
      preservePendingAction: true,
    });
    assert.equal(pendingHandoff.currentState, 'HUMAN_HANDOFF_PENDING');

    const acked = transitionJourney(pendingHandoff, {
      toState: 'HUMAN_HANDOFF_ACKNOWLEDGED',
      subflow: 'handoff',
      actor: 'staff_supervisor',
      note: 'Staff acknowledged escalation',
    });
    assert.equal(acked.currentState, 'HUMAN_HANDOFF_ACKNOWLEDGED');

    if (
      startState !== 'HUMAN_HANDOFF_PENDING' &&
      startState !== 'HUMAN_HANDOFF_ACKNOWLEDGED' &&
      startState !== 'NEW_CONTACT' &&
      startState !== 'REGISTRATION_PENDING'
    ) {
      assert.equal(acked.preHandoffState, startState);
      const resumed = transitionJourney(acked, {
        toState: startState,
        subflow: 'none',
        actor: 'staff_supervisor',
        note: `Resumed at ${startState}`,
      });
      assert.equal(resumed.currentState, startState);
    }
  }
});

test('7. AI orchestrator exposes NO arbitrary journey state overwrite tool & handles Firestore doc serialization cleanly', () => {
  const toolNames = TOOL_DECLARATIONS.map((t) => t.name);
  assert.ok(!toolNames.includes('set_journey_state'));
  assert.ok(!toolNames.includes('overwrite_journey'));
  assert.ok(!toolNames.includes('update_journey_state'));

  // Test Firestore encoding -> decoding -> normalization round-trip fidelity
  let original = createInitialJourney({
    ownerUid: 'uid_roundtrip',
    patientId: 'pat_rt_1',
    patientName: 'Roundtrip Patient (Synthetic)',
    mrn: 'AURA-SYN-7777',
    phone: '+91-98000-77777',
    conversationId: 'conv_rt',
    verifiedSessionId: 'vsess_rt',
    initialState: 'VERIFIED',
    subflow: 'booking',
  });
  original = transitionJourney(original, {
    toState: 'SCHEDULING',
    subflow: 'booking',
    actor: 'aura_orchestrator',
    note: 'Searching Cardiology slots',
    pendingAction: {
      type: 'book_appointment',
      subflow: 'booking',
      summary: 'Book Cardiology slot',
      missingFields: ['slotId', 'explicitConfirmation'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  });

  const wirePayload = toFirestoreJourneyDoc(original);
  const encoded = encodeFirestoreValue(wirePayload);
  const decoded = decodeFirestoreValue(encoded) as Record<string, unknown>;
  const restored: PatientJourneyRecord = normalizePersistedJourney(decoded);

  assert.equal(restored.journeyId, original.journeyId);
  assert.equal(restored.currentState, 'SCHEDULING');
  assert.equal(restored.stateVersion, 2);
  assert.equal(restored.completedMilestones.length, 2);
  assert.equal(restored.pendingAction?.type, 'book_appointment');

  // Legacy 9-stage normalization safety check
  const legacyRestored = normalizePersistedJourney({
    id: 'jrn_legacy',
    patientId: 'pat_legacy',
    patientName: 'Legacy Patient',
    mrn: 'AURA-SYN-0001',
    currentStage: 'pre_visit_prepared',
    preferredLanguage: 'hi',
    lastSummary: 'Prepared before upgrade',
  });
  assert.equal(legacyRestored.currentState, 'PREPARATION');
  assert.equal(legacyRestored.currentLanguage, 'hi');
  assert.equal(legacyRestored.completedMilestones.length, 1);
});

test('8. Real Firestore database connectivity, deny-by-default rules, and save/reload round-trip verification', async () => {
  // Public catalog collection should be readable from live Firestore
  const departments = await fsListCollection<Record<string, unknown>>('departments', undefined, 5);
  assert.ok(Array.isArray(departments), 'Expected departments array from live Firestore');

  // Private collection write MUST be rejected when no verified Firebase user token is provided
  const unauthJourney = createInitialJourney({
    ownerUid: 'unauth_attacker',
    patientId: 'pat_unauth',
    patientName: 'Unauthorized Write Test',
    mrn: 'AURA-TEST-0000',
    initialState: 'VERIFIED',
  });

  await assert.rejects(
    async () => {
      await fsCommitWrites(
        [
          {
            type: 'set',
            collection: 'patient_journeys',
            id: `jrn_unauth_${Date.now()}`,
            data: toFirestoreJourneyDoc(unauthJourney),
            serverTimestampFields: ['createdAt', 'updatedAt'],
          },
        ],
        ''
      );
    },
    (err: unknown) => {
      return err instanceof FirestoreHttpError && (err.status === 401 || err.status === 403);
    },
    'Expected Firestore security rules to reject unauthenticated write to patient_journeys'
  );

  // Full live DB save -> reload -> verify test when TEST_FIREBASE_ID_TOKEN + TEST_FIREBASE_UID are supplied
  const token = process.env.TEST_FIREBASE_ID_TOKEN?.trim();
  const uid = process.env.TEST_FIREBASE_UID?.trim();
  if (token && uid) {
    const testId = `jrn_persist_test_${Date.now()}`;
    let journey = createInitialJourney({
      journeyId: testId,
      ownerUid: uid,
      patientId: `pat_persist_${Date.now()}`,
      patientName: 'Persistence Roundtrip Synthetic',
      mrn: 'AURA-SYN-TEST',
      phone: '+91-98000-00000',
      conversationId: 'conv_db_test',
      verifiedSessionId: 'vsess_db_test',
      initialState: 'VERIFIED',
      subflow: 'onboarding',
    });
    journey = transitionJourney(journey, {
      toState: 'INTAKE_COMPLETE',
      subflow: 'booking',
      actor: 'aura_orchestrator',
      note: 'Persisted DB round-trip test milestone',
      verifiedInfoPatch: { intakeSummary: 'DB persistence check' },
    });

    await fsCommitWrites(
      [
        {
          type: 'set',
          collection: 'patient_journeys',
          id: testId,
          data: toFirestoreJourneyDoc(journey),
          serverTimestampFields: ['createdAt', 'updatedAt'],
        },
      ],
      token
    );

    const reloadedRaw = await fsGetDoc<Record<string, unknown>>('patient_journeys', testId, token);
    assert.ok(reloadedRaw, 'Reloaded journey document must exist in Firestore');
    const reloaded = normalizePersistedJourney(reloadedRaw);
    assert.equal(reloaded.currentState, 'INTAKE_COMPLETE');
    assert.equal(reloaded.stateVersion, 2);
    assert.equal(reloaded.completedMilestones.length, 2);
    assert.equal(reloaded.verifiedAdministrativeInfo.intakeSummary, 'DB persistence check');

    // Clean up test doc if rules allow delete or leave benign
    await fsCommitWrites(
      [{ type: 'delete', collection: 'patient_journeys', id: testId }],
      token
    ).catch(() => undefined);
  }
});
