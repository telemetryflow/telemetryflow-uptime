import {
  DashboardVariable,
  DashboardVariableProps,
  VariableType,
} from '../DashboardVariable';

const validProps: DashboardVariableProps = {
  name: 'my_var',
  label: 'My Variable',
  type: VariableType.QUERY,
  query: 'up',
  options: ['opt1', 'opt2'],
  defaultValue: 'opt1',
  multi: true,
  includeAll: true,
  allValue: '*',
  refresh: 'on_load',
  hide: false,
};

describe('DashboardVariable', () => {
  describe('create()', () => {
    it('should create with all valid props', () => {
      const variable = DashboardVariable.create(validProps);
      expect(variable.getName()).toBe('my_var');
      expect(variable.getType()).toBe(VariableType.QUERY);
      expect(variable.getLabel()).toBe('My Variable');
    });

    it('should throw when name is empty', () => {
      expect(() =>
        DashboardVariable.create({ ...validProps, name: '' }),
      ).toThrow('Variable name is required');
    });

    it('should throw when name contains a hyphen', () => {
      expect(() =>
        DashboardVariable.create({ ...validProps, name: 'my-var' }),
      ).toThrow('Variable name must be a valid identifier');
    });

    it('should throw when name starts with a digit', () => {
      expect(() =>
        DashboardVariable.create({ ...validProps, name: '1var' }),
      ).toThrow('Variable name must be a valid identifier');
    });

    it('should default type to CUSTOM when omitted', () => {
      const variable = DashboardVariable.create({
        name: 'v',
        type: undefined as unknown as VariableType,
      });
      expect(variable.getType()).toBe(VariableType.CUSTOM);
    });

    it('should default refresh to "never" when omitted', () => {
      const variable = DashboardVariable.create({
        name: 'v',
        type: VariableType.CONSTANT,
      });
      expect(variable.getRefresh()).toBe('never');
    });

    it('should default multi and includeAll to false', () => {
      const variable = DashboardVariable.create({
        name: 'v',
        type: VariableType.CONSTANT,
      });
      expect(variable.isMulti()).toBe(false);
      expect(variable.doesIncludeAll()).toBe(false);
    });

    it('should default options to an empty array', () => {
      const variable = DashboardVariable.create({
        name: 'v',
        type: VariableType.CONSTANT,
      });
      expect(variable.getOptions()).toEqual([]);
    });
  });

  describe('fromJSON()', () => {
    it('should behave identically to create()', () => {
      const a = DashboardVariable.create(validProps);
      const b = DashboardVariable.fromJSON(validProps);
      expect(a.toJSON()).toEqual(b.toJSON());
    });
  });

  describe('toJSON()', () => {
    it('should round-trip all fields', () => {
      const variable = DashboardVariable.create(validProps);
      const json = variable.toJSON();
      expect(json.name).toBe('my_var');
      expect(json.type).toBe(VariableType.QUERY);
      expect(json.query).toBe('up');
      expect(json.options).toEqual(['opt1', 'opt2']);
      expect(json.multi).toBe(true);
      expect(json.includeAll).toBe(true);
      expect(json.refresh).toBe('on_load');
    });
  });

  describe('getOptions()', () => {
    it('should return a defensive copy so external mutation does not affect internal state', () => {
      const variable = DashboardVariable.create(validProps);
      const options = variable.getOptions();
      options.push('injected');
      expect(variable.getOptions()).toHaveLength(2);
    });
  });
});
