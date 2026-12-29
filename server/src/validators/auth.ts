import { z } from 'zod'

export const sendCodeSchema = z.object({
  phone: z.string().regex(/^\d{5,15}$/, '手机号格式不正确'),
  countryCode: z.string().min(1, '国家码不能为空'),
})

export const setPasswordSchema = z.object({
  password: z.string().min(8, '密码至少8位'),
  currentPassword: z.string().optional(),
})

export const forgotPasswordSchema = z.object({
  email: z.string().email('邮箱格式不正确'),
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1, '重置令牌不能为空'),
  password: z.string().min(8, '新密码至少8位'),
})
