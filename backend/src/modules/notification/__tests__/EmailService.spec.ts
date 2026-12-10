/**
 * Unit tests for EmailService
 *
 * Covers: template loading, helper registration, all send*() methods,
 * renderAlertNotificationHtml(), verifyConnection().
 * fs and Handlebars are mocked — no real filesystem or template rendering.
 */

// ─── Module mocks (hoisted before imports) ───────────────────────────────────

jest.mock('fs', () => ({
  existsSync: jest.fn().mockReturnValue(true),
  readFileSync: jest.fn().mockReturnValue('<html>{{firstName}} mock template</html>'),
}));

jest.mock('handlebars', () => {
  const mockTemplateFn = jest.fn().mockReturnValue('<html>rendered-email-content</html>');
  return {
    compile: jest.fn().mockReturnValue(mockTemplateFn),
    registerHelper: jest.fn(),
    SafeString: jest.fn((s: string) => s),
  };
});

// ─── Imports ─────────────────────────────────────────────────────────────────

import { ConfigService } from '@nestjs/config';
import { EmailService, EmailTemplateType } from '../domain/services/EmailService';
import { IEmailProvider, EmailResult } from '../infrastructure/providers/IEmailProvider';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const MOCK_SUCCESS_RESULT: EmailResult = { success: true, messageId: 'msg-test-001' };
const MOCK_FAILURE_RESULT: EmailResult = { success: false, error: 'SMTP error' };

function buildMockProvider(): jest.Mocked<IEmailProvider> {
  return {
    send: jest.fn().mockResolvedValue(MOCK_SUCCESS_RESULT),
    verify: jest.fn().mockResolvedValue(true),
  };
}

function buildMockConfigService(overrides: Record<string, string> = {}): jest.Mocked<ConfigService> {
  return {
    get: jest.fn((key: string) => overrides[key] ?? undefined),
  } as unknown as jest.Mocked<ConfigService>;
}

function buildEmailService(
  provider: IEmailProvider,
  config?: jest.Mocked<ConfigService>,
): EmailService {
  const configService = config ?? buildMockConfigService({
    APP_NAME: 'TelemetryFlow-Test',
    APP_URL: 'http://localhost:5173',
  });
  return new EmailService(provider, configService);
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('EmailService', () => {
  let provider: jest.Mocked<IEmailProvider>;
  let service: EmailService;

  beforeEach(async () => {
    jest.clearAllMocks();
    // Restore fs mock defaults — clearAllMocks() does NOT reset implementations,
    // so any test that changes mockReturnValue (e.g. existsSync → false) will
    // pollute later tests unless we explicitly restore here.
    const fsMock = jest.requireMock<{ existsSync: jest.Mock; readFileSync: jest.Mock }>('fs');
    fsMock.existsSync.mockReturnValue(true);
    fsMock.readFileSync.mockReturnValue('<html>{{firstName}} mock template</html>');
    const HandlebarsModule = jest.requireMock<{ compile: jest.Mock; registerHelper: jest.Mock }>('handlebars');
    HandlebarsModule.compile.mockReturnValue(jest.fn().mockReturnValue('<html>rendered-email-content</html>'));

    provider = buildMockProvider();
    service = buildEmailService(provider);
    // Populate templates map
    await service.onModuleInit();
  });

  // ── onModuleInit ──────────────────────────────────────────────────────────

  describe('onModuleInit()', () => {
    it('loads all expected email templates from the filesystem', async () => {
      // Arrange
      const Handlebars = jest.requireMock<{ compile: jest.Mock }>('handlebars');

      // Act  — already called in beforeEach

      // Assert — compile is called once per template file (20 templates)
      expect(Handlebars.compile).toHaveBeenCalledTimes(20);
    });

    it('registers Handlebars helpers', async () => {
      // Arrange
      const Handlebars = jest.requireMock<{ registerHelper: jest.Mock }>('handlebars');

      // Act — already called in beforeEach

      // Assert — at least the standard helpers are registered
      expect(Handlebars.registerHelper).toHaveBeenCalledWith('currentYear', expect.any(Function));
      expect(Handlebars.registerHelper).toHaveBeenCalledWith('appName', expect.any(Function));
      expect(Handlebars.registerHelper).toHaveBeenCalledWith('appUrl', expect.any(Function));
      expect(Handlebars.registerHelper).toHaveBeenCalledWith('eq', expect.any(Function));
    });

    it('skips a template file when it does not exist on the filesystem', async () => {
      // Arrange
      const fs = jest.requireMock<{ existsSync: jest.Mock; readFileSync: jest.Mock }>('fs');
      const Handlebars = jest.requireMock<{ compile: jest.Mock }>('handlebars');
      fs.existsSync.mockReturnValue(false);
      Handlebars.compile.mockClear();

      // Act
      await service.onModuleInit();

      // Assert — no templates compiled when files are missing
      expect(Handlebars.compile).not.toHaveBeenCalled();
    });
  });

  // ── sendVerificationEmail ─────────────────────────────────────────────────

  describe('sendVerificationEmail()', () => {
    it('sends a registration-verification email and returns a success result', async () => {
      // Arrange
      const to = 'user@example.com';
      const token = 'verify-token-abc';

      // Act
      const result = await service.sendVerificationEmail(to, 'Alice', 'Smith', token);

      // Assert
      expect(provider.send).toHaveBeenCalledTimes(1);
      const callArgs = provider.send.mock.calls[0][0];
      expect(callArgs.to).toBe(to);
      expect(callArgs.subject).toContain('Verify');
      expect(callArgs.html).toBe('<html>rendered-email-content</html>');
      expect(result).toEqual(MOCK_SUCCESS_RESULT);
    });

    it('returns a failure result when provider.send() throws', async () => {
      // Arrange
      provider.send.mockRejectedValueOnce(new Error('Connection refused'));

      // Act
      const result = await service.sendVerificationEmail('fail@x.com', 'Bob', 'Jones', 'tok');

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Connection refused');
    });

    it('builds the verification link with the correct token', async () => {
      // Arrange
      const token = 'my-unique-token';

      // Act
      await service.sendVerificationEmail('a@b.com', 'X', 'Y', token);

      // Assert — the Handlebars template fn receives the link
      const Handlebars = jest.requireMock<{ compile: jest.Mock }>('handlebars');
      const templateFn = Handlebars.compile.mock.results[0]?.value as jest.Mock;
      expect(templateFn).toHaveBeenCalledWith(
        expect.objectContaining({
          verificationLink: expect.stringContaining(token),
        }),
      );
    });
  });

  // ── sendWelcomeEmail ──────────────────────────────────────────────────────

  describe('sendWelcomeEmail()', () => {
    it('sends a welcome email with the correct subject', async () => {
      // Arrange & Act
      const result = await service.sendWelcomeEmail('u@example.com', 'Alice', 'Smith');

      // Assert
      expect(provider.send).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: expect.stringContaining('Welcome'),
        }),
      );
      expect(result.success).toBe(true);
    });
  });

  // ── sendPasswordResetEmail ────────────────────────────────────────────────

  describe('sendPasswordResetEmail()', () => {
    it('sends a password-reset email with reset link containing the token', async () => {
      // Arrange
      const resetToken = 'reset-secret-xyz';

      // Act
      await service.sendPasswordResetEmail('u@example.com', 'Alice', 'Smith', resetToken);

      // Assert
      const Handlebars = jest.requireMock<{ compile: jest.Mock }>('handlebars');
      const templateFn = Handlebars.compile.mock.results[0]?.value as jest.Mock;
      expect(templateFn).toHaveBeenCalledWith(
        expect.objectContaining({ resetLink: expect.stringContaining(resetToken) }),
      );
    });
  });

  // ── sendPasswordChangedEmail ──────────────────────────────────────────────

  describe('sendPasswordChangedEmail()', () => {
    it('sends a password-changed notification and passes IP address', async () => {
      // Arrange & Act
      await service.sendPasswordChangedEmail('u@x.com', 'A', 'B', '192.168.1.1', 'Chrome/120');

      // Assert
      const Handlebars = jest.requireMock<{ compile: jest.Mock }>('handlebars');
      const templateFn = Handlebars.compile.mock.results[0]?.value as jest.Mock;
      expect(templateFn).toHaveBeenCalledWith(
        expect.objectContaining({ ipAddress: '192.168.1.1', browserInfo: 'Chrome/120' }),
      );
    });
  });

  // ── sendEmailOTP ──────────────────────────────────────────────────────────

  describe('sendEmailOTP()', () => {
    it('sends an OTP email with the correct code and 10-minute expiry', async () => {
      // Arrange & Act
      await service.sendEmailOTP('u@x.com', 'Alice', 'B', '123456');

      // Assert
      const Handlebars = jest.requireMock<{ compile: jest.Mock }>('handlebars');
      const templateFn = Handlebars.compile.mock.results[0]?.value as jest.Mock;
      expect(templateFn).toHaveBeenCalledWith(
        expect.objectContaining({ otpCode: '123456', expirationMinutes: 10 }),
      );
    });
  });

  // ── sendAlertNotificationEmail ────────────────────────────────────────────

  describe('sendAlertNotificationEmail()', () => {
    function buildAlertPayload(overrides: Partial<Parameters<EmailService['sendAlertNotificationEmail']>[1]> = {}) {
      return {
        alertInstanceId: 'inst-001',
        alertRuleId: 'rule-001',
        alertRuleName: 'CPU High',
        severity: 'critical',
        status: 'firing' as const,
        title: 'CPU Spike Detected',
        description: 'CPU > 90%',
        currentValue: 95,
        threshold: 90,
        labels: { host: 'web-01' },
        startsAt: new Date('2026-01-01T12:00:00Z'),
        fingerprint: 'fp-abc',
        ...overrides,
      };
    }

    it('sends to a single string recipient and returns success', async () => {
      // Arrange & Act
      const result = await service.sendAlertNotificationEmail('ops@example.com', buildAlertPayload());

      // Assert
      expect(provider.send).toHaveBeenCalledTimes(1);
      expect(result.success).toBe(true);
    });

    it('sends to multiple recipients, one call each', async () => {
      // Arrange
      const recipients = ['ops1@example.com', 'ops2@example.com'];

      // Act
      await service.sendAlertNotificationEmail(recipients, buildAlertPayload());

      // Assert
      expect(provider.send).toHaveBeenCalledTimes(2);
    });

    it('sets statusLabel to RESOLVED for resolved alerts', async () => {
      // Arrange & Act
      await service.sendAlertNotificationEmail(
        'ops@example.com',
        buildAlertPayload({ status: 'resolved', endsAt: new Date() }),
      );

      // Assert
      const Handlebars = jest.requireMock<{ compile: jest.Mock }>('handlebars');
      const templateFn = Handlebars.compile.mock.results[0]?.value as jest.Mock;
      expect(templateFn).toHaveBeenCalledWith(
        expect.objectContaining({ statusLabel: 'RESOLVED', isResolved: true }),
      );
    });

    it('maps unknown severity to the info color scheme', async () => {
      // Arrange & Act
      await service.sendAlertNotificationEmail(
        'ops@example.com',
        buildAlertPayload({ severity: 'unknown' }),
      );

      // Assert
      const Handlebars = jest.requireMock<{ compile: jest.Mock }>('handlebars');
      const templateFn = Handlebars.compile.mock.results[0]?.value as jest.Mock;
      expect(templateFn).toHaveBeenCalledWith(
        expect.objectContaining({ severityColor: '#0d9488' }),
      );
    });

    it('includes formatted labels when labels are present', async () => {
      // Arrange & Act
      await service.sendAlertNotificationEmail(
        'ops@example.com',
        buildAlertPayload({ labels: { region: 'us-east-1', env: 'prod' } }),
      );

      // Assert
      const Handlebars = jest.requireMock<{ compile: jest.Mock }>('handlebars');
      const templateFn = Handlebars.compile.mock.results[0]?.value as jest.Mock;
      expect(templateFn).toHaveBeenCalledWith(
        expect.objectContaining({
          hasLabels: true,
          labelsFormatted: expect.stringContaining('region="us-east-1"'),
        }),
      );
    });

    it('returns failure result when provider.send() rejects', async () => {
      // Arrange
      provider.send.mockRejectedValueOnce(new Error('Timeout'));

      // Act
      const result = await service.sendAlertNotificationEmail('ops@x.com', buildAlertPayload());

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Timeout');
    });
  });

  // ── renderAlertNotificationHtml ───────────────────────────────────────────

  describe('renderAlertNotificationHtml()', () => {
    it('returns html and subject with FIRING status for non-resolved alert', () => {
      // Arrange
      const notification = {
        alertInstanceId: 'inst-1',
        alertRuleId: 'rule-1',
        alertRuleName: 'Memory High',
        severity: 'warning',
        status: 'firing' as const,
        title: 'Memory Spike',
        description: 'Memory > 85%',
        currentValue: 88,
        threshold: 85,
        labels: {},
        startsAt: new Date('2026-01-01T10:00:00Z'),
        fingerprint: 'fp-warn',
      };

      // Act
      const { html, subject } = service.renderAlertNotificationHtml(notification);

      // Assert
      expect(html).toBe('<html>rendered-email-content</html>');
      expect(subject).toContain('WARNING');
      expect(subject).toContain('Memory High');
    });

    it('uses "Resolved" subject prefix for resolved alerts', () => {
      // Arrange
      const notification = {
        alertInstanceId: 'inst-2',
        alertRuleId: 'rule-2',
        alertRuleName: 'CPU High',
        severity: 'critical',
        status: 'resolved' as const,
        title: 'CPU Back to Normal',
        description: 'CPU < 80%',
        currentValue: 75,
        threshold: 90,
        labels: {},
        startsAt: new Date(),
        endsAt: new Date(),
        fingerprint: 'fp-crit',
      };

      // Act
      const { subject } = service.renderAlertNotificationHtml(notification);

      // Assert
      expect(subject).toContain('Resolved');
    });
  });

  // ── sendUptimeDownEmail ───────────────────────────────────────────────────

  describe('sendUptimeDownEmail()', () => {
    it('sends a DOWN notification email with correct monitor details', async () => {
      // Arrange
      const monitor = {
        monitorId: 'mon-001',
        monitorName: 'api.example.com',
        monitorUrl: 'https://api.example.com',
        statusCode: 503,
        responseTime: 5000,
        region: 'us-east-1',
        downSince: new Date('2026-01-01T08:00:00Z'),
        errorMessage: 'Service Unavailable',
      };

      // Act
      const result = await service.sendUptimeDownEmail('ops@x.com', monitor);

      // Assert
      expect(provider.send).toHaveBeenCalledWith(
        expect.objectContaining({ subject: expect.stringContaining('DOWN') }),
      );
      expect(result.success).toBe(true);
    });
  });

  // ── sendUptimeUpEmail ─────────────────────────────────────────────────────

  describe('sendUptimeUpEmail()', () => {
    it('sends a RECOVERED notification email', async () => {
      // Arrange
      const monitor = {
        monitorId: 'mon-001',
        monitorName: 'api.example.com',
        monitorUrl: 'https://api.example.com',
        statusCode: 200,
        responseTime: 120,
        region: 'us-east-1',
        recoveredAt: new Date(),
        downtimeDuration: '5m 30s',
      };

      // Act
      const result = await service.sendUptimeUpEmail('ops@x.com', monitor);

      // Assert
      expect(provider.send).toHaveBeenCalledWith(
        expect.objectContaining({ subject: expect.stringContaining('RECOVERED') }),
      );
      expect(result.success).toBe(true);
    });
  });

  // ── sendReportSummaryEmail ────────────────────────────────────────────────

  describe('sendReportSummaryEmail()', () => {
    it('sends a report summary email and passes incident data', async () => {
      // Arrange
      const report = {
        reportId: 'rpt-001',
        reportTitle: 'Weekly Overview',
        periodLabel: 'Weekly',
        periodRange: 'Jun 24 – Jun 30 2026',
        uptimePercentage: '99.98%',
        incidentCount: 2,
        avgResponseTime: '145ms',
        alertCount: 10,
        logsIngested: '1.2GB',
        activeMonitors: 12,
        incidentSummary: 'Two minor incidents resolved within SLA.',
      };

      // Act
      const result = await service.sendReportSummaryEmail('user@x.com', 'Alice', 'B', report);

      // Assert
      expect(provider.send).toHaveBeenCalledTimes(1);
      expect(result.success).toBe(true);
    });
  });

  // ── sendSubscriptionActivatedEmail ────────────────────────────────────────

  describe('sendSubscriptionActivatedEmail()', () => {
    it('sends a subscription-activated email with plan details', async () => {
      // Arrange & Act
      const result = await service.sendSubscriptionActivatedEmail('u@x.com', 'Alice', 'B', {
        planName: 'Pro',
        billingPeriod: 'Monthly',
        amount: '$49',
        nextBillingDate: '2026-08-01',
        featuresIncluded: 'Unlimited monitors, 30-day retention',
      });

      // Assert
      expect(result.success).toBe(true);
      expect(provider.send).toHaveBeenCalledWith(
        expect.objectContaining({ subject: expect.stringContaining('Pro') }),
      );
    });
  });

  // ── sendSubscriptionExpiringEmail ─────────────────────────────────────────

  describe('sendSubscriptionExpiringEmail()', () => {
    it('includes days remaining in subject line', async () => {
      // Arrange & Act
      await service.sendSubscriptionExpiringEmail('u@x.com', 'Alice', 'B', {
        planName: 'Pro',
        expirationDate: '2026-07-15',
        daysRemaining: 7,
      });

      // Assert
      expect(provider.send).toHaveBeenCalledWith(
        expect.objectContaining({ subject: expect.stringContaining('7') }),
      );
    });
  });

  // ── sendSubscriptionExpiredEmail ──────────────────────────────────────────

  describe('sendSubscriptionExpiredEmail()', () => {
    it('sends a subscription-expired email', async () => {
      // Arrange & Act
      const result = await service.sendSubscriptionExpiredEmail('u@x.com', 'Alice', 'B', {
        planName: 'Pro',
        expiredDate: '2026-07-01',
      });

      // Assert
      expect(result.success).toBe(true);
    });
  });

  // ── verifyConnection ──────────────────────────────────────────────────────

  describe('verifyConnection()', () => {
    it('delegates to the email provider and returns true on success', async () => {
      // Arrange
      provider.verify.mockResolvedValueOnce(true);

      // Act
      const result = await service.verifyConnection();

      // Assert
      expect(provider.verify).toHaveBeenCalledTimes(1);
      expect(result).toBe(true);
    });

    it('returns false when provider verification fails', async () => {
      // Arrange
      provider.verify.mockResolvedValueOnce(false);

      // Act
      const result = await service.verifyConnection();

      // Assert
      expect(result).toBe(false);
    });
  });

  // ── getSubject fallback ───────────────────────────────────────────────────

  describe('sendTemplateEmail() subject generation', () => {
    it('uses APP_NAME from ConfigService in subject lines', async () => {
      // Arrange
      const configService = buildMockConfigService({ APP_NAME: 'MyApp' });
      const svc = buildEmailService(provider, configService);
      await svc.onModuleInit();

      // Act
      await svc.sendWelcomeEmail('u@x.com', 'Alice', 'B');

      // Assert
      expect(provider.send).toHaveBeenCalledWith(
        expect.objectContaining({ subject: expect.stringContaining('MyApp') }),
      );
    });
  });
});
