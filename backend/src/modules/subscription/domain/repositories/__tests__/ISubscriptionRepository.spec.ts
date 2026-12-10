/**
 * Contract tests for subscription repository interfaces.
 * Each test uses an in-memory implementation that satisfies the TypeScript
 * interface, verifying the contract is callable and returns the expected shape.
 * No framework, no database — pure logic only.
 */

import { Plan, PlanType, BillingCycle } from '../../aggregates/Plan';
import { Subscription, SubscriptionStatus } from '../../aggregates/Subscription';
import { Usage, UsageMetricType } from '../../aggregates/Usage';
import { Invoice, InvoiceStatus } from '../../aggregates/Invoice';
import {
  IPlanRepository,
  ISubscriptionRepository,
  IUsageRepository,
  IInvoiceRepository,
} from '../ISubscriptionRepository';

// ---------------------------------------------------------------------------
// In-memory Plan repository
// ---------------------------------------------------------------------------
class InMemoryPlanRepository implements IPlanRepository {
  private store = new Map<string, Plan>();

  async save(plan: Plan): Promise<void> {
    this.store.set(plan.id, plan);
  }
  async findById(id: string): Promise<Plan | null> {
    return this.store.get(id) ?? null;
  }
  async findByType(type: PlanType): Promise<Plan | null> {
    for (const plan of this.store.values()) {
      if (plan.type === type) return plan;
    }
    return null;
  }
  async findDefault(): Promise<Plan | null> {
    for (const plan of this.store.values()) {
      if (plan.isDefault) return plan;
    }
    return null;
  }
  async findAll(onlyActive?: boolean): Promise<Plan[]> {
    const all = Array.from(this.store.values());
    return onlyActive ? all.filter((p) => p.isActive) : all;
  }
  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}

// ---------------------------------------------------------------------------
// In-memory Subscription repository
// ---------------------------------------------------------------------------
class InMemorySubscriptionRepository implements ISubscriptionRepository {
  private store = new Map<string, Subscription>();

  async save(sub: Subscription): Promise<void> {
    this.store.set(sub.id, sub);
  }
  async findById(id: string): Promise<Subscription | null> {
    return this.store.get(id) ?? null;
  }
  async findByOrganizationId(orgId: string): Promise<Subscription | null> {
    for (const s of this.store.values()) {
      if (s.organizationId === orgId) return s;
    }
    return null;
  }
  async findByStripeSubscriptionId(stripeId: string): Promise<Subscription | null> {
    for (const s of this.store.values()) {
      if (s.stripeSubscriptionId === stripeId) return s;
    }
    return null;
  }
  async findAll(): Promise<Subscription[]> {
    return Array.from(this.store.values());
  }
  async findExpiring(): Promise<Subscription[]> { return []; }
  async findTrialing(): Promise<Subscription[]> { return []; }
  async findPastDue(): Promise<Subscription[]> { return []; }
  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}

// ---------------------------------------------------------------------------
// In-memory Invoice repository
// ---------------------------------------------------------------------------
class InMemoryInvoiceRepository implements IInvoiceRepository {
  private store = new Map<string, Invoice>();

  async save(invoice: Invoice): Promise<void> { this.store.set(invoice.id, invoice); }
  async findById(id: string): Promise<Invoice | null> { return this.store.get(id) ?? null; }
  async findByInvoiceNumber(num: string): Promise<Invoice | null> {
    for (const inv of this.store.values()) {
      if (inv.invoiceNumber === num) return inv;
    }
    return null;
  }
  async findByOrganization(orgId: string): Promise<Invoice[]> {
    return Array.from(this.store.values()).filter((i) => i.organizationId === orgId);
  }
  async findBySubscription(subId: string): Promise<Invoice[]> {
    return Array.from(this.store.values()).filter((i) => i.subscriptionId === subId);
  }
  async findByStripeInvoiceId(stripeId: string): Promise<Invoice | null> {
    for (const inv of this.store.values()) {
      if (inv.stripeInvoiceId === stripeId) return inv;
    }
    return null;
  }
  async findOverdue(): Promise<Invoice[]> { return []; }
  async countByOrganization(orgId: string): Promise<number> {
    return Array.from(this.store.values()).filter((i) => i.organizationId === orgId).length;
  }
  async delete(id: string): Promise<void> { this.store.delete(id); }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function makePlan(): Plan {
  return Plan.create({
    id: 'plan-pro',
    name: 'Professional',
    type: PlanType.PROFESSIONAL,
    description: 'Pro tier',
    features: [],
    pricing: [{ billingCycle: BillingCycle.MONTHLY, amount: 9900, currency: 'usd' }],
    isActive: true,
    isDefault: false,
    sortOrder: 2,
    trialDays: 14,
  });
}

function makeSubscription(): Subscription {
  return Subscription.create({
    id: 'sub-001',
    organizationId: 'org-001',
    planId: 'plan-pro',
    planType: PlanType.PROFESSIONAL,
    billingCycle: BillingCycle.MONTHLY,
    currentPeriodStart: new Date(),
    currentPeriodEnd: new Date(Date.now() + 30 * 86400 * 1000),
    cancelAtPeriodEnd: false,
    quantity: 1,
  });
}

function makeInvoice(): Invoice {
  return Invoice.create({
    id: 'inv-001',
    organizationId: 'org-001',
    subscriptionId: 'sub-001',
    invoiceNumber: 'INV-202607-0001',
    currency: 'usd',
    subtotal: 9900,
    tax: 0,
    taxRate: 0,
    discount: 0,
    lineItems: [],
    periodStart: new Date(),
    periodEnd: new Date(Date.now() + 30 * 86400 * 1000),
    dueDate: new Date(Date.now() + 15 * 86400 * 1000),
  });
}

// ---------------------------------------------------------------------------
// IPlanRepository contract tests
// ---------------------------------------------------------------------------
describe('IPlanRepository (in-memory contract)', () => {
  let repo: InMemoryPlanRepository;

  beforeEach(() => { repo = new InMemoryPlanRepository(); });

  it('save() and findById() round-trip', async () => {
    const plan = makePlan();
    await repo.save(plan);
    const found = await repo.findById('plan-pro');
    expect(found).not.toBeNull();
    expect(found!.type).toBe(PlanType.PROFESSIONAL);
  });

  it('findById() returns null for unknown id', async () => {
    const found = await repo.findById('nonexistent');
    expect(found).toBeNull();
  });

  it('findByType() returns matching plan', async () => {
    await repo.save(makePlan());
    const found = await repo.findByType(PlanType.PROFESSIONAL);
    expect(found).not.toBeNull();
  });

  it('findAll(onlyActive=true) filters inactive plans', async () => {
    const active = makePlan();
    const inactive = Plan.create({ ...active.toJSON(), id: 'plan-inactive', isActive: false });
    await repo.save(active);
    await repo.save(inactive);
    const all = await repo.findAll(true);
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe('plan-pro');
  });

  it('delete() removes the plan', async () => {
    await repo.save(makePlan());
    await repo.delete('plan-pro');
    expect(await repo.findById('plan-pro')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// ISubscriptionRepository contract tests
// ---------------------------------------------------------------------------
describe('ISubscriptionRepository (in-memory contract)', () => {
  let repo: InMemorySubscriptionRepository;

  beforeEach(() => { repo = new InMemorySubscriptionRepository(); });

  it('save() and findByOrganizationId() round-trip', async () => {
    await repo.save(makeSubscription());
    const found = await repo.findByOrganizationId('org-001');
    expect(found).not.toBeNull();
    expect(found!.id).toBe('sub-001');
  });

  it('findById() returns null when not stored', async () => {
    expect(await repo.findById('sub-999')).toBeNull();
  });

  it('findByStripeSubscriptionId() locates by external id', async () => {
    const sub = makeSubscription();
    sub.setStripeIds('stripe_sub_abc', 'stripe_cust_xyz');
    await repo.save(sub);
    const found = await repo.findByStripeSubscriptionId('stripe_sub_abc');
    expect(found).not.toBeNull();
  });

  it('delete() removes the subscription', async () => {
    await repo.save(makeSubscription());
    await repo.delete('sub-001');
    expect(await repo.findById('sub-001')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// IInvoiceRepository contract tests
// ---------------------------------------------------------------------------
describe('IInvoiceRepository (in-memory contract)', () => {
  let repo: InMemoryInvoiceRepository;

  beforeEach(() => { repo = new InMemoryInvoiceRepository(); });

  it('save() and findById() round-trip', async () => {
    await repo.save(makeInvoice());
    const found = await repo.findById('inv-001');
    expect(found).not.toBeNull();
    expect(found!.invoiceNumber).toBe('INV-202607-0001');
  });

  it('findByInvoiceNumber() returns correct invoice', async () => {
    await repo.save(makeInvoice());
    const found = await repo.findByInvoiceNumber('INV-202607-0001');
    expect(found).not.toBeNull();
  });

  it('findByOrganization() returns invoices for that org', async () => {
    await repo.save(makeInvoice());
    const invoices = await repo.findByOrganization('org-001');
    expect(invoices).toHaveLength(1);
  });

  it('countByOrganization() returns correct count', async () => {
    await repo.save(makeInvoice());
    const count = await repo.countByOrganization('org-001');
    expect(count).toBe(1);
  });

  it('delete() removes the invoice', async () => {
    await repo.save(makeInvoice());
    await repo.delete('inv-001');
    expect(await repo.findById('inv-001')).toBeNull();
  });
});
