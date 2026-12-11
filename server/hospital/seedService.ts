import type { LanguageMode } from '../../shared/types.ts';
import type { VerifiedCaller } from '../auth/firebaseTokenVerifier.ts';
import {
  fsCommitWrites,
  fsGetDoc,
  type FirestoreWriteOp,
} from '../db/firestoreClient.ts';
import { INITIAL_KNOWLEDGE_ARTICLES } from '../knowledge/hospitalKnowledge.ts';
import {
  createInitialJourney,
  toFirestoreJourneyDoc,
  transitionJourney,
} from './journeyEngine.ts';

export async function assertStaffCaller(caller: VerifiedCaller): Promise<boolean> {
  if (!caller.emailVerified) {
    throw new Error('Forbidden: Verified email required for staff access.');
  }
  if (caller.isBootstrapAdmin) return true;
  const adminDoc = await fsGetDoc('admins', caller.uid, caller.idToken);
  if (adminDoc) return true;
  const staffDoc = await fsGetDoc('staff_profiles', caller.uid, caller.idToken);
  if (staffDoc) return true;
  throw new Error('Forbidden: Staff or supervisor authorization required.');
}

function futureDateStr(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

const DEMO_DEPARTMENTS = [
  {
    id: 'dept_cardiology',
    name: 'Cardiology',
    wing: 'East Wing',
    floor: 'Level 2',
    operatingHours: '08:00–19:00 Mon–Sat',
    description: 'Non-invasive cardiac consultations, ECG, and preventive heart clinic.',
  },
  {
    id: 'dept_general_medicine',
    name: 'General Medicine',
    wing: 'Main Atrium',
    floor: 'Level 1',
    operatingHours: '08:00–20:00 Mon–Sat',
    description: 'Primary adult outpatient consultations and preventive health checkups.',
  },
  {
    id: 'dept_orthopedics',
    name: 'Orthopedics',
    wing: 'West Wing',
    floor: 'Level 2',
    operatingHours: '09:00–18:00 Mon–Sat',
    description: 'Joint, spine, and sports rehabilitation outpatient care.',
  },
  {
    id: 'dept_pediatrics',
    name: 'Pediatrics',
    wing: 'North Pavilion',
    floor: 'Ground Floor',
    operatingHours: '08:30–19:30 Mon–Sat',
    description: 'Child wellness visits, routine immunizations, and growth tracking.',
  },
  {
    id: 'dept_diagnostics',
    name: 'Diagnostics & Radiology',
    wing: 'Central Core',
    floor: 'Basement B1',
    operatingHours: '07:00–20:00 Daily',
    description: 'Pathology collection, ultrasound, X-ray, and imaging scheduling.',
  },
];

const DEMO_DOCTORS = [
  { id: 'doc_01', name: 'Dr. Arvind Mehta', departmentId: 'dept_cardiology', departmentName: 'Cardiology', wing: 'East Wing, Level 2', languages: 'English, Hindi' },
  { id: 'doc_02', name: 'Dr. Kavita Nair', departmentId: 'dept_cardiology', departmentName: 'Cardiology', wing: 'East Wing, Level 2', languages: 'English, Hindi' },
  { id: 'doc_03', name: 'Dr. Rohan Deshmukh', departmentId: 'dept_general_medicine', departmentName: 'General Medicine', wing: 'Main Atrium, Level 1', languages: 'English, Hindi' },
  { id: 'doc_04', name: 'Dr. Priya Sharma', departmentId: 'dept_general_medicine', departmentName: 'General Medicine', wing: 'Main Atrium, Level 1', languages: 'English, Hindi' },
  { id: 'doc_05', name: 'Dr. Vikram Kulkarni', departmentId: 'dept_orthopedics', departmentName: 'Orthopedics', wing: 'West Wing, Level 2', languages: 'English, Hindi' },
  { id: 'doc_06', name: 'Dr. Neha Bansal', departmentId: 'dept_orthopedics', departmentName: 'Orthopedics', wing: 'West Wing, Level 2', languages: 'English, Hindi' },
  { id: 'doc_07', name: 'Dr. Ananya Iyer', departmentId: 'dept_pediatrics', departmentName: 'Pediatrics', wing: 'North Pavilion, Ground Floor', languages: 'English, Hindi' },
  { id: 'doc_08', name: 'Dr. Siddharth Joshi', departmentId: 'dept_pediatrics', departmentName: 'Pediatrics', wing: 'North Pavilion, Ground Floor', languages: 'English, Hindi' },
  { id: 'doc_09', name: 'Dr. Madhuri Rao', departmentId: 'dept_diagnostics', departmentName: 'Diagnostics & Radiology', wing: 'Central Core, Basement B1', languages: 'English, Hindi' },
  { id: 'doc_10', name: 'Dr. Farhan Qureshi', departmentId: 'dept_diagnostics', departmentName: 'Diagnostics & Radiology', wing: 'Central Core, Basement B1', languages: 'English, Hindi' },
];

const DEMO_PATIENTS = [
  { id: 'pat_demo_01', mrn: 'AURA-SYN-1001', fullName: 'Aarav Kulkarni (Synthetic)', phone: '+91-98000-10001', dob: '1984-05-14', preferredLanguage: 'en-hi' },
  { id: 'pat_demo_02', mrn: 'AURA-SYN-1002', fullName: 'Nandini Rao (Synthetic)', phone: '+91-98000-10002', dob: '1991-11-02', preferredLanguage: 'en' },
  { id: 'pat_demo_03', mrn: 'AURA-SYN-1003', fullName: 'Rajeshwar Tiwari (Synthetic)', phone: '+91-98000-10003', dob: '1976-02-19', preferredLanguage: 'hi' },
  { id: 'pat_demo_04', mrn: 'AURA-SYN-1004', fullName: 'Meenakshi Menon (Synthetic)', phone: '+91-98000-10004', dob: '1989-07-23', preferredLanguage: 'en' },
  { id: 'pat_demo_05', mrn: 'AURA-SYN-1005', fullName: 'Devansh Kapoor (Synthetic)', phone: '+91-98000-10005', dob: '1995-09-12', preferredLanguage: 'en-hi' },
  { id: 'pat_demo_06', mrn: 'AURA-SYN-1006', fullName: 'Sunita Deshpande (Synthetic)', phone: '+91-98000-10006', dob: '1968-03-30', preferredLanguage: 'hi' },
  { id: 'pat_demo_07', mrn: 'AURA-SYN-1007', fullName: 'Karanveer Gill (Synthetic)', phone: '+91-98000-10007', dob: '1982-12-08', preferredLanguage: 'en-hi' },
  { id: 'pat_demo_08', mrn: 'AURA-SYN-1008', fullName: 'Lakshmi Subramanian (Synthetic)', phone: '+91-98000-10008', dob: '1979-04-17', preferredLanguage: 'en' },
  { id: 'pat_demo_09', mrn: 'AURA-SYN-1009', fullName: 'Pranav Chatterjee (Synthetic)', phone: '+91-98000-10009', dob: '1993-08-25', preferredLanguage: 'en' },
  { id: 'pat_demo_10', mrn: 'AURA-SYN-1010', fullName: 'Rekha Malhotra (Synthetic)', phone: '+91-98000-10010', dob: '1973-06-11', preferredLanguage: 'hi' },
  { id: 'pat_demo_11', mrn: 'AURA-SYN-1011', fullName: 'Harshvardhan Joshi (Synthetic)', phone: '+91-98000-10011', dob: '1987-01-29', preferredLanguage: 'en-hi' },
  { id: 'pat_demo_12', mrn: 'AURA-SYN-1012', fullName: 'Anjali Srivastava (Synthetic)', phone: '+91-98000-10012', dob: '1996-10-04', preferredLanguage: 'hi' },
  { id: 'pat_demo_13', mrn: 'AURA-SYN-1013', fullName: 'Vikramjit Sodhi (Synthetic)', phone: '+91-98000-10013', dob: '1965-07-07', preferredLanguage: 'en-hi' },
  { id: 'pat_demo_14', mrn: 'AURA-SYN-1014', fullName: 'Pooja Chawla (Synthetic)', phone: '+91-98000-10014', dob: '1990-02-15', preferredLanguage: 'en' },
  { id: 'pat_demo_15', mrn: 'AURA-SYN-1015', fullName: 'Raghavendra Hegde (Synthetic)', phone: '+91-98000-10015', dob: '1981-09-21', preferredLanguage: 'en' },
];

const SLOT_TIMES = ['09:00 AM', '10:30 AM', '12:00 PM', '02:30 PM', '04:00 PM', '05:15 PM'];

export async function runIdempotentDemoSeed(caller: VerifiedCaller): Promise<{
  alreadySeeded: boolean;
  counts: Record<string, number>;
}> {
  await assertStaffCaller(caller);

  const seedMarker = await fsGetDoc<Record<string, unknown>>(
    'hospital_knowledge',
    'kb_visiting_hours',
    caller.idToken
  );
  const existingPat1 = await fsGetDoc('patients', 'pat_demo_01', caller.idToken);
  const existingJrn1 = await fsGetDoc<Record<string, unknown>>(
    'patient_journeys',
    'jrn_pat_demo_01',
    caller.idToken
  ).catch(() => null);

  if (
    seedMarker &&
    seedMarker.approvalStatus &&
    seedMarker.approvedContent &&
    existingPat1 &&
    existingJrn1?.currentState
  ) {
    return {
      alreadySeeded: true,
      counts: {
        departments: 5,
        doctors: 10,
        patients: 15,
        slots: 60,
        knowledge: INITIAL_KNOWLEDGE_ARTICLES.length,
      },
    };
  }

  const writes: FirestoreWriteOp[] = [];
  const d0 = futureDateStr(0);
  const d1 = futureDateStr(1);
  const d2 = futureDateStr(2);
  const dates = [d0, d1, d2];

  // 1. 5 Departments
  for (const dept of DEMO_DEPARTMENTS) {
    writes.push({
      type: 'set',
      collection: 'departments',
      id: dept.id,
      data: dept,
      serverTimestampFields: ['updatedAt'],
    });
  }

  // 2. 10 Fictional Doctors
  for (const doc of DEMO_DOCTORS) {
    writes.push({
      type: 'set',
      collection: 'doctors',
      id: doc.id,
      data: doc,
      serverTimestampFields: ['updatedAt'],
    });
  }

  // 3. 60 Current/Future Appointment Slots (6 per doctor across 3 days)
  const slotIds: string[] = [];
  DEMO_DOCTORS.forEach((doc, docIdx) => {
    for (let i = 0; i < 6; i++) {
      const slotDate = dates[Math.floor(i / 2)];
      const slotTime = SLOT_TIMES[(docIdx + i) % SLOT_TIMES.length];
      const slotId = `slot_${doc.id}_${i + 1}`;
      slotIds.push(slotId);

      // Mark first 3 doctors' first slot as booked for realistic demo appointments
      const isPreBooked = docIdx < 3 && i === 0;
      const aptId = isPreBooked ? `apt_demo_0${docIdx + 1}` : undefined;

      writes.push({
        type: 'set',
        collection: 'appointment_slots',
        id: slotId,
        data: {
          id: slotId,
          doctorId: doc.id,
          doctorName: doc.name,
          departmentId: doc.departmentId,
          departmentName: doc.departmentName,
          wing: doc.wing,
          slotDate,
          slotTime,
          status: isPreBooked ? 'booked' : 'available',
          appointmentId: aptId ?? '',
          bookedByUid: isPreBooked ? caller.uid : '',
        },
        serverTimestampFields: ['updatedAt'],
      });
    }
  });

  // 4. 15 Fictional Patients + Durable 17-State Journeys
  DEMO_PATIENTS.forEach((p, idx) => {
    writes.push({
      type: 'set',
      collection: 'patients',
      id: p.id,
      data: {
        id: p.id,
        ownerUid: caller.uid,
        mrn: p.mrn,
        fullName: p.fullName,
        phone: p.phone,
        dob: p.dob,
        preferredLanguage: p.preferredLanguage,
        emergencyContact: 'Synthetic Care Desk (+91-98000-00000)',
        intakeSummary: 'Routine synthetic outpatient coordination profile.',
        verified: true,
        contextVersion: 1,
        isSyntheticDemo: true,
      },
      serverTimestampFields: ['createdAt', 'updatedAt'],
    });

    let jrn = createInitialJourney({
      journeyId: `jrn_${p.id}`,
      ownerUid: caller.uid,
      patientId: p.id,
      patientName: p.fullName,
      mrn: p.mrn,
      phone: p.phone,
      preferredLanguage: p.preferredLanguage as LanguageMode,
      initialState: 'VERIFIED',
      subflow: 'onboarding',
      intakeSummary: 'Routine synthetic outpatient coordination profile.',
      actor: 'aura_orchestrator',
      note: `Synthetic patient ${p.fullName} verified via seed.`,
      consentFlags: {
        demoIdentityNoticeAcknowledged: true,
        administrativeAssistConsent: true,
        syntheticInAppNotificationsConsent: true,
        humanHandoffConsent: false,
      },
    });

    if (idx < 3) {
      const doc = DEMO_DOCTORS[idx];
      const aptId = `apt_demo_0${idx + 1}`;
      const token = `${doc.departmentName.slice(0, 2).toUpperCase()}-10${idx + 1}`;
      jrn = transitionJourney(jrn, {
        toState: 'INTAKE_COMPLETE',
        subflow: 'onboarding',
        actor: 'aura_orchestrator',
        note: 'Outpatient administrative intake saved.',
      });
      jrn = transitionJourney(jrn, {
        toState: 'APPOINTMENT_BOOKED',
        subflow: 'booking',
        actor: 'aura_orchestrator',
        note: `Booked ${doc.departmentName} with ${doc.name} on ${d0} at ${SLOT_TIMES[idx]}.`,
        verifiedInfoPatch: {
          activeAppointmentId: aptId,
          activeSlotId: `slot_${doc.id}_1`,
          department: doc.departmentName,
          doctorName: doc.name,
          slotDate: d0,
          slotTime: SLOT_TIMES[idx],
          locationWing: doc.wing,
          queueToken: token,
        },
        committedTransaction: {
          idempotencyKey: `seed_${aptId}`,
          operation: 'book_appointment',
          resultId: aptId,
          summary: `Seeded atomic booking ${aptId}`,
          committedAt: new Date().toISOString(),
        },
      });

      if (idx === 0) {
        jrn = transitionJourney(jrn, {
          toState: 'PREPARATION',
          subflow: 'preparation',
          actor: 'patient_portal',
          note: 'Pre-visit preparation checklist sent (fasting & arrival ID).',
        });
      } else if (idx === 1) {
        jrn = transitionJourney(jrn, {
          toState: 'CHECKED_IN',
          subflow: 'checkin',
          actor: 'patient_portal',
          note: `Checked in at ${doc.wing}; token ${token}.`,
        });
        jrn = transitionJourney(jrn, {
          toState: 'WAITING_IN_QUEUE',
          subflow: 'checkin',
          actor: 'aura_orchestrator',
          note: `Waiting in ${doc.departmentName} queue (est. 8 min).`,
        });
      } else if (idx === 2) {
        jrn = transitionJourney(jrn, {
          toState: 'VISIT_COMPLETED',
          subflow: 'followup',
          actor: 'staff_supervisor',
          note: 'Consultation completed and diagnostic report released.',
        });
        jrn = transitionJourney(jrn, {
          toState: 'FOLLOWUP_PENDING',
          subflow: 'followup',
          actor: 'aura_orchestrator',
          note: `14-day follow-up window queued for ${futureDateStr(14)}.`,
          verifiedInfoPatch: { followupDate: futureDateStr(14) },
        });
      }
    }

    writes.push({
      type: 'set',
      collection: 'patient_journeys',
      id: jrn.id,
      data: toFirestoreJourneyDoc(jrn),
      serverTimestampFields: ['createdAt', 'updatedAt'],
    });
  });

  // 5. Synthetic Appointments, Queues, Check-in, Billing, Lab Reports, Follow-ups, Notifications
  for (let i = 0; i < 3; i++) {
    const pat = DEMO_PATIENTS[i];
    const doc = DEMO_DOCTORS[i];
    const aptId = `apt_demo_0${i + 1}`;
    const slotId = `slot_${doc.id}_1`;
    const token = `${doc.departmentName.slice(0, 2).toUpperCase()}-10${i + 1}`;
    const status = i === 1 ? 'checked_in' : i === 2 ? 'completed' : 'pre_visit_ready';

    writes.push({
      type: 'set',
      collection: 'appointments',
      id: aptId,
      data: {
        id: aptId,
        ownerUid: caller.uid,
        patientId: pat.id,
        patientName: pat.fullName,
        mrn: pat.mrn,
        slotId,
        department: doc.departmentName,
        doctorName: doc.name,
        slotDate: d0,
        slotTime: SLOT_TIMES[i],
        locationWing: doc.wing,
        status,
        queueToken: token,
        estimatedWaitMinutes: i === 1 ? 8 : 15,
      },
      serverTimestampFields: ['createdAt', 'updatedAt'],
    });

    writes.push({
      type: 'set',
      collection: 'queues',
      id: `que_demo_0${i + 1}`,
      data: {
        id: `que_demo_0${i + 1}`,
        ownerUid: caller.uid,
        patientId: pat.id,
        appointmentId: aptId,
        department: doc.departmentName,
        queueToken: token,
        estimatedWaitMinutes: i === 1 ? 8 : 15,
        status: i === 1 ? 'waiting' : i === 2 ? 'completed' : 'waiting',
      },
      serverTimestampFields: ['updatedAt'],
    });

    if (i === 1) {
      writes.push({
        type: 'set',
        collection: 'checkins',
        id: 'chk_demo_02',
        data: {
          id: 'chk_demo_02',
          ownerUid: caller.uid,
          patientId: pat.id,
          appointmentId: aptId,
          queueToken: token,
          wing: doc.wing,
        },
        serverTimestampFields: ['checkedInAt'],
      });
    }

    writes.push({
      type: 'set',
      collection: 'billing_records',
      id: `bill_demo_0${i + 1}`,
      data: {
        id: `bill_demo_0${i + 1}`,
        ownerUid: caller.uid,
        patientId: pat.id,
        mrn: pat.mrn,
        invoiceNumber: `INV-AURA-2026-0${i + 1}`,
        serviceDescription: `${doc.departmentName} Consultation (${doc.name})`,
        amountInr: 1200 + i * 350,
        insuranceStatus: i === 0 ? 'cashless_approved' : 'co_pay_due',
        paymentStatus: i === 0 ? 'paid' : 'pending',
      },
      serverTimestampFields: ['updatedAt'],
    });

    writes.push({
      type: 'set',
      collection: 'lab_reports',
      id: `rep_demo_0${i + 1}`,
      data: {
        id: `rep_demo_0${i + 1}`,
        ownerUid: caller.uid,
        patientId: pat.id,
        mrn: pat.mrn,
        reportName: `${doc.departmentName} Baseline Diagnostic Panel`,
        department: 'Diagnostics & Radiology',
        reportStatus: i === 2 ? 'released_to_portal' : i === 0 ? 'ready_at_desk' : 'processing',
        pickupDesk: 'Ground Floor Desk C',
      },
      serverTimestampFields: ['updatedAt'],
    });
  }

  writes.push({
    type: 'set',
    collection: 'followups',
    id: 'fu_demo_01',
    data: {
      id: 'fu_demo_01',
      ownerUid: caller.uid,
      patientId: DEMO_PATIENTS[2].id,
      patientName: DEMO_PATIENTS[2].fullName,
      appointmentId: 'apt_demo_03',
      department: 'General Medicine',
      followupDate: futureDateStr(14),
      status: 'scheduled',
      administrativeNotes: '14-day routine outpatient follow-up (synthetic record).',
    },
    serverTimestampFields: ['updatedAt'],
  });

  writes.push({
    type: 'set',
    collection: 'notifications',
    id: 'notif_demo_01',
    data: {
      id: 'notif_demo_01',
      ownerUid: caller.uid,
      patientId: DEMO_PATIENTS[0].id,
      channel: 'synthetic_in_app',
      title: 'Pre-Visit Preparation Reminder (Synthetic In-App)',
      message: 'Please arrive 20 minutes before your 09:00 AM Cardiology slot at East Wing Level 2.',
      read: false,
    },
    serverTimestampFields: ['createdAt'],
  });

  // 6. Approved Fictional Administrative Knowledge Documents
  const seedIso = new Date().toISOString();
  for (const kb of INITIAL_KNOWLEDGE_ARTICLES) {
    writes.push({
      type: 'set',
      collection: 'hospital_knowledge',
      id: kb.id,
      data: {
        id: kb.id,
        title: kb.title,
        category: kb.category,
        summary: kb.summary,
        details: kb.details,
        approvedContent: kb.approvedContent,
        hindiSummary: kb.hindiSummary,
        keywordsCsv: kb.keywords.join(', '),
        source: kb.source,
        version: kb.version,
        approvalStatus: kb.approvalStatus,
        ...(kb.procedureTag ? { procedureTag: kb.procedureTag } : {}),
        lastUpdatedAt: kb.lastUpdatedAt || seedIso,
      },
      serverTimestampFields: ['updatedAt'],
    });
  }

  // 7. Redacted Audit Event
  writes.push({
    type: 'set',
    collection: 'audit_logs',
    id: `aud_seed_${Date.now()}`,
    data: {
      id: `aud_seed_${Date.now()}`,
      ownerUid: caller.uid,
      actorLabel: caller.email || 'Authorized Staff',
      action: 'DEMO_HOSPITAL_SEEDED',
      entityType: 'seed',
      entityId: 'aura_demo_hospital',
      outcome: 'success',
      details: 'Seeded AURA Demo Hospital (5 departments, 10 doctors, 15 patients, 60 slots).',
    },
    serverTimestampFields: ['createdAt'],
  });

  // Commit in batches (Firestore commit limit is 500 writes; we have ~125)
  await fsCommitWrites(writes, caller.idToken);

  return {
    alreadySeeded: false,
    counts: {
      departments: DEMO_DEPARTMENTS.length,
      doctors: DEMO_DOCTORS.length,
      patients: DEMO_PATIENTS.length,
      slots: slotIds.length,
      knowledge: INITIAL_KNOWLEDGE_ARTICLES.length,
    },
  };
}
