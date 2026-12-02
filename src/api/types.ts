export type DocumentType = 'ПТС' | 'СТС' | 'ЭПТС';

export type DocumentFieldValue = string | number | string[] | null;

export type DocumentFields = Record<string, DocumentFieldValue>;

export interface JsonSchemaProperty {
  title?: string;
  description?: string;
  type?: string;
  items?: {
    type?: string;
  };
  anyOf?: Array<{
    type?: string;
    items?: {
      type?: string;
    };
  }>;
}

export type FieldSchemaMap = Record<string, JsonSchemaProperty>;

export interface RecognizedFileInfo {
  index: number;
  filename: string;
  side: 'front' | 'back' | 'unknown' | null;
  pages: number;
  lines: number;
}

export interface RecognizeResponse {
  document_type: DocumentType;
  detected_document_type: DocumentType | 'Неизвестно';
  files: RecognizedFileInfo[];
  warnings: string[];
  fields: DocumentFields;
  field_schema: FieldSchemaMap;
  confidence_score: number | null;
  scan_sha256: string;
}

export interface ConfirmDocumentRequest {
  document_type: DocumentType;
  fields: DocumentFields;
  scan_sha256?: string | null;
  confidence_score?: number | null;
}

export interface StoredDocumentRecord {
  id: string;
  document_type: DocumentType;
  vin: string | null;
  plate_number: string | null;
  owner_name: string | null;
  vehicle_model: string | null;
  fields: DocumentFields;
  confidence_score: number | null;
  created_at: string;
  semantic_indexed: boolean;
}

export interface ConfirmDocumentResponse {
  document: StoredDocumentRecord;
  indexing: {
    semantic: string;
  };
}

export type MatchType = 'exact' | 'partial' | 'semantic' | 'filter';

export interface VehicleSearchMatch {
  document_id: string;
  document_type: DocumentType;
  match_type: MatchType;
  score: number;
}

export interface VehicleSummary {
  vin: string | null;
  name: string | null;
  vehicle_type: string | null;
  plate_number: string | null;
  owner_name: string | null;
  document_types: DocumentType[];
  documents_count: number;
}

export interface VehicleSearchHit extends VehicleSummary {
  score: number;
  matches: VehicleSearchMatch[];
}

export interface SemanticSearchStatus {
  status: 'not_requested' | 'ok' | 'no_embeddings' | 'disabled';
  documents_indexed?: number;
  documents_without_embedding?: number;
}

export interface VehicleSearchResponse {
  query: Record<string, string | null | undefined>;
  semantic: SemanticSearchStatus;
  count: number;
  vehicles: VehicleSearchHit[];
}

export interface VehicleSearchParams {
  q?: string;
  vin?: string;
  plate_number?: string;
  owner_name?: string;
  document_type?: DocumentType | '';
  limit?: number;
}

export type TrackingStatus = 'not_on_route' | 'on_time' | 'delayed';

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface VehicleStatusResponse {
  vin: string;
  vehicle: VehicleSummary | null;
  status: TrackingStatus;
  status_label: string;
  route_id: string | null;
  location: GeoPoint | null;
  elapsed_minutes: number | null;
  checked_at: string;
}

export type MaintenanceStatus = 'ok' | 'due_soon' | 'overdue';

export interface ExternalVehicleInfo {
  vin?: string;
  name: string | null;
  vehicle_type: string | null;
  pretrip_passed: boolean;
  maintenance_status: MaintenanceStatus;
  next_due_date: string | null;
}

export interface EligibilityInfo {
  allowed: boolean;
  reasons: string[];
  warnings: string[];
}

export interface RoutePlace {
  name: string;
  latitude: number;
  longitude: number;
}

export interface RouteWaypoint extends GeoPoint {
  elapsed_minutes: number;
}

export interface RouteInfo {
  id: string;
  name: string;
  planned_minutes: number;
  already_sent: boolean;
  start: RoutePlace;
  destination: RoutePlace;
  points: RouteWaypoint[];
}

export interface VehicleRoutesResponse {
  vin: string;
  vehicle: ExternalVehicleInfo | null;
  eligibility: EligibilityInfo;
  routes: RouteInfo[];
}

export interface DispatchRequest {
  route_id: string;
}

export interface DispatchResponse {
  dispatch_id: string;
  vin: string;
  route_id: string;
  status: 'sent';
  external_dispatch_id: string;
  dispatched_at: string;
  warnings: string[];
}

export type DispatchLogStatus = 'pending' | 'sent' | 'failed';

export interface DispatchLogEntry {
  dispatch_id: string;
  route_id: string;
  status: DispatchLogStatus;
  external_dispatch_id: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

export interface HealthComponentDatabase {
  status: 'ok' | 'error';
  detail?: string;
}

export interface HealthComponentOcr {
  status: 'ok' | 'error';
  engine: 'paddle' | 'vision' | string;
  state: 'not_loaded' | 'ready' | 'unavailable' | string;
  detail?: string;
  model?: {
    name: string;
    available: boolean;
    hint: string | null;
  };
}

export interface HealthComponentLlm {
  status: 'ok' | 'error';
  reachable: boolean;
  host?: string;
  detail?: string;
  chat_model?: {
    name: string;
    available: boolean;
  };
  embedding_model?: {
    name: string;
    available: boolean;
    hint: string | null;
  };
}

export interface HealthComponentExternal {
  status: 'ok' | 'error';
  vehicles?: number;
  routes?: number;
  detail?: string;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  components: {
    database: HealthComponentDatabase;
    ocr: HealthComponentOcr;
    llm: HealthComponentLlm;
    external_system: HealthComponentExternal;
  };
}

export type ApiErrorCode =
  | 'not_found'
  | 'conflict'
  | 'payload_too_large'
  | 'unsupported_format'
  | 'validation_failed'
  | 'unreadable_scan'
  | 'not_eligible'
  | 'bad_gateway'
  | 'dependency_unavailable'
  | 'busy'
  | 'timeout'
  | 'network_error'
  | 'aborted'
  | 'unknown_error';

export interface ApiErrorDetails {
  existing_document_id?: string;
  fields?: string[];
  unknown_fields?: string[];
  reasons?: string[];
  max_files?: number;
  received?: number;
  validation?: Array<{ loc: Array<string | number>; msg: string; type: string }>;
  [key: string]: unknown;
}
