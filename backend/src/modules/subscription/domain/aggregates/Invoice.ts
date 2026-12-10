/**
 * Invoice Aggregate
 * Represents billing invoices for subscriptions
 */

import { randomBytes } from "crypto";

export enum InvoiceStatus {
  DRAFT = 'draft',
  OPEN = 'open',
  PAID = 'paid',
  VOID = 'void',
  UNCOLLECTIBLE = 'uncollectible',
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitAmount: number; // in cents
  amount: number; // in cents
  periodStart?: Date;
  periodEnd?: Date;
  metadata?: Record<string, unknown>;
}

export interface InvoiceProps {
  id: string;
  organizationId: string;
  subscriptionId: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  currency: string;
  subtotal: number; // in cents
  tax: number; // in cents
  taxRate: number; // percentage
  discount: number; // in cents
  total: number; // in cents
  amountPaid: number; // in cents
  amountDue: number; // in cents
  lineItems: InvoiceLineItem[];
  periodStart: Date;
  periodEnd: Date;
  dueDate: Date;
  paidAt?: Date;
  voidedAt?: Date;
  stripeInvoiceId?: string;
  stripePaymentIntentId?: string;
  hostedInvoiceUrl?: string;
  pdfUrl?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export class Invoice {
  private props: InvoiceProps;

  private constructor(props: InvoiceProps) {
    this.props = props;
  }

  // Factory method
  static create(
    props: Omit<
      InvoiceProps,
      'createdAt' | 'updatedAt' | 'status' | 'amountPaid' | 'amountDue' | 'total'
    >,
  ): Invoice {
    const now = new Date();
    const total = props.subtotal + props.tax - props.discount;

    return new Invoice({
      ...props,
      status: InvoiceStatus.DRAFT,
      total,
      amountPaid: 0,
      amountDue: total,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: InvoiceProps): Invoice {
    return new Invoice(props);
  }

  // Getters
  get id(): string {
    return this.props.id;
  }

  get organizationId(): string {
    return this.props.organizationId;
  }

  get subscriptionId(): string {
    return this.props.subscriptionId;
  }

  get invoiceNumber(): string {
    return this.props.invoiceNumber;
  }

  get status(): InvoiceStatus {
    return this.props.status;
  }

  get currency(): string {
    return this.props.currency;
  }

  get subtotal(): number {
    return this.props.subtotal;
  }

  get tax(): number {
    return this.props.tax;
  }

  get taxRate(): number {
    return this.props.taxRate;
  }

  get discount(): number {
    return this.props.discount;
  }

  get total(): number {
    return this.props.total;
  }

  get amountPaid(): number {
    return this.props.amountPaid;
  }

  get amountDue(): number {
    return this.props.amountDue;
  }

  get lineItems(): InvoiceLineItem[] {
    return [...this.props.lineItems];
  }

  get periodStart(): Date {
    return this.props.periodStart;
  }

  get periodEnd(): Date {
    return this.props.periodEnd;
  }

  get dueDate(): Date {
    return this.props.dueDate;
  }

  get paidAt(): Date | undefined {
    return this.props.paidAt;
  }

  get voidedAt(): Date | undefined {
    return this.props.voidedAt;
  }

  get stripeInvoiceId(): string | undefined {
    return this.props.stripeInvoiceId;
  }

  get stripePaymentIntentId(): string | undefined {
    return this.props.stripePaymentIntentId;
  }

  get hostedInvoiceUrl(): string | undefined {
    return this.props.hostedInvoiceUrl;
  }

  get pdfUrl(): string | undefined {
    return this.props.pdfUrl;
  }

  get notes(): string | undefined {
    return this.props.notes;
  }

  get metadata(): Record<string, unknown> | undefined {
    return this.props.metadata;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  // Business methods
  isDraft(): boolean {
    return this.props.status === InvoiceStatus.DRAFT;
  }

  isOpen(): boolean {
    return this.props.status === InvoiceStatus.OPEN;
  }

  isPaid(): boolean {
    return this.props.status === InvoiceStatus.PAID;
  }

  isVoid(): boolean {
    return this.props.status === InvoiceStatus.VOID;
  }

  isOverdue(): boolean {
    return this.isOpen() && new Date() > this.props.dueDate;
  }

  getDaysUntilDue(): number {
    const now = new Date();
    const diff = this.props.dueDate.getTime() - now.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  getFormattedTotal(): string {
    return (this.props.total / 100).toFixed(2);
  }

  getFormattedAmountDue(): string {
    return (this.props.amountDue / 100).toFixed(2);
  }

  // Mutations
  finalize(): void {
    if (this.isDraft()) {
      this.props.status = InvoiceStatus.OPEN;
      this.props.updatedAt = new Date();
    }
  }

  markPaid(amount?: number): void {
    const paidAmount = amount ?? this.props.amountDue;
    this.props.amountPaid += paidAmount;
    this.props.amountDue = Math.max(0, this.props.total - this.props.amountPaid);

    if (this.props.amountDue === 0) {
      this.props.status = InvoiceStatus.PAID;
      this.props.paidAt = new Date();
    }
    this.props.updatedAt = new Date();
  }

  void(): void {
    if (!this.isPaid()) {
      this.props.status = InvoiceStatus.VOID;
      this.props.voidedAt = new Date();
      this.props.updatedAt = new Date();
    }
  }

  markUncollectible(): void {
    if (this.isOpen()) {
      this.props.status = InvoiceStatus.UNCOLLECTIBLE;
      this.props.updatedAt = new Date();
    }
  }

  addLineItem(lineItem: InvoiceLineItem): void {
    if (this.isDraft()) {
      this.props.lineItems.push(lineItem);
      this.recalculateTotals();
      this.props.updatedAt = new Date();
    }
  }

  removeLineItem(lineItemId: string): void {
    if (this.isDraft()) {
      this.props.lineItems = this.props.lineItems.filter((item) => item.id !== lineItemId);
      this.recalculateTotals();
      this.props.updatedAt = new Date();
    }
  }

  applyDiscount(amount: number): void {
    if (this.isDraft()) {
      this.props.discount = amount;
      this.recalculateTotals();
      this.props.updatedAt = new Date();
    }
  }

  setTaxRate(rate: number): void {
    if (this.isDraft()) {
      this.props.taxRate = rate;
      this.props.tax = Math.round(this.props.subtotal * (rate / 100));
      this.recalculateTotals();
      this.props.updatedAt = new Date();
    }
  }

  setStripeIds(invoiceId: string, paymentIntentId?: string): void {
    this.props.stripeInvoiceId = invoiceId;
    if (paymentIntentId) {
      this.props.stripePaymentIntentId = paymentIntentId;
    }
    this.props.updatedAt = new Date();
  }

  setUrls(hostedUrl: string, pdfUrl: string): void {
    this.props.hostedInvoiceUrl = hostedUrl;
    this.props.pdfUrl = pdfUrl;
    this.props.updatedAt = new Date();
  }

  setNotes(notes: string): void {
    this.props.notes = notes;
    this.props.updatedAt = new Date();
  }

  private recalculateTotals(): void {
    this.props.subtotal = this.props.lineItems.reduce((sum, item) => sum + item.amount, 0);
    this.props.tax = Math.round(this.props.subtotal * (this.props.taxRate / 100));
    this.props.total = this.props.subtotal + this.props.tax - this.props.discount;
    this.props.amountDue = this.props.total - this.props.amountPaid;
  }

  toJSON(): InvoiceProps {
    return { ...this.props };
  }
}

// Invoice number generator
export function generateInvoiceNumber(prefix: string = 'INV'): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const random = randomBytes(4).toString("hex").toUpperCase().substring(0, 8);
  return `${prefix}-${year}${month}-${random}`;
}
