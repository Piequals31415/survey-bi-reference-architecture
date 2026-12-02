import type { SourceKind } from '../charts/ArchitectureDiagram';
import type { Tone } from '../design/components';

/** A field of the simulated connection form. Nothing is sent or stored. */
export interface AuthField {
  id: string;
  label: string;
  /** Prefilled, obviously fake demo value. */
  value: string;
  secret?: boolean;
}

export interface SourceObject {
  id: string;
  label: string;
  records: number;
}

export interface MappingRow {
  object: string;
  source: string;
  target: string;
  tags: { label: string; tone: Tone }[];
}

export interface Connector {
  id: string;
  name: string;
  /** Short name for the architecture diagram. */
  short: string;
  category: string;
  kind: SourceKind;
  auth: { method: string; fields: AuthField[] };
  objects: SourceObject[];
  mapping: MappingRow[];
}

/** A source connected in the demo (shown in the architecture, never contacted). */
export interface DemoSource {
  connectorId: string;
  zone: 'a' | 'b';
  label: string;
  kind: SourceKind;
  records: number;
}
