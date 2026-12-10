import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import {
  InvoiceStatus,
  InvoiceLineItem,
} from "../../../domain/aggregates/Invoice";

@Entity("invoices")
@Index(["organizationId"])
@Index(["subscriptionId"])
@Index(["invoiceNumber"], { unique: true })
@Index(["status"])
@Index(["stripeInvoiceId"])
@Index(["dueDate"])
export class InvoiceEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "subscription_id", type: "uuid" })
  subscriptionId: string;

  @Column({ name: "invoice_number", length: 50 })
  invoiceNumber: string;

  @Column({ type: "enum", enum: InvoiceStatus, default: InvoiceStatus.DRAFT })
  status: InvoiceStatus;

  @Column({ length: 3, default: "USD" })
  currency: string;

  @Column({ type: "integer", default: 0 })
  subtotal: number;

  @Column({ type: "integer", default: 0 })
  tax: number;

  @Column({
    name: "tax_rate",
    type: "decimal",
    precision: 5,
    scale: 2,
    default: 0,
  })
  taxRate: number;

  @Column({ type: "integer", default: 0 })
  discount: number;

  @Column({ type: "integer", default: 0 })
  total: number;

  @Column({ name: "amount_paid", type: "integer", default: 0 })
  amountPaid: number;

  @Column({ name: "amount_due", type: "integer", default: 0 })
  amountDue: number;

  @Column({ name: "line_items", type: "jsonb", default: "[]" })
  lineItems: InvoiceLineItem[];

  @Column({ name: "period_start", type: "timestamptz" })
  periodStart: Date;

  @Column({ name: "period_end", type: "timestamptz" })
  periodEnd: Date;

  @Column({ name: "due_date", type: "timestamptz" })
  dueDate: Date;

  @Column({ name: "paid_at", type: "timestamptz", nullable: true })
  paidAt: Date;

  @Column({ name: "voided_at", type: "timestamptz", nullable: true })
  voidedAt: Date;

  @Column({ name: "stripe_invoice_id", nullable: true })
  stripeInvoiceId: string;

  @Column({ name: "stripe_payment_intent_id", nullable: true })
  stripePaymentIntentId: string;

  @Column({ name: "hosted_invoice_url", type: "text", nullable: true })
  hostedInvoiceUrl: string;

  @Column({ name: "pdf_url", type: "text", nullable: true })
  pdfUrl: string;

  @Column({ type: "text", nullable: true })
  notes: string;

  @Column({ type: "jsonb", nullable: true })
  metadata: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;
}
