import { DeviceTag } from '../DeviceTag';

describe('DeviceTag', () => {
  describe('create()', () => {
    it('stores all supplied props', () => {
      // Arrange
      const props = { id: 'tag-id-1', deviceId: 'dev-1', key: 'env', value: 'prod' };

      // Act
      const tag = DeviceTag.create(props);

      // Assert
      expect(tag.id).toBe('tag-id-1');
      expect(tag.deviceId).toBe('dev-1');
      expect(tag.key).toBe('env');
      expect(tag.value).toBe('prod');
    });
  });

  describe('new()', () => {
    it('generates a non-empty id', () => {
      const tag = DeviceTag.new('dev-1', 'region', 'us-east-1');
      expect(tag.id).toBeTruthy();
    });

    it('assigns a unique id on successive calls', () => {
      const a = DeviceTag.new('dev-1', 'k', 'v');
      const b = DeviceTag.new('dev-1', 'k', 'v');
      expect(a.id).not.toBe(b.id);
    });

    it('sets deviceId, key, and value correctly', () => {
      const tag = DeviceTag.new('device-abc', 'tier', 'core');
      expect(tag.deviceId).toBe('device-abc');
      expect(tag.key).toBe('tier');
      expect(tag.value).toBe('core');
    });
  });
});
