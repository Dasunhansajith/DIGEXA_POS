export interface PasswordStrengthChecks {
  minLength: boolean
  maxLengthOk: boolean
  hasUpper: boolean
  hasLower: boolean
  hasDigit: boolean
}

export const evaluatePasswordStrength = (password: string): PasswordStrengthChecks => ({
  minLength: password.length >= 8,
  maxLengthOk: password.length <= 128,
  hasUpper: /[A-Z]/.test(password),
  hasLower: /[a-z]/.test(password),
  hasDigit: /\d/.test(password),
})

export const validateStrongPassword = (password: string): string | null => {
  if (!password) {
    return 'Password is required.'
  }
  const checks = evaluatePasswordStrength(password)
  if (!checks.minLength) {
    return 'Password must be at least 8 characters long.'
  }
  if (!checks.maxLengthOk) {
    return 'Password cannot exceed 128 characters.'
  }
  if (!checks.hasUpper || !checks.hasLower || !checks.hasDigit) {
    return 'Password must include at least one uppercase letter, one lowercase letter, and one digit.'
  }
  return null
}

