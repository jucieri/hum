export class NodePool {
  private readonly sources = new Map<AudioScheduledSourceNode, boolean>();
  private readonly nodes = new Set<AudioNode>();
  private disposed = false;
  constructor(private readonly deferCleanup = false) {}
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
        // This source has ended; other voices keep their connections.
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
            // Every source in this voice has ended; detach only its own nodes.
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
    this.stopAt(0);
    // All sources in this module have been stopped before its nodes are detached.
    for (const node of this.nodes) node.disconnect();
    this.sources.clear();
    this.nodes.clear();
  }
}
