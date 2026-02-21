/**
 * 基础测试 - 验证测试框架配置
 */

import { describe, it, expect } from 'vitest';

describe('测试环境验证', () => {
  it('应该能够运行基础测试', () => {
    expect(true).toBe(true);
  });

  it('应该能够进行数学运算', () => {
    expect(1 + 1).toBe(2);
  });
});
