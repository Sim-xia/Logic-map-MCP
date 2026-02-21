/**
 * Schema regression tests: projectId should not be stripped by AJV removeAdditional
 */

import { describe, it, expect } from 'vitest';
import { validateToolParams } from '../../src/schemas/index.js';

describe('tool schema projectId', () => {
  it('queryNode should preserve projectId', () => {
    const params: any = { id: 'node-a', projectId: 'my-project' };

    const result = validateToolParams('queryNode', params);

    expect(result.valid).toBe(true);
    expect(params.projectId).toBe('my-project');
  });

  it('searchNodes should preserve projectId', () => {
    const params: any = { query: 'auth', projectId: 'my-project' };

    const result = validateToolParams('searchNodes', params);

    expect(result.valid).toBe(true);
    expect(params.projectId).toBe('my-project');
  });

  it('linkNodes should preserve projectId', () => {
    const params: any = {
      projectId: 'my-project',
      from: 'node-a',
      to: 'node-b',
      type: 'calls'
    };

    const result = validateToolParams('linkNodes', params);

    expect(result.valid).toBe(true);
    expect(params.projectId).toBe('my-project');
  });

  it('unlinkNodes should preserve projectId', () => {
    const params: any = {
      projectId: 'my-project',
      from: 'node-a',
      to: 'node-b',
      type: 'calls'
    };

    const result = validateToolParams('unlinkNodes', params);

    expect(result.valid).toBe(true);
    expect(params.projectId).toBe('my-project');
  });

  it('removeNode should preserve projectId', () => {
    const params: any = { projectId: 'my-project', id: 'node-a' };

    const result = validateToolParams('removeNode', params);

    expect(result.valid).toBe(true);
    expect(params.projectId).toBe('my-project');
  });
});
