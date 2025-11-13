import { StreamOrchestratorNode } from './StreamOrchestratorNode';

describe('StreamOrchestratorNode', () => {
  describe('emit and next', () => {
    it('should emit and retrieve items', async () => {
      const node = new StreamOrchestratorNode<string, Record<string, unknown>>();
      node.emit('item1');
      node.emit('item2');
      node.close();

      const result1 = await node.next({});
      expect(result1.done).toBe(false);
      expect(result1.value).toBe('item1');

      const result2 = await node.next({});
      expect(result2.done).toBe(false);
      expect(result2.value).toBe('item2');

      const result3 = await node.next({});
      expect(result3.done).toBe(true);
    });

    it('should handle empty node', async () => {
      const node = new StreamOrchestratorNode<number, Record<string, unknown>>();
      node.close();

      const result = await node.next({});
      expect(result.done).toBe(true);
    });
  });

  describe('branching', () => {
    it('should support single-level branching', async () => {
      const node = new StreamOrchestratorNode<string, Record<string, unknown>>();
      node.emit('parent1');

      const child = node.branch();
      child.emit('child1');
      child.emit('child2');
      child.close();

      node.emit('parent2');
      node.close();

      const results: string[] = [];
      let result = await node.next({});
      while (!result.done) {
        results.push(result.value);
        result = await node.next({});
      }

      expect(results).toEqual(['parent1', 'child1', 'child2', 'parent2']);
    });

    it('should support nested branching', async () => {
      const node = new StreamOrchestratorNode<string, Record<string, unknown>>();
      node.emit('root');

      const child1 = node.branch();
      child1.emit('child1');

      const grandchild = child1.branch();
      grandchild.emit('grandchild1');
      grandchild.emit('grandchild2');
      grandchild.close();

      child1.emit('child2');
      child1.close();

      node.emit('root2');
      node.close();

      const results: string[] = [];
      let result = await node.next({});
      while (!result.done) {
        results.push(result.value);
        result = await node.next({});
      }

      expect(results).toEqual(['root', 'child1', 'grandchild1', 'grandchild2', 'child2', 'root2']);
    });

    it('should support multiple branches', async () => {
      const node = new StreamOrchestratorNode<string, Record<string, unknown>>();
      node.emit('root1');

      const branch1 = node.branch();
      branch1.emit('branch1-item1');
      branch1.emit('branch1-item2');
      branch1.close();

      const branch2 = node.branch();
      branch2.emit('branch2-item1');
      branch2.close();

      node.emit('root2');
      node.close();

      const results: string[] = [];
      let result = await node.next({});
      while (!result.done) {
        results.push(result.value);
        result = await node.next({});
      }

      expect(results).toEqual([
        'root1',
        'branch1-item1',
        'branch1-item2',
        'branch2-item1',
        'root2',
      ]);
    });
  });

  describe('accumulator passing', () => {
    it('should accept accumulator parameter', async () => {
      const node = new StreamOrchestratorNode<number, { count: number }>();
      node.emit(1);
      node.close();

      const acc = { count: 0 };
      const result = await node.next(acc);

      expect(result.done).toBe(false);
      expect(result.value).toBe(1);
    });
  });

  describe('edge cases', () => {
    it('should handle closing before emitting', async () => {
      const node = new StreamOrchestratorNode<string, Record<string, unknown>>();
      node.close();

      const result = await node.next({});
      expect(result.done).toBe(true);
    });

    it('should handle branch closed before parent', async () => {
      const node = new StreamOrchestratorNode<string, Record<string, unknown>>();
      const child = node.branch();
      child.emit('child-item');
      child.close();

      node.emit('parent-item');
      node.close();

      const results: string[] = [];
      let result = await node.next({});
      while (!result.done) {
        results.push(result.value);
        result = await node.next({});
      }

      expect(results).toEqual(['child-item', 'parent-item']);
    });

    it('should handle complex types', async () => {
      interface TestData {
        id: number;
        message: string;
      }

      const node = new StreamOrchestratorNode<TestData, Record<string, unknown>>();
      const data1: TestData = { id: 1, message: 'test1' };
      const data2: TestData = { id: 2, message: 'test2' };

      node.emit(data1);
      node.emit(data2);
      node.close();

      const result1 = await node.next({});
      expect(result1.value).toEqual(data1);

      const result2 = await node.next({});
      expect(result2.value).toEqual(data2);

      const result3 = await node.next({});
      expect(result3.done).toBe(true);
    });
  });
});
