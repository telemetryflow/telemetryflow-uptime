import {
  WidgetConfig,
  WidgetConfigProps,
  WidgetType,
  DataSourceType,
} from '../WidgetConfig';

const validProps: WidgetConfigProps = {
  id: 'widget-001',
  type: WidgetType.TIMESERIES,
  title: 'CPU Usage',
  description: 'Shows CPU %',
  queries: [{ dataSource: DataSourceType.METRICS, query: 'cpu_usage_total' }],
  position: { x: 0, y: 0, w: 12, h: 6 },
  refreshInterval: 30,
  options: { showGrid: true },
};

describe('WidgetConfig', () => {
  describe('create()', () => {
    it('should create with all valid props', () => {
      const widget = WidgetConfig.create(validProps);
      expect(widget.getId()).toBe('widget-001');
      expect(widget.getTitle()).toBe('CPU Usage');
      expect(widget.getType()).toBe(WidgetType.TIMESERIES);
    });

    it('should throw when id is missing', () => {
      expect(() => WidgetConfig.create({ ...validProps, id: '' })).toThrow(
        'Widget ID is required',
      );
    });

    it('should throw when title is missing', () => {
      expect(() => WidgetConfig.create({ ...validProps, title: '' })).toThrow(
        'Widget title is required',
      );
    });

    it('should throw when type is missing', () => {
      expect(() =>
        WidgetConfig.create({ ...validProps, type: '' as WidgetType }),
      ).toThrow('Widget type is required');
    });

    it('should default queries to an empty array when omitted', () => {
      const widget = WidgetConfig.create({
        ...validProps,
        queries: undefined as unknown as [],
      });
      expect(widget.getQueries()).toEqual([]);
    });

    it('should default position to {x:0,y:0,w:6,h:4} when omitted', () => {
      const widget = WidgetConfig.create({
        ...validProps,
        position: undefined as unknown as WidgetConfigProps['position'],
      });
      expect(widget.getPosition()).toEqual({ x: 0, y: 0, w: 6, h: 4 });
    });

    it('should default refreshInterval to 0 when omitted', () => {
      const widget = WidgetConfig.create({
        ...validProps,
        refreshInterval: undefined,
      });
      expect(widget.getRefreshInterval()).toBe(0);
    });

    it('should return options as a defensive copy', () => {
      const widget = WidgetConfig.create(validProps);
      const opts = widget.getOptions()!;
      opts['injected'] = true;
      expect(widget.getOptions()).not.toHaveProperty('injected');
    });
  });

  describe('fromJSON()', () => {
    it('should produce the same result as create()', () => {
      const a = WidgetConfig.create(validProps);
      const b = WidgetConfig.fromJSON(validProps);
      expect(a.toJSON()).toEqual(b.toJSON());
    });
  });

  describe('toJSON()', () => {
    it('should round-trip all fields', () => {
      const widget = WidgetConfig.create(validProps);
      const json = widget.toJSON();
      expect(json.id).toBe('widget-001');
      expect(json.title).toBe('CPU Usage');
      expect(json.type).toBe(WidgetType.TIMESERIES);
      expect(json.queries).toHaveLength(1);
      expect(json.position).toEqual({ x: 0, y: 0, w: 12, h: 6 });
      expect(json.refreshInterval).toBe(30);
    });
  });

  describe('getQueries()', () => {
    it('should return a defensive copy', () => {
      const widget = WidgetConfig.create(validProps);
      const queries = widget.getQueries();
      queries.push({ dataSource: DataSourceType.LOGS, query: 'extra' });
      expect(widget.getQueries()).toHaveLength(1);
    });
  });
});
