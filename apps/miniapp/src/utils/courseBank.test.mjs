import test from 'node:test'
import assert from 'node:assert/strict'
import { grade } from './courseBank.ts'
import { grade as web } from '../../../web/utils/courseBank.ts'

test('和网站判分一致', () => {
  // 场景：各题型输入相同，两端结果和编码相同（issue #115）
  for (const args of [
    [{ type: 'single', choices: [1] }, [1]],
    [{ type: 'multi', choices: [0, 2] }, [2, 0]],
    [{ type: 'multi', choices: [0, 2] }, [0]],
    [{ type: 'judge', judge: true }, [0]],
    [{ type: 'blank', blanks: [['a', 'b']] }, [], [' ｂ ']],
    [{ type: 'short' }, [0]],
    [{ type: 'essay' }, [1]],
    [{ type: 'open' }, [2]],
  ])
    assert.deepEqual(grade(...args), web(...args))
})
