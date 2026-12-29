import { sendCode, verifyCode } from '../verificationCode.js'
import { describe, it, expect } from 'vitest'

describe('verificationCode', () => {
  it('generates and verifies a 6-digit code', () => {
    const result = sendCode('13800138000', '+86')
    expect('code' in result).toBe(true)
    if (!('code' in result)) return
    const code = result.code!
    expect(code).toMatch(/^\d{6}$/)

    const v = verifyCode('13800138000', '+86', code)
    expect(v).toBe(true)
  })

  it('rejects wrong code', () => {
    sendCode('13900139000', '+86')
    const v = verifyCode('13900139000', '+86', '000000')
    expect(typeof v).toBe('string')
  })

  it('rejects expired/nonexistent code', () => {
    const v = verifyCode('99999999999', '+86', '123456')
    expect(v).toBe('请先获取验证码')
  })
})
