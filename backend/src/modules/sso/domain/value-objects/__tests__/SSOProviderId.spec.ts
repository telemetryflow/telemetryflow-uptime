import { SSOProviderId } from '../SSOProviderId';

describe('SSOProviderId', () => {
  describe('create', () => {
    it('should create with a known provider value', () => {
      // Arrange / Act
      const id = SSOProviderId.create('google');

      // Assert
      expect(id.value).toBe('google');
    });

    it('should trim whitespace and lowercase the value', () => {
      // Arrange / Act
      const id = SSOProviderId.create('  GitHub  ');

      // Assert
      expect(id.value).toBe('github');
    });

    it('should throw when value is empty string', () => {
      // Arrange / Act / Assert
      expect(() => SSOProviderId.create('')).toThrow('SSO provider ID cannot be empty');
    });

    it('should throw when value is whitespace only', () => {
      expect(() => SSOProviderId.create('   ')).toThrow('SSO provider ID cannot be empty');
    });

    it('should throw when value exceeds 50 characters', () => {
      const longValue = 'a'.repeat(51);
      expect(() => SSOProviderId.create(longValue)).toThrow(
        'SSO provider ID must not exceed 50 characters',
      );
    });

    it('should accept exactly 50 characters after trimming', () => {
      const exactValue = 'a'.repeat(50);
      const id = SSOProviderId.create(exactValue);
      expect(id.value).toBe(exactValue);
    });

    it('should accept custom provider strings (not just built-in list)', () => {
      const id = SSOProviderId.create('my-custom-idp');
      expect(id.value).toBe('my-custom-idp');
    });
  });

  describe('reconstitute', () => {
    it('should restore value without any transformation', () => {
      // reconstitute skips validation and preserves the stored value as-is
      const id = SSOProviderId.reconstitute('GOOGLE');
      expect(id.value).toBe('GOOGLE');
    });

    it('should allow reconstituting an already-lowercase stored value', () => {
      const id = SSOProviderId.reconstitute('okta');
      expect(id.value).toBe('okta');
    });
  });

  describe('equals', () => {
    it('should return true for two instances with the same value', () => {
      const a = SSOProviderId.create('github');
      const b = SSOProviderId.create('github');
      expect(a.equals(b)).toBe(true);
    });

    it('should return false for two instances with different values', () => {
      const a = SSOProviderId.create('github');
      const b = SSOProviderId.create('google');
      expect(a.equals(b)).toBe(false);
    });
  });

  describe('toString', () => {
    it('should return the underlying string value', () => {
      const id = SSOProviderId.create('microsoft');
      expect(id.toString()).toBe('microsoft');
    });
  });
});
