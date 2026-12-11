import { getFirebaseConfig } from '../auth/firebaseTokenVerifier.ts';

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { mapValue: { fields: Record<string, FirestoreValue> } }
  | { arrayValue: { values: FirestoreValue[] } };

export interface FirestoreRawDoc {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

export interface FirestorePrecondition {
  exists?: boolean;
  updateTime?: string;
}

export interface FirestoreWriteOp {
  type: 'set' | 'delete';
  collection: string;
  id: string;
  data?: Record<string, unknown>;
  serverTimestampFields?: string[];
  precondition?: FirestorePrecondition;
}

function getBaseDocsUrl(): string {
  const cfg = getFirebaseConfig();
  const dbId = cfg.firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents`;
}

function getDbRootPath(): string {
  const cfg = getFirebaseConfig();
  const dbId = cfg.firestoreDatabaseId || '(default)';
  return `projects/${cfg.projectId}/databases/${dbId}/documents`;
}

export function encodeFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (val instanceof Date) {
    return { timestampValue: val.toISOString() };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => encodeFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = encodeFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function decodeFirestoreValue(val: FirestoreValue): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => decodeFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function decodeDoc<T = Record<string, unknown>>(
  raw: FirestoreRawDoc
): (T & { _updateTime?: string }) | null {
  if (!raw || !raw.fields) return null;
  const obj: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw.fields)) {
    obj[k] = decodeFirestoreValue(v);
  }
  if (!obj.id && raw.name) {
    const segs = raw.name.split('/');
    obj.id = segs[segs.length - 1];
  }
  if (raw.updateTime) {
    obj._updateTime = raw.updateTime;
  }
  return obj as T & { _updateTime?: string };
}

function buildHeaders(idToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  return headers;
}

export class FirestoreHttpError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'FirestoreHttpError';
    this.status = status;
    this.code = code;
  }
}

async function parseErrorResponse(res: Response): Promise<FirestoreHttpError> {
  let msg = `Firestore request failed (${res.status})`;
  let code: string | undefined;
  try {
    const body = (await res.json()) as {
      error?: { message?: string; status?: string };
    };
    if (body.error?.message) msg = body.error.message;
    if (body.error?.status) code = body.error.status;
  } catch {
    // ignore json parse failure
  }
  return new FirestoreHttpError(res.status, msg, code);
}

export async function fsGetDoc<T = Record<string, unknown>>(
  collection: string,
  id: string,
  idToken?: string,
  transaction?: string
): Promise<(T & { _updateTime?: string }) | null> {
  const url = new URL(`${getBaseDocsUrl()}/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`);
  if (transaction) {
    url.searchParams.set('transaction', transaction);
  }
  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: buildHeaders(idToken),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw await parseErrorResponse(res);
  const raw = (await res.json()) as FirestoreRawDoc;
  return decodeDoc<T>(raw);
}

export async function fsListCollection<T = Record<string, unknown>>(
  collection: string,
  idToken?: string,
  pageSize = 100
): Promise<(T & { _updateTime?: string })[]> {
  return fsRunQuery<T>(collection, [], idToken, { limit: pageSize });
}

export interface QueryFilter {
  field: string;
  op: 'EQUAL' | 'GREATER_THAN_OR_EQUAL' | 'LESS_THAN_OR_EQUAL' | 'IN';
  value: unknown;
}

export async function fsRunQuery<T = Record<string, unknown>>(
  collection: string,
  filters: QueryFilter[],
  idToken?: string,
  options?: { orderByField?: string; direction?: 'ASCENDING' | 'DESCENDING'; limit?: number }
): Promise<(T & { _updateTime?: string })[]> {
  const url = `${getBaseDocsUrl()}:runQuery`;
  const where =
    filters.length === 1
      ? {
          fieldFilter: {
            field: { fieldPath: filters[0].field },
            op: filters[0].op,
            value: encodeFirestoreValue(filters[0].value),
          },
        }
      : filters.length > 1
      ? {
          compositeFilter: {
            op: 'AND',
            filters: filters.map((f) => ({
              fieldFilter: {
                field: { fieldPath: f.field },
                op: f.op,
                value: encodeFirestoreValue(f.value),
              },
            })),
          },
        }
      : undefined;

  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: collection }],
    limit: options?.limit ?? 100,
  };
  if (where) structuredQuery.where = where;
  if (options?.orderByField) {
    structuredQuery.orderBy = [
      {
        field: { fieldPath: options.orderByField },
        direction: options.direction ?? 'DESCENDING',
      },
    ];
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(idToken),
    body: JSON.stringify({ structuredQuery }),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  const rows = (await res.json()) as Array<{ document?: FirestoreRawDoc }>;
  return rows
    .map((r) => (r.document ? decodeDoc<T>(r.document) : null))
    .filter((x): x is T & { _updateTime?: string } => x !== null);
}

export async function fsBeginTransaction(idToken: string): Promise<string> {
  const url = `${getBaseDocsUrl()}:beginTransaction`;
  const res = await fetch(url, {
    method: 'POST',
    headers: buildHeaders(idToken),
    body: JSON.stringify({ options: { readWrite: {} } }),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  const json = (await res.json()) as { transaction: string };
  return json.transaction;
}

export async function fsCommitWrites(
  writes: FirestoreWriteOp[],
  idToken: string,
  transaction?: string
): Promise<void> {
  const root = getDbRootPath();
  const formattedWrites: Record<string, unknown>[] = [];

  for (const w of writes) {
    const docName = `${root}/${w.collection}/${w.id}`;
    if (w.type === 'delete') {
      const op: Record<string, unknown> = { delete: docName };
      if (w.precondition) op.currentDocument = w.precondition;
      formattedWrites.push(op);
      continue;
    }

    const TIMESTAMP_FIELD_NAMES = new Set([
      'createdAt',
      'updatedAt',
      'checkedInAt',
      'executedAt',
    ]);

    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(w.data || {})) {
      if (v !== undefined && !w.serverTimestampFields?.includes(k)) {
        if (TIMESTAMP_FIELD_NAMES.has(k) && typeof v === 'string') {
          fields[k] = { timestampValue: v };
        } else {
          fields[k] = encodeFirestoreValue(v);
        }
      }
    }

    const op: Record<string, unknown> = {
      update: {
        name: docName,
        fields,
      },
    };
    if (w.precondition) {
      op.currentDocument = w.precondition;
    }
    if (w.serverTimestampFields && w.serverTimestampFields.length > 0) {
      op.updateTransforms = w.serverTimestampFields.map((fieldPath) => ({
        fieldPath,
        setToServerValue: 'REQUEST_TIME',
      }));
    }
    formattedWrites.push(op);
  }

  const url = `${getBaseDocsUrl()}:commit`;
  const payload: Record<string, unknown> = { writes: formattedWrites };
  if (transaction) payload.transaction = transaction;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: buildHeaders(idToken),
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) throw await parseErrorResponse(res);
  } finally {
    clearTimeout(timer);
  }
}

export async function fsCommitWithIdempotency(params: {
  idempotencyKey: string;
  ownerUid: string;
  operation: string;
  idToken: string;
  buildWrites: (tx?: string) => Promise<{ resultId: string; writes: FirestoreWriteOp[] }>;
}): Promise<{ alreadyCompleted: boolean; resultId: string }> {
  const safeKey = params.idempotencyKey.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  const existingKey = await fsGetDoc<{ resultId: string }>(
    'idempotency_keys',
    safeKey,
    params.idToken
  );
  if (existingKey) {
    return { alreadyCompleted: true, resultId: existingKey.resultId };
  }

  try {
    const tx = await fsBeginTransaction(params.idToken);
    const { resultId, writes } = await params.buildWrites(tx);
    const allWrites: FirestoreWriteOp[] = [
      ...writes,
      {
        type: 'set',
        collection: 'idempotency_keys',
        id: safeKey,
        data: {
          id: safeKey,
          ownerUid: params.ownerUid,
          operation: params.operation,
          resultId,
        },
        serverTimestampFields: ['createdAt'],
        precondition: { exists: false },
      },
    ];
    await fsCommitWrites(allWrites, params.idToken, tx);
    return { alreadyCompleted: false, resultId };
  } catch (err) {
    // Reconcile on timeout or conflict before reporting failure
    const reconciled = await fsGetDoc<{ resultId: string }>(
      'idempotency_keys',
      safeKey,
      params.idToken
    ).catch(() => null);
    if (reconciled) {
      return { alreadyCompleted: true, resultId: reconciled.resultId };
    }
    throw err;
  }
}
