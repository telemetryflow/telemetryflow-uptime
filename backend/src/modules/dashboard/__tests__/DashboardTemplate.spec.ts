import { DashboardTemplateService } from '../application/services/DashboardTemplate.service';

const mockDashboardRepository = {
  findAll: jest.fn(),
  findById: jest.fn(),
  save: jest.fn(),
  existsByName: jest.fn(),
  delete: jest.fn(),
};

describe('DashboardTemplateService', () => {
  let service: DashboardTemplateService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new DashboardTemplateService(mockDashboardRepository as any);
  });

  describe('getAll()', () => {
    it('should return a non-empty list of built-in templates', () => {
      // Act
      const templates = service.getAll();

      // Assert
      expect(Array.isArray(templates)).toBe(true);
      expect(templates.length).toBeGreaterThan(0);
    });

    it('each template should have required fields', () => {
      const templates = service.getAll();
      for (const tpl of templates) {
        expect(tpl).toHaveProperty('id');
        expect(tpl).toHaveProperty('name');
        expect(tpl).toHaveProperty('category');
      }
    });
  });

  describe('getById()', () => {
    it('should return a template by its ID', () => {
      // Arrange
      const templates = service.getAll();
      const first = templates[0];

      // Act
      const found = service.getById(first.id);

      // Assert
      expect(found).toBeDefined();
      expect(found?.id).toBe(first.id);
    });

    it('should return undefined for an unknown template ID', () => {
      // Act
      const found = service.getById('non-existent-id');

      // Assert
      expect(found).toBeUndefined();
    });
  });

  describe('getByCategory()', () => {
    it('should filter templates by category', () => {
      // Arrange
      const templates = service.getAll();
      const categories = [...new Set(templates.map((t) => t.category))];
      const targetCategory = categories[0];

      // Act
      const filtered = service.getByCategory(targetCategory);

      // Assert
      expect(filtered.every((t) => t.category === targetCategory)).toBe(true);
    });

    it('should return empty array for unknown category', () => {
      const result = service.getByCategory('unknown-category-xyz');
      expect(result).toEqual([]);
    });
  });
});
