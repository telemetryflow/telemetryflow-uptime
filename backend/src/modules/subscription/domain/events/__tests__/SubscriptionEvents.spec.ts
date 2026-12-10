import {
  PlanCreatedEvent,
  PlanUpdatedEvent,
  PlanActivatedEvent,
  PlanDeactivatedEvent,
  SubscriptionCreatedEvent,
  SubscriptionUpgradedEvent,
  SubscriptionDowngradedEvent,
  SubscriptionCanceledEvent,
  SubscriptionPausedEvent,
  SubscriptionResumedEvent,
  SubscriptionRenewedEvent,
  SubscriptionPaymentFailedEvent,
  SubscriptionTrialEndedEvent,
  SubscriptionReactivatedEvent,
  UsageLimitApproachingEvent,
  UsageLimitExceededEvent,
  InvoiceCreatedEvent,
  InvoiceFinalizedEvent,
  InvoicePaidEvent,
  InvoiceVoidedEvent,
  InvoiceOverdueEvent,
} from '../SubscriptionEvents';
import { PlanType, BillingCycle } from '../../aggregates/Plan';

describe('Plan Domain Events', () => {
  describe('PlanCreatedEvent', () => {
    it('should set correct eventType and aggregateType', () => {
      const event = new PlanCreatedEvent('plan-001', 'Professional', PlanType.PROFESSIONAL);
      expect(event.eventType).toBe('plan.created');
      expect(event.aggregateType).toBe('Plan');
      expect(event.aggregateId).toBe('plan-001');
      expect(event.name).toBe('Professional');
      expect(event.type).toBe(PlanType.PROFESSIONAL);
    });

    it('should record occurredAt as a Date', () => {
      const before = new Date();
      const event = new PlanCreatedEvent('plan-001', 'Free', PlanType.FREE);
      expect(event.occurredAt).toBeInstanceOf(Date);
      expect(event.occurredAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });

    it('should accept optional metadata', () => {
      const meta = { source: 'seed' };
      const event = new PlanCreatedEvent('plan-001', 'Free', PlanType.FREE, meta);
      expect(event.metadata).toEqual(meta);
    });
  });

  describe('PlanUpdatedEvent', () => {
    it('should hold the changes record', () => {
      const changes = { name: 'Updated Plan', trialDays: 14 };
      const event = new PlanUpdatedEvent('plan-001', changes);
      expect(event.eventType).toBe('plan.updated');
      expect(event.changes).toEqual(changes);
    });
  });

  describe('PlanActivatedEvent / PlanDeactivatedEvent', () => {
    it('PlanActivatedEvent has correct eventType', () => {
      const event = new PlanActivatedEvent('plan-001');
      expect(event.eventType).toBe('plan.activated');
    });

    it('PlanDeactivatedEvent has correct eventType', () => {
      const event = new PlanDeactivatedEvent('plan-001');
      expect(event.eventType).toBe('plan.deactivated');
    });
  });
});

describe('Subscription Domain Events', () => {
  describe('SubscriptionCreatedEvent', () => {
    it('should carry all required fields', () => {
      const event = new SubscriptionCreatedEvent(
        'sub-001',
        'org-001',
        'plan-pro',
        PlanType.PROFESSIONAL,
        BillingCycle.MONTHLY,
      );
      expect(event.eventType).toBe('subscription.created');
      expect(event.aggregateType).toBe('Subscription');
      expect(event.organizationId).toBe('org-001');
      expect(event.planId).toBe('plan-pro');
      expect(event.planType).toBe(PlanType.PROFESSIONAL);
      expect(event.billingCycle).toBe(BillingCycle.MONTHLY);
    });
  });

  describe('SubscriptionUpgradedEvent', () => {
    it('should track previous and new plan information', () => {
      const event = new SubscriptionUpgradedEvent(
        'sub-001',
        'org-001',
        'plan-starter',
        'plan-pro',
        PlanType.STARTER,
        PlanType.PROFESSIONAL,
      );
      expect(event.eventType).toBe('subscription.upgraded');
      expect(event.previousPlanId).toBe('plan-starter');
      expect(event.newPlanId).toBe('plan-pro');
      expect(event.previousPlanType).toBe(PlanType.STARTER);
      expect(event.newPlanType).toBe(PlanType.PROFESSIONAL);
    });
  });

  describe('SubscriptionDowngradedEvent', () => {
    it('should track downgrade direction', () => {
      const event = new SubscriptionDowngradedEvent(
        'sub-001',
        'org-001',
        'plan-pro',
        'plan-starter',
        PlanType.PROFESSIONAL,
        PlanType.STARTER,
      );
      expect(event.eventType).toBe('subscription.downgraded');
      expect(event.previousPlanType).toBe(PlanType.PROFESSIONAL);
      expect(event.newPlanType).toBe(PlanType.STARTER);
    });
  });

  describe('SubscriptionCanceledEvent', () => {
    it('should carry immediate flag and optional reason', () => {
      const event = new SubscriptionCanceledEvent('sub-001', 'org-001', true, 'No longer needed');
      expect(event.eventType).toBe('subscription.canceled');
      expect(event.immediate).toBe(true);
      expect(event.reason).toBe('No longer needed');
    });

    it('should work without a reason', () => {
      const event = new SubscriptionCanceledEvent('sub-001', 'org-001', false);
      expect(event.immediate).toBe(false);
      expect(event.reason).toBeUndefined();
    });
  });

  describe('SubscriptionPausedEvent', () => {
    it('should accept an optional resumeAt date', () => {
      const resumeAt = new Date('2026-08-01');
      const event = new SubscriptionPausedEvent('sub-001', 'org-001', resumeAt);
      expect(event.eventType).toBe('subscription.paused');
      expect(event.resumeAt).toEqual(resumeAt);
    });
  });

  describe('SubscriptionResumedEvent', () => {
    it('should have correct eventType', () => {
      const event = new SubscriptionResumedEvent('sub-001', 'org-001');
      expect(event.eventType).toBe('subscription.resumed');
    });
  });

  describe('SubscriptionRenewedEvent', () => {
    it('should carry period start and end dates', () => {
      const start = new Date('2026-07-01');
      const end = new Date('2026-08-01');
      const event = new SubscriptionRenewedEvent('sub-001', 'org-001', start, end);
      expect(event.eventType).toBe('subscription.renewed');
      expect(event.periodStart).toEqual(start);
      expect(event.periodEnd).toEqual(end);
    });
  });

  describe('SubscriptionPaymentFailedEvent', () => {
    it('should track attempt count and optional retry date', () => {
      const retry = new Date('2026-07-05');
      const event = new SubscriptionPaymentFailedEvent('sub-001', 'org-001', 2, retry, 'card declined');
      expect(event.eventType).toBe('subscription.payment_failed');
      expect(event.attemptCount).toBe(2);
      expect(event.nextRetryAt).toEqual(retry);
      expect(event.error).toBe('card declined');
    });
  });
});

describe('Usage Domain Events', () => {
  describe('UsageLimitApproachingEvent', () => {
    it('should carry metric type, values, and percentage', () => {
      const event = new UsageLimitApproachingEvent('usage-001', 'org-001', 'metric_data_points', 800000, 1000000, 80);
      expect(event.eventType).toBe('usage.limit_approaching');
      expect(event.metricType).toBe('metric_data_points');
      expect(event.percentageUsed).toBe(80);
    });
  });

  describe('UsageLimitExceededEvent', () => {
    it('should carry current value and limit', () => {
      const event = new UsageLimitExceededEvent('usage-001', 'org-001', 'log_ingestion_gb', 1.5, 1);
      expect(event.eventType).toBe('usage.limit_exceeded');
      expect(event.currentValue).toBe(1.5);
      expect(event.limit).toBe(1);
    });
  });
});

describe('Invoice Domain Events', () => {
  describe('InvoiceCreatedEvent', () => {
    it('should carry invoice number and total', () => {
      const event = new InvoiceCreatedEvent('inv-001', 'org-001', 'sub-001', 'INV-202607-ABCD', 9900);
      expect(event.eventType).toBe('invoice.created');
      expect(event.invoiceNumber).toBe('INV-202607-ABCD');
      expect(event.total).toBe(9900);
    });
  });

  describe('InvoiceFinalizedEvent', () => {
    it('should carry due date', () => {
      const due = new Date('2026-08-15');
      const event = new InvoiceFinalizedEvent('inv-001', 'org-001', 'INV-001', 9900, due);
      expect(event.eventType).toBe('invoice.finalized');
      expect(event.dueDate).toEqual(due);
    });
  });

  describe('InvoicePaidEvent', () => {
    it('should carry amount paid', () => {
      const event = new InvoicePaidEvent('inv-001', 'org-001', 'INV-001', 9900);
      expect(event.eventType).toBe('invoice.paid');
      expect(event.amountPaid).toBe(9900);
    });
  });

  describe('InvoiceVoidedEvent', () => {
    it('should carry optional void reason', () => {
      const event = new InvoiceVoidedEvent('inv-001', 'org-001', 'INV-001', 'duplicate');
      expect(event.eventType).toBe('invoice.voided');
      expect(event.reason).toBe('duplicate');
    });
  });

  describe('InvoiceOverdueEvent', () => {
    it('should carry days overdue and amount due', () => {
      const event = new InvoiceOverdueEvent('inv-001', 'org-001', 'INV-001', 9900, 5);
      expect(event.eventType).toBe('invoice.overdue');
      expect(event.daysOverdue).toBe(5);
      expect(event.amountDue).toBe(9900);
    });
  });
});
