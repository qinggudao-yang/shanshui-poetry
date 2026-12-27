/** Stable identifiers live outside the hot render loop. An entity can appear in multiple places. */
export type Content = Readonly<{ id: string; kind: string; title: string }>;
export type Placement = Readonly<{ id: string; content: string; parent?: string }>;
export type Relation = Readonly<{ type: string; target: string }>;

export class Catalog {
  private readonly records = new Map<string, Content>();
  private readonly places: Placement[] = [];
  private readonly indices = new Map<string, number>();
  private readonly locations = new Map<string, number[]>();
  private readonly links = new Map<string, Relation[]>();
  define(record: Content) {
    if (!record.id || !record.kind || !record.title || this.records.has(record.id))
      throw Error('Invalid or duplicate content ' + record.id);
    this.records.set(record.id, Object.freeze(record));
  }
  place(p: Placement) {
    if (
      !p.id ||
      !this.records.has(p.content) ||
      this.indices.has(p.id) ||
      (p.parent !== undefined && !this.indices.has(p.parent))
    )
      throw Error('Invalid placement ' + p.id);
    const index = this.places.push(Object.freeze(p)) - 1;
    this.indices.set(p.id, index);
    if (p.id !== p.content || this.locations.has(p.content)) {
      let list = this.locations.get(p.content);
      if (!list) {
        const primary = this.indices.get(p.content);
        list = primary !== undefined && this.places[primary].content === p.content ? [primary] : [];
        this.locations.set(p.content, list);
      }
      list.push(index);
    }
    return index;
  }
  connect(from: string, type: string, target: string) {
    if (!type || !this.records.has(from) || !this.records.has(target)) throw Error('Invalid relation');
    const list = this.links.get(from) ?? [];
    if (!list.some((r) => r.type === type && r.target === target)) list.push({ type, target });
    this.links.set(from, list);
  }
  linksFrom(id: string): readonly Relation[] {
    return this.links.get(id) ?? [];
  }
  get(id: string) {
    return this.records.get(id);
  }
  slot(id: string) {
    return this.indices.get(id);
  }
  at(index: number): Placement | undefined {
    return this.places[index];
  }
  positions(id: string): readonly number[] {
    const primary = this.slot(id);
    return (
      this.locations.get(id) ?? (primary !== undefined && this.at(primary)?.content === id ? [primary] : [])
    );
  }
  get size() {
    return this.places.length;
  }
}
