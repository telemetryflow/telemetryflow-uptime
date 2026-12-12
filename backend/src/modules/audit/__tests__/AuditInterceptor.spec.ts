import { of, throwError, lastValueFrom } from 'rxjs';
import { ExecutionContext, CallHandler } from '@nestjs/common';
import { AuditInterceptor } from '../audit.interceptor';
import {
  AuditService,
  AuditEventType,
  AuditEventResult,
} from '../audit.service';

// ── mock org-resolver so the interceptor does not need DB context ─────────────
jest.mock('@/shared/utils/org-resolver', () => ({
  resolveOrganizationId: jest.fn().mockReturnValue(''),
}));

// ── helpers ───────────────────────────────────────────────────────────────────

function makeMockAuditService(): jest.Mocked<Pick<AuditService, 'log'>> {
  return { log: jest.fn().mockResolvedValue(undefined) };
}

function makeMockContext(
  method: string,
  url: string,
  user?: Record<string, string>,
): ExecutionContext {
  const request = {
    method,
    url,
    ip: '127.0.0.1',
    headers: { 'user-agent': 'jest-test' },
    user: user ?? null,
  };
  return {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

function makeCallHandler(value: unknown = null): CallHandler {
  return { handle: () => of(value) };
}

function makeFailingCallHandler(error: Error): CallHandler {
  return { handle: () => throwError(() => error) };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('AuditInterceptor', () => {
  let auditService: jest.Mocked<Pick<AuditService, 'log'>>;
  let interceptor: AuditInterceptor;

  beforeEach(() => {
    auditService = makeMockAuditService();
    interceptor = new AuditInterceptor(auditService as unknown as AuditService);
  });

  // ── shouldSkip — routes that must NOT be audited ─────────────────────────────

  describe('shouldSkip()', () => {
    it('should skip OPTIONS preflight requests without calling auditService', async () => {
      const ctx = makeMockContext('OPTIONS', '/api/v2/iam/users');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(auditService.log).not.toHaveBeenCalled();
    });

    it('should skip health check routes', async () => {
      const ctx = makeMockContext('GET', '/health');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(auditService.log).not.toHaveBeenCalled();
    });

    it('should skip GET audit/logs to prevent self-logging', async () => {
      const ctx = makeMockContext('GET', '/api/v2/audit/logs');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(auditService.log).not.toHaveBeenCalled();
    });

    it('should skip GET audit/count', async () => {
      const ctx = makeMockContext('GET', '/api/v2/audit/count');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(auditService.log).not.toHaveBeenCalled();
    });

    it('should skip GET audit/statistics', async () => {
      const ctx = makeMockContext('GET', '/api/v2/audit/statistics');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(auditService.log).not.toHaveBeenCalled();
    });

    it('should NOT skip a POST to iam/users (must be audited)', async () => {
      const ctx = makeMockContext('POST', '/api/v2/iam/users', { id: 'user-1', email: 'a@b.com' });
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(auditService.log).toHaveBeenCalledTimes(1);
    });
  });

  // ── success path ──────────────────────────────────────────────────────────────

  describe('intercept() — successful handler', () => {
    it('should call auditService.log with SUCCESS result after handler completes', async () => {
      const ctx = makeMockContext('POST', '/api/v2/iam/users', { id: 'u-1', email: 'u@t.com' });
      const handler = makeCallHandler({ id: 'new-user' });

      await lastValueFrom(interceptor.intercept(ctx, handler));

      expect(auditService.log).toHaveBeenCalledTimes(1);
      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.result).toBe(AuditEventResult.SUCCESS);
    });

    it('should resolve event type AUTH for auth/login route', async () => {
      const ctx = makeMockContext('POST', '/api/v2/auth/login');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.eventType).toBe(AuditEventType.AUTH);
    });

    it('should resolve event type AUTHZ for iam routes', async () => {
      const ctx = makeMockContext('GET', '/api/v2/iam/roles');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.eventType).toBe(AuditEventType.AUTHZ);
    });

    it('should resolve event type SYSTEM for retention routes', async () => {
      const ctx = makeMockContext('PUT', '/api/v2/retention/policies/123');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.eventType).toBe(AuditEventType.SYSTEM);
    });

    it('should resolve event type DATA for kubernetes routes', async () => {
      // Use a state-changing verb: successful GETs on non-sensitive routes are
      // intentionally not audited (high-frequency "view" noise), so a mutation
      // is what actually exercises the kubernetes→DATA event-type classification.
      const ctx = makeMockContext('POST', '/api/v2/kubernetes/clusters');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.eventType).toBe(AuditEventType.DATA);
    });

    it('should use longest-prefix match for event type (auth/login beats auth)', async () => {
      const ctx = makeMockContext('POST', '/api/v2/auth/login');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.eventType).toBe(AuditEventType.AUTH);
    });

    it('should pass userId from authenticated user', async () => {
      const user = { id: 'user-abc', email: 'user@test.com' };
      const ctx = makeMockContext('DELETE', '/api/v2/iam/users/user-abc', user);
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.userId).toBe('user-abc');
    });

    it('should pass empty userId when request is unauthenticated', async () => {
      const ctx = makeMockContext('POST', '/api/v2/metrics');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.userId).toBe('');
    });

    it('should classify anonymous POST to metrics as SYSTEM event type', async () => {
      // No user attached — anonymous telemetry ingest → SYSTEM
      const ctx = makeMockContext('POST', '/api/v2/metrics');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.eventType).toBe(AuditEventType.SYSTEM);
    });

    it('should map POST method to "create" action verb', async () => {
      const ctx = makeMockContext('POST', '/api/v2/iam/users');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.action).toContain('create');
    });

    it('should map DELETE method to "delete" action verb', async () => {
      const ctx = makeMockContext('DELETE', '/api/v2/iam/users/abc');
      const handler = makeCallHandler();

      await lastValueFrom(interceptor.intercept(ctx, handler));

      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.action).toContain('delete');
    });
  });

  // ── error path ────────────────────────────────────────────────────────────────

  describe('intercept() — handler throws error', () => {
    it('should call auditService.log with FAILURE result on non-403 error', async () => {
      const ctx = makeMockContext('POST', '/api/v2/iam/users', { id: 'u-1', email: 'u@t.com' });
      const error = Object.assign(new Error('Internal Server Error'), { status: 500 });
      const handler = makeFailingCallHandler(error);

      await expect(lastValueFrom(interceptor.intercept(ctx, handler))).rejects.toThrow();
      expect(auditService.log).toHaveBeenCalledTimes(1);
      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.result).toBe(AuditEventResult.FAILURE);
    });

    it('should call auditService.log with DENIED result on 403 error', async () => {
      const ctx = makeMockContext('DELETE', '/api/v2/iam/users/x', { id: 'u-1', email: 'u@t.com' });
      const error = Object.assign(new Error('Forbidden'), { status: 403 });
      const handler = makeFailingCallHandler(error);

      await expect(lastValueFrom(interceptor.intercept(ctx, handler))).rejects.toThrow();
      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.result).toBe(AuditEventResult.DENIED);
    });

    it('should re-throw the original error after logging', async () => {
      const ctx = makeMockContext('POST', '/api/v2/iam/users', { id: 'u-2' });
      const originalError = Object.assign(new Error('Bad Request'), { status: 400 });
      const handler = makeFailingCallHandler(originalError);

      await expect(lastValueFrom(interceptor.intercept(ctx, handler))).rejects.toThrow('Bad Request');
    });

    it('should include the error message in the audit log', async () => {
      const ctx = makeMockContext('POST', '/api/v2/iam/users', { id: 'u-3' });
      const error = Object.assign(new Error('Validation failed'), { status: 422 });
      const handler = makeFailingCallHandler(error);

      await expect(lastValueFrom(interceptor.intercept(ctx, handler))).rejects.toThrow();
      const callArgs = auditService.log.mock.calls[0][0];
      expect(callArgs.errorMessage).toBe('Validation failed');
    });
  });
});

describe('AuditInterceptor on non-HTTP calls', () => {
  it('passes gRPC calls through untouched instead of reading request.url', () => {
    const audit = { log: jest.fn() };
    const interceptor = new AuditInterceptor(audit as never);
    const handle = jest.fn().mockReturnValue('stream');
    const rpc = { getType: () => 'rpc' } as unknown as ExecutionContext;

    const result = interceptor.intercept(rpc, { handle } as unknown as CallHandler);

    expect(result).toBe('stream');
    expect(audit.log).not.toHaveBeenCalled();
  });
});
