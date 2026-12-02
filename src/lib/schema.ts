import type {
  DocumentFields,
  DocumentFieldValue,
  FieldSchemaMap,
  JsonSchemaProperty,
} from '@/api/types';
import { ru } from '@/i18n/ru';

export type ResolvedFieldKind = 'string' | 'integer' | 'number' | 'string_array';

export interface SchemaFieldDef {
  key: string;
  label: string;
  kind: ResolvedFieldKind;
  group: 'common' | 'specific' | 'other';
}

export interface GroupedSchemaFields {
  common: SchemaFieldDef[];
  specific: SchemaFieldDef[];
  other: SchemaFieldDef[];
}

export const COMMON_FIELD_ORDER: ReadonlyArray<string> = [
  'vin',
  'vehicle_model',
  'manufacture_year',
  'category',
  'color',
  'engine_model',
  'engine_number',
  'chassis_number',
  'body_number',
  'power_kw',
  'power_hp',
  'engine_volume_cm3',
  'engine_type',
  'eco_class',
  'max_mass',
  'unladen_mass',
];

export const SPECIFIC_FIELD_ORDER: ReadonlyArray<string> = [
  'plate_number',
  'vehicle_type',
  'owner_name',
  'owner_region',
  'owner_district',
  'owner_city',
  'owner_street',
  'owner_house',
  'special_marks',
  'manufacturer',
  'country',
  'approval_number',
  'export_country',
  'customs_td_number',
  'customs_restrictions',
  'owners_history',
  'status',
  'statement_number',
  'series_number',
  'pts_series_number',
  'issue_date',
  'statement_date',
  'issued_by',
];

const COMMON_INDEX = new Map(COMMON_FIELD_ORDER.map((k, idx) => [k, idx]));
const SPECIFIC_INDEX = new Map(SPECIFIC_FIELD_ORDER.map((k, idx) => [k, idx]));

export function resolveSchemaFieldKind(prop: JsonSchemaProperty): ResolvedFieldKind {
  const candidates = prop.type
    ? [{ type: prop.type, items: prop.items }]
    : (prop.anyOf ?? []).filter((branch) => branch.type !== 'null');

  for (const branch of candidates) {
    if (branch.type === 'integer') return 'integer';
    if (branch.type === 'number') return 'number';
    if (branch.type === 'array') return 'string_array';
    if (branch.type === 'string') return 'string';
  }

  return 'string';
}

export function groupSchemaFields(fieldSchema: FieldSchemaMap): GroupedSchemaFields {
  const common: SchemaFieldDef[] = [];
  const specific: SchemaFieldDef[] = [];
  const other: SchemaFieldDef[] = [];

  for (const [key, prop] of Object.entries(fieldSchema)) {
    const label = prop.description?.trim() || prop.title?.trim() || key;
    const kind = resolveSchemaFieldKind(prop);

    if (COMMON_INDEX.has(key)) {
      common.push({ key, label, kind, group: 'common' });
    } else if (SPECIFIC_INDEX.has(key)) {
      specific.push({ key, label, kind, group: 'specific' });
    } else {
      other.push({ key, label, kind, group: 'other' });
    }
  }

  common.sort((a, b) => (COMMON_INDEX.get(a.key) ?? 999) - (COMMON_INDEX.get(b.key) ?? 999));
  specific.sort((a, b) => (SPECIFIC_INDEX.get(a.key) ?? 999) - (SPECIFIC_INDEX.get(b.key) ?? 999));

  return { common, specific, other };
}

const VIN_TRANSLIT_MAP: Record<string, string> = {
  А: 'A',
  В: 'B',
  Е: 'E',
  К: 'K',
  М: 'M',
  Н: 'H',
  О: 'O',
  Р: 'P',
  С: 'C',
  Т: 'T',
  У: 'Y',
  Х: 'X',
  а: 'A',
  в: 'B',
  е: 'E',
  к: 'K',
  м: 'M',
  н: 'H',
  о: 'O',
  р: 'P',
  с: 'C',
  т: 'T',
  у: 'Y',
  х: 'X',
};

export function normalizeVinInput(raw: string): string {
  let out = '';
  for (const ch of raw) {
    out += VIN_TRANSLIT_MAP[ch] ?? ch;
  }
  return out.toUpperCase().replace(/[\s-]+/g, '');
}

export function isValidVin(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const normalized = normalizeVinInput(raw);
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(normalized)) {
    return false;
  }
  return /[A-Z]/.test(normalized) && /\d/.test(normalized);
}

export type FormFieldInputMap = Record<string, string | string[]>;

export function toFormDefaultValues(
  fields: DocumentFields,
  fieldSchema: FieldSchemaMap,
): FormFieldInputMap {
  const result: FormFieldInputMap = {};
  for (const [key, prop] of Object.entries(fieldSchema)) {
    const kind = resolveSchemaFieldKind(prop);
    const val = fields[key];

    if (kind === 'string_array') {
      if (Array.isArray(val)) {
        result[key] = val.map((item) => String(item));
      } else if (typeof val === 'string' && val.trim()) {
        result[key] = [val.trim()];
      } else {
        result[key] = [];
      }
    } else if (val === null || val === undefined) {
      result[key] = '';
    } else {
      result[key] = String(val);
    }
  }
  return result;
}

export function isFieldEmptyValue(
  value: string | string[] | DocumentFieldValue | undefined,
): boolean {
  if (value === null || value === undefined) return true;
  if (Array.isArray(value)) {
    return value.every((item) => item.trim().length === 0);
  }
  if (typeof value === 'string') {
    return value.trim().length === 0;
  }
  return false;
}

export interface BuildConfirmFieldsResult {
  fields: DocumentFields;
  clientErrors: Record<
    string,
    'vin_required' | 'vin_invalid' | 'integer_invalid' | 'number_invalid'
  >;
}

export function buildConfirmFields(
  values: FormFieldInputMap,
  fieldSchema: FieldSchemaMap,
): BuildConfirmFieldsResult {
  const fields: DocumentFields = {};
  const clientErrors: BuildConfirmFieldsResult['clientErrors'] = {};

  for (const [key, prop] of Object.entries(fieldSchema)) {
    const kind = resolveSchemaFieldKind(prop);
    const raw = values[key];

    if (kind === 'string_array') {
      const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
      const cleaned = list.map((item) => item.trim()).filter((item) => item.length > 0);
      fields[key] = cleaned.length > 0 ? cleaned : null;
      continue;
    }

    const strVal = typeof raw === 'string' ? raw.trim() : '';
    if (!strVal) {
      fields[key] = null;
      if (key === 'vin') {
        clientErrors.vin = 'vin_required';
      }
      continue;
    }

    if (kind === 'integer') {
      const normalized = strVal.replace(/\s+/g, '');
      if (!/^-?\d+$/.test(normalized)) {
        clientErrors[key] = 'integer_invalid';
        fields[key] = null;
        continue;
      }
      const parsed = Number.parseInt(normalized, 10);
      if (!Number.isSafeInteger(parsed)) {
        clientErrors[key] = 'integer_invalid';
        fields[key] = null;
        continue;
      }
      fields[key] = parsed;
      continue;
    }

    if (kind === 'number') {
      const normalized = strVal.replace(/\s+/g, '').replace(',', '.');
      const parsed = Number(normalized);
      if (!Number.isFinite(parsed)) {
        clientErrors[key] = 'number_invalid';
        fields[key] = null;
        continue;
      }
      fields[key] = parsed;
      continue;
    }

    if (key === 'vin') {
      const vin = normalizeVinInput(strVal);
      fields[key] = vin;
      if (!isValidVin(vin)) {
        clientErrors.vin = 'vin_invalid';
      }
      continue;
    }

    fields[key] = strVal;
  }

  return { fields, clientErrors };
}

export function buildSchemaFromFields(fields: DocumentFields): FieldSchemaMap {
  const schema: FieldSchemaMap = {};
  for (const [key, value] of Object.entries(fields)) {
    const description = ru.fieldLabels[key] ?? key;
    if (Array.isArray(value)) {
      schema[key] = { type: 'array', items: { type: 'string' }, description };
    } else if (typeof value === 'number') {
      schema[key] = { type: Number.isInteger(value) ? 'integer' : 'number', description };
    } else {
      schema[key] = { type: 'string', description };
    }
  }
  return schema;
}
