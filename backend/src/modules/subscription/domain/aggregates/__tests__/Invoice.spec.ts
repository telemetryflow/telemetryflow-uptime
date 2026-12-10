import { Invoice, InvoiceStatus } from '../Invoice';
import { BillingCycle } from '../Plan';

function makeDue(daysFromNow: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d;
}

const baseInvoiceProps = {
  id: 'inv-001',
  organizationId: 'org-001',
  subscriptionId: 'sub-001',
  invoiceNumber: 'TF-2026-001',
  currency: 'USD',
  subtotal: 9900,
  tax: 0,
  taxRate: 0,
  discount: 0,
  lineItems: [],
  periodStart: new Date(),
  periodEnd: makeDue(30),
  dueDate: makeDue(7),
};

describe('Invoice aggregate', () => {
  describe('create()', () => {
    it('creates an invoice with DRAFT status by default', () => {
      const invoice = Invoice.create(baseInvoiceProps);
      expect(invoice.status).toBe(InvoiceStatus.DRAFT);
      expect(invoice.invoiceNumber).toBe('TF-2026-001');
    });

    it('calculates total as subtotal + tax - discount', () => {
      const invoice = Invoice.create({
        ...baseInvoiceProps,
        subtotal: 10000,
        tax: 1000,
        discount: 500,
      });
      expect(invoice.total).toBe(10500);
    });
  });

  describe('isOverdue()', () => {
    it('returns false when due date is in the future', () => {
      const invoice = Invoice.create({ ...baseInvoiceProps, dueDate: makeDue(10) });
      expect(invoice.isOverdue()).toBe(false);
    });

    it('returns true when due date has passed and invoice is not paid', () => {
      const invoice = Invoice.reconstitute({
        ...baseInvoiceProps,
        total: 9900,
        amountPaid: 0,
        amountDue: 9900,
        status: InvoiceStatus.OPEN,
        dueDate: makeDue(-3),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      expect(invoice.isOverdue()).toBe(true);
    });
  });

  describe('getFormattedTotal()', () => {
    it('returns total formatted with currency symbol', () => {
      const invoice = Invoice.create({ ...baseInvoiceProps, subtotal: 9900 });
      const formatted = invoice.getFormattedTotal();
      expect(typeof formatted).toBe('string');
      expect(formatted).toContain('99');
    });
  });

  describe('getDaysUntilDue()', () => {
    it('returns a positive number when due date is in the future', () => {
      const invoice = Invoice.create({ ...baseInvoiceProps, dueDate: makeDue(7) });
      expect(invoice.getDaysUntilDue()).toBeGreaterThan(0);
    });

    it('returns a negative or zero number when due date has passed', () => {
      const invoice = Invoice.reconstitute({
        ...baseInvoiceProps,
        total: 9900,
        amountPaid: 0,
        amountDue: 9900,
        status: InvoiceStatus.OPEN,
        dueDate: makeDue(-2),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      expect(invoice.getDaysUntilDue()).toBeLessThanOrEqual(0);
    });
  });
});
