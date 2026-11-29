/**
 * Validate password policy matching backend `accounts.serializers.validate_password_policy`.
 */
export function validatePasswordInput(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be at most 128 characters long.';
  }
  if (/\s/.test(password)) {
    return 'Password must not contain whitespace.';
  }
  return null;
}
