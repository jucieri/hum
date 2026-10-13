export class NodePool {
  private readonly sources = new Map<AudioScheduledSourceNode, boolean>();
  private readonly nodes = new Set<AudioNode>();
  private disposed = false;
  private readonly releases = new Map<AudioNode, (() => void)[]>();
  constructor(private readonly deferCleanup = false) {}
  releaseWith(node: AudioNode, release: () => void): void {
    const callbacks = this.releases.get(node) ?? [];
    callbacks.push(release);
    this.releases.set(node, callbacks);
  }
  private release(node: AudioNode): void {
    for (const callback of this.releases.get(node) ?? []) callback();
    this.releases.delete(node);
  }
  track<T extends AudioNode>(node: T): T {
    this.nodes.add(node);
    return node;
  }
  source<T extends AudioScheduledSourceNode>(node: T, oscillator = false): T {
    this.sources.set(node, oscillator);
    this.track(node);
    node.onended = () => {
      this.sources.delete(node);
      if (!this.deferCleanup) {
        node.disconnect();
        this.nodes.delete(node);
      }
    };
    return node;
  }
  get oscillators(): number {
    return [...this.sources.values()].filter(Boolean).length;
  }
  group<T>(create: () => T): T {
    const before = new Set(this.nodes);
    const result = create();
    // Offline ended callbacks run on a different clock than sample rendering.
    // Keep filter tails connected until the complete render is disposed.
    if (this.deferCleanup) return result;
    const members = [...this.nodes].filter((node) => !before.has(node));
    const sources = [...this.sources.keys()].filter(
      (node) => !before.has(node),
    );
    let remaining = sources.length;
    for (const source of sources) {
      const prior = source.onended;
      source.onended = (event) => {
        prior?.call(source, event);
        if (--remaining === 0)
          for (const node of members) {
            this.release(node);
            node.disconnect();
            this.nodes.delete(node);
          }
      };
    }
    return result;
  }
  stopAt(time: number): void {
    for (const source of this.sources.keys()) {
      try {
        source.stop(time);
      } catch {
        /* Already stopped. */
      }
    }
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const node of this.releases.keys()) this.release(node);
    this.stopAt(0);
    for (const node of this.nodes) node.disconnect();
    this.sources.clear();
    this.nodes.clear();
  }
}
