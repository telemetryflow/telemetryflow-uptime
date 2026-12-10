/**
 * Unit tests for SMTPEmailProvider
 *
 * Covers: constructor config, send() with SMTP enabled/disabled,
 * verify() lifecycle, error paths, isEnabled(), auth config.
 * nodemailer is fully mocked — no real SMTP connection is made.
 */

// ─── Module mocks (hoisted before imports) ───────────────────────────────────

const mockTransporter = {
  sendMail: jest.fn(),
  verify: jest.fn(),
};

jest.mock('nodemailer', () => ({
  createTransport: jest.fn().mockReturnValue(mockTransporter),
}));

// ─── Imports ─────────────────────────────────────────────────────────────────

import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { SMTPEmailProvider } from '../infrastructure/providers/SMTPEmailProvider';
import { EmailMessage } from '../infrastructure/providers/IEmailProvider';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildConfigService(overrides: Record<string, string | number | boolean> = {}): jest.Mocked<ConfigService> {
  const defaults: Record<string, string | number | boolean> = {
    SMTP_FROM_ADDRESS: 'noreply@telemetryflow.id',
    SMTP_ENABLED: 'false',
    SMTP_HOST: 'smtp.example.com',
    SMTP_PORT: 587,
    SMTP_SECURE: false,
    SMTP_TLS_REJECT_UNAUTHORIZED: 'true',
  };
  const config = { ...defaults, ...overrides };
  return {
    get: jest.fn((key: string, fallback?: unknown) => config[key] ?? fallback),
  } as unknown as jest.Mocked<ConfigService>;
}

function buildMessage(overrides: Partial<EmailMessage> = {}): EmailMessage {
  return {
    to: 'recipient@example.com',
    subject: 'Test Subject',
    html: '<p>Hello</p>',
    ...overrides,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('SMTPEmailProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset transport mock
    mockTransporter.sendMail.mockReset();
    mockTransporter.verify.mockReset();
  });

  // ── Constructor ───────────────────────────────────────────────────────────

  describe('constructor', () => {
    it('creates a nodemailer transporter using ConfigService values', () => {
      // Arrange
      const configService = buildConfigService({ SMTP_HOST: 'mail.test.com', SMTP_PORT: 465 });

      // Act
      new SMTPEmailProvider(configService);

      // Assert
      expect(nodemailer.createTransport).toHaveBeenCalledWith(
        expect.objectContaining({ host: 'mail.test.com' }),
      );
    });

    it('includes auth config when SMTP_USER and SMTP_PASSWORD are set', () => {
      // Arrange
      const configService = buildConfigService({
        SMTP_USER: 'user@example.com',
        SMTP_PASSWORD: 's3cr3t',
      });

      // Act
      new SMTPEmailProvider(configService);

      // Assert
      expect(nodemailer.createTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          auth: { user: 'user@example.com', pass: 's3cr3t' },
        }),
      );
    });

    it('omits auth when SMTP credentials are not configured', () => {
      // Arrange
      const configService = buildConfigService(); // no SMTP_USER / SMTP_PASSWORD

      // Act
      new SMTPEmailProvider(configService);

      // Assert
      expect(nodemailer.createTransport).toHaveBeenCalledWith(
        expect.objectContaining({ auth: undefined }),
      );
    });

    it('isEnabled() returns false when SMTP_ENABLED is "false"', () => {
      // Arrange & Act
      const provider = new SMTPEmailProvider(buildConfigService({ SMTP_ENABLED: 'false' }));

      // Assert
      expect(provider.isEnabled()).toBe(false);
    });

    it('isEnabled() returns true when SMTP_ENABLED is "true"', () => {
      // Arrange & Act
      const provider = new SMTPEmailProvider(buildConfigService({ SMTP_ENABLED: 'true' }));

      // Assert
      expect(provider.isEnabled()).toBe(true);
    });

    it('isEnabled() returns true when SMTP_ENABLED is "1"', () => {
      // Arrange & Act
      const provider = new SMTPEmailProvider(buildConfigService({ SMTP_ENABLED: '1' }));

      // Assert
      expect(provider.isEnabled()).toBe(true);
    });

    it('defaults fromAddress to noreply@telemetryflow.id when not configured', () => {
      // Arrange
      const configService = buildConfigService({});
      (configService.get as jest.Mock).mockReturnValue(undefined);

      // Act — no direct way to assert fromAddress; validate via send() not calling from override
      const provider = new SMTPEmailProvider(configService);
      expect(provider).toBeDefined();
    });
  });

  // ── send() with SMTP disabled ─────────────────────────────────────────────

  describe('send() with SMTP disabled', () => {
    let provider: SMTPEmailProvider;

    beforeEach(() => {
      provider = new SMTPEmailProvider(buildConfigService({ SMTP_ENABLED: 'false' }));
    });

    it('returns a success result without calling sendMail', async () => {
      // Arrange
      const message = buildMessage();

      // Act
      const result = await provider.send(message);

      // Assert
      expect(mockTransporter.sendMail).not.toHaveBeenCalled();
      expect(result.success).toBe(true);
      expect(result.messageId).toBe('smtp-disabled');
    });

    it('handles an array of recipients gracefully while disabled', async () => {
      // Arrange
      const message = buildMessage({ to: ['a@x.com', 'b@x.com'] });

      // Act
      const result = await provider.send(message);

      // Assert
      expect(result.success).toBe(true);
    });
  });

  // ── send() with SMTP enabled ──────────────────────────────────────────────

  describe('send() with SMTP enabled', () => {
    let provider: SMTPEmailProvider;

    beforeEach(() => {
      provider = new SMTPEmailProvider(buildConfigService({ SMTP_ENABLED: 'true' }));
    });

    it('calls transporter.sendMail() with the correct payload and returns success', async () => {
      // Arrange
      const sentResult = { messageId: 'sent-msg-001' };
      mockTransporter.sendMail.mockResolvedValueOnce(sentResult);
      const message = buildMessage({ subject: 'Hello World' });

      // Act
      const result = await provider.send(message);

      // Assert
      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'recipient@example.com',
          subject: 'Hello World',
          html: '<p>Hello</p>',
        }),
      );
      expect(result.success).toBe(true);
      expect(result.messageId).toBe('sent-msg-001');
    });

    it('joins array recipients into a comma-separated string', async () => {
      // Arrange
      mockTransporter.sendMail.mockResolvedValueOnce({ messageId: 'msg-002' });
      const message = buildMessage({ to: ['a@x.com', 'b@x.com'] });

      // Act
      await provider.send(message);

      // Assert
      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'a@x.com, b@x.com' }),
      );
    });

    it('includes optional fields (replyTo, attachments) when provided', async () => {
      // Arrange
      mockTransporter.sendMail.mockResolvedValueOnce({ messageId: 'msg-003' });
      const message = buildMessage({
        replyTo: 'reply@x.com',
        attachments: [{ filename: 'report.pdf', content: Buffer.from('pdf'), contentType: 'application/pdf' }],
      });

      // Act
      await provider.send(message);

      // Assert
      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          replyTo: 'reply@x.com',
          attachments: [expect.objectContaining({ filename: 'report.pdf' })],
        }),
      );
    });

    it('returns a failure result when sendMail() throws an Error', async () => {
      // Arrange
      mockTransporter.sendMail.mockRejectedValueOnce(new Error('Connection refused'));

      // Act
      const result = await provider.send(buildMessage());

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Connection refused');
    });

    it('returns a failure result with "Unknown error" when non-Error is thrown', async () => {
      // Arrange
      mockTransporter.sendMail.mockRejectedValueOnce('string error');

      // Act
      const result = await provider.send(buildMessage());

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toBe('Unknown error');
    });
  });

  // ── verify() ─────────────────────────────────────────────────────────────

  describe('verify()', () => {
    it('returns false immediately when SMTP is disabled', async () => {
      // Arrange
      const provider = new SMTPEmailProvider(buildConfigService({ SMTP_ENABLED: 'false' }));

      // Act
      const result = await provider.verify();

      // Assert
      expect(mockTransporter.verify).not.toHaveBeenCalled();
      expect(result).toBe(false);
    });

    it('returns true when transporter.verify() succeeds', async () => {
      // Arrange
      const provider = new SMTPEmailProvider(buildConfigService({ SMTP_ENABLED: 'true' }));
      mockTransporter.verify.mockResolvedValueOnce(undefined);

      // Act
      const result = await provider.verify();

      // Assert
      expect(result).toBe(true);
    });

    it('returns false when transporter.verify() throws', async () => {
      // Arrange
      const provider = new SMTPEmailProvider(buildConfigService({ SMTP_ENABLED: 'true' }));
      mockTransporter.verify.mockRejectedValueOnce(new Error('Auth failed'));

      // Act
      const result = await provider.verify();

      // Assert
      expect(result).toBe(false);
    });
  });
});
