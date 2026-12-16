import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeBookIsbn, parseBookCents, reservationTime, scannedBookIsbn } from './rules.ts'

test('扫描只接受校验通过的书籍 EAN-13 条码', () => {
  assert.equal(scannedBookIsbn('EAN_13', '9780132350884'), '9780132350884')
  assert.equal(scannedBookIsbn('QR_CODE', '9780132350884'), null)
  assert.equal(scannedBookIsbn('EAN_13', '9780132350885'), null)
  assert.equal(scannedBookIsbn('EAN_13', '4006381333931'), null)
})

test('手输 ISBN-10 时校验并转换为 ISBN-13', () => {
  assert.equal(normalizeBookIsbn('０-８０４４-２９５７-Ｘ'), '9780804429573')
  assert.equal(normalizeBookIsbn('0-8044-2957-1'), null)
})

test('价格以分提交并满足服务端的精度和范围', () => {
  assert.equal(parseBookCents('0'), 0)
  assert.equal(parseBookCents('12.09'), 1209)
  assert.equal(parseBookCents('１０００．００'), 100000)
  assert.equal(parseBookCents('1000.01'), null)
  assert.equal(parseBookCents('0.001'), null)
  assert.equal(parseBookCents(''), null)
})

test('预订到期时剩余时间归零', () => {
  const deadline = '2026-11-25T12:00:00.000Z'
  const expiry = Date.parse(deadline)
  assert.equal(reservationTime(deadline, expiry - 1), 1)
  assert.equal(reservationTime(deadline, expiry), 0)
  assert.equal(reservationTime(deadline, expiry + 1000), 0)
})
