import type { GlucoseUnit, MealContext } from "./workflow";

export interface HealthRecord {
  id: string;
  type: "Blood glucose";
  value: number;
  unit: GlucoseUnit;
  context: MealContext;
  recordedAt: string;
}

export interface HealthRecordRepository {
  list(): HealthRecord[];
  save(record: Omit<HealthRecord, "id">): HealthRecord;
}

export function createSessionHealthRecordRepository(): HealthRecordRepository {
  const records: HealthRecord[] = [];
  let nextId = 1;

  return {
    list: () => records.map((record) => ({ ...record })),
    save: (record) => {
      const saved = { ...record, id: `session-${nextId}` };
      nextId += 1;
      records.unshift(saved);
      return { ...saved };
    },
  };
}