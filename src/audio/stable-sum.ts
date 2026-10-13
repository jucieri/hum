interface Branch {
  node: AudioNode;
  parent?: Branch;
  left?: Branch;
  right?: Branch;
}

// Two-input sums have a fixed floating-point grouping, unlike a wide fan-in.
// QUESTION(Q9): Preserve the waveform without quantizing test samples.
export class StableSum {
  private root?: Branch;
  private readonly leaves = new Map<AudioNode, Branch>();
  constructor(
    private readonly context: BaseAudioContext,
    private readonly destination: AudioNode,
  ) {}
  add(node: AudioNode): () => void {
    const leaf: Branch = { node };
    this.leaves.set(node, leaf);
    if (this.root) {
      const branch: Branch = {
        node: this.context.createGain(),
        left: this.root,
        right: leaf,
      };
      this.root.node.disconnect(this.destination);
      this.root.node.connect(branch.node);
      leaf.node.connect(branch.node);
      this.root.parent = branch;
      leaf.parent = branch;
      this.root = branch;
    } else this.root = leaf;
    this.root.node.connect(this.destination);
    return () => this.remove(node);
  }
  private remove(node: AudioNode): void {
    const leaf = this.leaves.get(node);
    if (!leaf) return;
    this.leaves.delete(node);
    const parent = leaf.parent;
    if (!parent) {
      node.disconnect(this.destination);
      this.root = undefined;
      return;
    }
    const sibling = parent.left === leaf ? parent.right! : parent.left!;
    const grandparent = parent.parent;
    node.disconnect(parent.node);
    sibling.node.disconnect(parent.node);
    parent.node.disconnect();
    sibling.parent = grandparent;
    if (grandparent) {
      if (grandparent.left === parent) grandparent.left = sibling;
      else grandparent.right = sibling;
      sibling.node.connect(grandparent.node);
    } else {
      this.root = sibling;
      sibling.node.connect(this.destination);
    }
  }
  dispose(): void {
    for (const node of [...this.leaves.keys()]) this.remove(node);
  }
}
