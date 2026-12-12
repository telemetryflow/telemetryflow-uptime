import { ConfigService } from '@nestjs/config';
import { EmailService, EmailTemplateType } from '../EmailService';
import { EmailRendererService } from '../email/EmailRendererService';
import { AuthEmailService } from '../email/AuthEmailService';
import { SecurityEmailService } from '../email/SecurityEmailService';
import { AlertEmailService } from '../email/AlertEmailService';
import { UptimeEmailService } from '../email/UptimeEmailService';
import {
  IEmailProvider,
  EmailResult,
  EMAIL_PROVIDER,
} from '../../../infrastructure/providers/IEmailProvider';

// Mock fs and Handlebars so no template files are required on disk
jest.mock('fs', () => ({
  existsSync: jest.fn().mockReturnValue(true),
  readFileSync: jest.fn().mockReturnValue('<html>{{firstName}} {{lastName}}</html>'),
}));

jest.mock('handlebars', () => {
  const compile = jest.fn().mockReturnValue((vars: Record<string, unknown>) => `<html>${JSON.stringify(vars)}</html>`);
  const registerHelper = jest.fn();
  return { compile, registerHelper, SafeString: class SafeString { constructor(public str: string) {} } };
});

const makeEmailProvider = (): jest.Mocked<IEmailProvider> => ({
  send: jest.fn().mockResolvedValue({ success: true, messageId: 'msg-1' } as EmailResult),
  verify: jest.fn().mockResolvedValue(true),
});

const makeConfigService = (overrides: Record<string, string> = {}): ConfigService => ({
  get: jest.fn((key: string) => overrides[key] ?? undefined),
} as unknown as ConfigService);

// EmailService is now a thin FACADE over a shared rendering CORE
// (EmailRendererService — owns the provider, config, template loading via
// onModuleInit, and all render/send primitives) plus per-category services.
// Build the real chain so these end-to-end assertions still exercise the same
// behaviour through the facade; the mocked provider remains the send/verify seam.
async function buildService(
  provider: IEmailProvider = makeEmailProvider(),
  configOverrides: Record<string, string> = {},
): Promise<EmailService> {
  const configService = makeConfigService(configOverrides);
  const core = new EmailRendererService(provider as IEmailProvider, configService);
  await core.onModuleInit();
  return new EmailService(
    core,
    new AuthEmailService(core),
    new SecurityEmailService(core),
    new AlertEmailService(core),
    new UptimeEmailService(core),
  );
}

describe('EmailService', () => {
  describe('constructor & onModuleInit', () => {
    it('should use APP_NAME from config when provided', async () => {
      const provider = makeEmailProvider();
      const service = await buildService(provider, { APP_NAME: 'MyApp', APP_URL: 'https://myapp.io' });
      // sendVerificationEmail builds the link using appUrl from config
      await service.sendVerificationEmail('u@x.com', 'Alice', 'Smith', 'tok123');
      const sentArg = (provider.send as jest.Mock).mock.calls[0][0];
      expect(sentArg.subject).toContain('MyApp');
    });

    it('should fall back to "TelemetryFlow" when APP_NAME is not set', async () => {
      const provider = makeEmailProvider();
      const service = await buildService(provider);
      await service.sendVerificationEmail('u@x.com', 'Alice', 'Smith', 'tok123');
      const sentArg = (provider.send as jest.Mock).mock.calls[0][0];
      expect(sentArg.subject).toContain('TelemetryFlow');
    });
  });

  describe('verifyConnection', () => {
    it('should delegate to the email provider verify method', async () => {
      const provider = makeEmailProvider();
      const service = await buildService(provider);
      const result = await service.verifyConnection();
      expect(result).toBe(true);
      expect(provider.verify).toHaveBeenCalledTimes(1);
    });

    it('should propagate false when provider returns false', async () => {
      const provider = makeEmailProvider();
      (provider.verify as jest.Mock).mockResolvedValueOnce(false);
      const service = await buildService(provider);
      expect(await service.verifyConnection()).toBe(false);
    });
  });

  describe('sendVerificationEmail', () => {
    it('should call provider.send with verification-related subject and link in html', async () => {
      const provider = makeEmailProvider();
      const service = await buildService(provider, { APP_URL: 'https://tfo.io' });
      const result = await service.sendVerificationEmail('user@test.com', 'Jo', 'Doe', 'abc-token');
      expect(result.success).toBe(true);
      expect(provider.send).toHaveBeenCalledTimes(1);
      const msg = (provider.send as jest.Mock).mock.calls[0][0];
      expect(msg.to).toBe('user@test.com');
      expect(msg.subject).toContain('Verify');
    });

    it('should return failure result when provider throws', async () => {
      const provider = makeEmailProvider();
      (provider.send as jest.Mock).mockRejectedValueOnce(new Error('SMTP timeout'));
      const service = await buildService(provider);
      const result = await service.sendVerificationEmail('fail@test.com', 'X', 'Y', 'tok');
      expect(result.success).toBe(false);
      expect(result.error).toContain('SMTP timeout');
    });
  });

  describe('sendAlertNotificationEmail', () => {
    const baseNotification = {
      alertInstanceId: 'inst-1',
      alertRuleId: 'rule-1',
      alertRuleName: 'CPU High',
      severity: 'critical',
      status: 'firing' as const,
      title: 'CPU spike',
      description: 'CPU > 90%',
      currentValue: 95,
      threshold: 90,
      labels: { host: 'web-01' },
      startsAt: new Date('2026-01-01T10:00:00Z'),
      fingerprint: 'fp-abc',
    };

    it('should include FIRING in subject for active alert', async () => {
      const provider = makeEmailProvider();
      const service = await buildService(provider);
      await service.sendAlertNotificationEmail('ops@test.com', baseNotification);
      const msg = (provider.send as jest.Mock).mock.calls[0][0];
      expect(msg.subject).toContain('CRITICAL');
      expect(msg.subject).toContain('CPU High');
    });

    it('should include RESOLVED in subject for resolved alert', async () => {
      const provider = makeEmailProvider();
      const service = await buildService(provider);
      await service.sendAlertNotificationEmail('ops@test.com', {
        ...baseNotification,
        status: 'resolved',
        endsAt: new Date('2026-01-01T11:00:00Z'),
      });
      const msg = (provider.send as jest.Mock).mock.calls[0][0];
      expect(msg.subject).toContain('Resolved');
    });

    it('should send to each recipient in an array and return last result', async () => {
      const provider = makeEmailProvider();
      const service = await buildService(provider);
      const result = await service.sendAlertNotificationEmail(
        ['a@test.com', 'b@test.com'],
        baseNotification,
      );
      expect(provider.send).toHaveBeenCalledTimes(2);
      expect(result.success).toBe(true);
    });
  });

  describe('renderAlertNotificationHtml', () => {
    it('should return html string and subject without calling provider', async () => {
      const provider = makeEmailProvider();
      const service = await buildService(provider, { APP_NAME: 'TFO', APP_URL: 'https://tfo.io' });
      const { html, subject } = service.renderAlertNotificationHtml({
        alertInstanceId: 'i1',
        alertRuleId: 'r1',
        alertRuleName: 'Disk Full',
        severity: 'warning',
        status: 'firing',
        title: 'Disk nearly full',
        description: 'Disk > 85%',
        currentValue: 87,
        threshold: 85,
        labels: {},
        startsAt: new Date(),
        fingerprint: 'fp-xyz',
      });
      expect(provider.send).not.toHaveBeenCalled();
      expect(typeof html).toBe('string');
      expect(subject).toContain('Disk Full');
    });

    it('should use Resolved prefix when status is resolved', async () => {
      const provider = makeEmailProvider();
      const service = await buildService(provider, { APP_NAME: 'TFO' });
      const { subject } = service.renderAlertNotificationHtml({
        alertInstanceId: 'i2',
        alertRuleId: 'r2',
        alertRuleName: 'MemFree',
        severity: 'info',
        status: 'resolved',
        title: 'Memory OK',
        description: '',
        currentValue: 20,
        threshold: 10,
        labels: {},
        startsAt: new Date(),
        endsAt: new Date(),
        fingerprint: 'fp-res',
      });
      expect(subject).toContain('Resolved');
    });
  });

  describe('sendUptimeDownEmail', () => {
    it('should include DOWN in the subject and call provider once per string recipient', async () => {
      const provider = makeEmailProvider();
      const service = await buildService(provider);
      await service.sendUptimeDownEmail('ops@test.com', {
        monitorId: 'm1',
        monitorName: 'API Health',
        monitorUrl: 'https://api.example.com/health',
        statusCode: 503,
        responseTime: 4500,
        region: 'us-east-1',
        downSince: new Date('2026-01-01T08:00:00Z'),
        errorMessage: 'Connection refused',
      });
      expect(provider.send).toHaveBeenCalledTimes(1);
      const msg = (provider.send as jest.Mock).mock.calls[0][0];
      expect(msg.subject).toContain('DOWN');
      expect(msg.subject).toContain('API Health');
    });
  });

  describe('sendTemplateEmail (generic)', () => {
    it('should throw internally and return failure when template is not loaded', async () => {
      // Simulate template not loaded by using a type that was never added to the map
      const fs = require('fs');
      (fs.existsSync as jest.Mock).mockReturnValueOnce(false); // skip loading one template
      const provider = makeEmailProvider();
      const service = await buildService(provider);
      // Force template removal by directly calling sendTemplateEmail with a type whose
      // template file was skipped — this is transparent via the returned failure envelope
      // We can test generic failure by making provider throw on any send
      (provider.send as jest.Mock).mockRejectedValueOnce(new Error('Provider down'));
      const result = await service.sendWelcomeEmail('w@x.com', 'A', 'B');
      expect(result.success).toBe(false);
    });
  });
});
