import 'reflect-metadata';
import { UptimeCheck, CheckStatus, CheckTiming, SslInfo } from '../domain/aggregates/UptimeCheck';

const MONITOR_ID = 'mon-00000000-0000-0000-0000-000000000001';

describe('UptimeCheck aggregate — create', () => {
  it('creates a successful check result', () => {
    const now = new Date();
    const check = UptimeCheck.create({
      id: 'chk-1',
      monitorId: MONITOR_ID,
      status: CheckStatus.SUCCESS,
      statusCode: 200,
      responseTime: 145,
      message: 'OK',
      checkedAt: now,
    });

    expect(check.id).toBe('chk-1');
    expect(check.monitorId).toBe(MONITOR_ID);
    expect(check.status).toBe(CheckStatus.SUCCESS);
    expect(check.statusCode).toBe(200);
    expect(check.responseTime).toBe(145);
    expect(check.message).toBe('OK');
    expect(check.checkedAt).toBe(now);
  });

  it('creates a failure check result', () => {
    const now = new Date();
    const check = UptimeCheck.create({
      id: 'chk-2',
      monitorId: MONITOR_ID,
      status: CheckStatus.FAILURE,
      responseTime: 0,
      error: 'ECONNREFUSED',
      checkedAt: now,
    });

    expect(check.status).toBe(CheckStatus.FAILURE);
    expect(check.error).toBe('ECONNREFUSED');
    expect(check.statusCode).toBeUndefined();
  });

  it('creates a timeout check result', () => {
    const now = new Date();
    const check = UptimeCheck.create({
      id: 'chk-3',
      monitorId: MONITOR_ID,
      status: CheckStatus.TIMEOUT,
      responseTime: 30000,
      error: 'ETIMEDOUT',
      checkedAt: now,
    });

    expect(check.status).toBe(CheckStatus.TIMEOUT);
    expect(check.responseTime).toBe(30000);
  });

  it('stores timing breakdown when provided', () => {
    const timing: CheckTiming = {
      dnsLookup: 5,
      tcpConnection: 20,
      tlsHandshake: 50,
      firstByte: 60,
      contentTransfer: 10,
      total: 145,
    };
    const check = UptimeCheck.create({
      id: 'chk-4',
      monitorId: MONITOR_ID,
      status: CheckStatus.SUCCESS,
      statusCode: 200,
      responseTime: 145,
      timing,
      checkedAt: new Date(),
    });

    expect(check.timing).toEqual(timing);
  });

  it('stores SSL info when provided', () => {
    const sslInfo: SslInfo = {
      valid: true,
      issuer: "Let's Encrypt",
      subject: 'CN=example.com',
      validFrom: new Date('2026-01-01'),
      validTo: new Date('2026-04-01'),
      daysUntilExpiry: 39,
      protocol: 'TLSv1.3',
      cipher: 'TLS_AES_128_GCM_SHA256',
    };

    const check = UptimeCheck.create({
      id: 'chk-5',
      monitorId: MONITOR_ID,
      status: CheckStatus.SUCCESS,
      statusCode: 200,
      responseTime: 120,
      sslInfo,
      checkedAt: new Date(),
    });

    expect(check.sslInfo).toEqual(sslInfo);
    expect(check.sslInfo?.valid).toBe(true);
    expect(check.sslInfo?.daysUntilExpiry).toBe(39);
  });

  it('stores IP address and region when provided', () => {
    const check = UptimeCheck.create({
      id: 'chk-6',
      monitorId: MONITOR_ID,
      status: CheckStatus.SUCCESS,
      statusCode: 200,
      responseTime: 100,
      ipAddress: '93.184.216.34',
      region: 'us-east-1',
      checkedAt: new Date(),
    });

    expect(check.ipAddress).toBe('93.184.216.34');
    expect(check.region).toBe('us-east-1');
  });
});

describe('UptimeCheck aggregate — reconstitute', () => {
  it('reconstitutes check from stored props', () => {
    const now = new Date();
    const props = {
      id: 'chk-recon',
      monitorId: MONITOR_ID,
      status: CheckStatus.SUCCESS,
      statusCode: 200,
      responseTime: 88,
      message: 'OK',
      checkedAt: now,
    };

    const check = UptimeCheck.reconstitute(props);

    expect(check.id).toBe('chk-recon');
    expect(check.status).toBe(CheckStatus.SUCCESS);
    expect(check.checkedAt).toBe(now);
  });
});

describe('UptimeCheck — check type variants', () => {
  it('handles HTTP check with status code 200', () => {
    const check = UptimeCheck.create({
      id: 'http-chk',
      monitorId: MONITOR_ID,
      status: CheckStatus.SUCCESS,
      statusCode: 200,
      responseTime: 50,
      checkedAt: new Date(),
    });
    expect(check.status).toBe(CheckStatus.SUCCESS);
    expect(check.statusCode).toBe(200);
  });

  it('handles TCP check (no status code, no SSL info)', () => {
    const check = UptimeCheck.create({
      id: 'tcp-chk',
      monitorId: MONITOR_ID,
      status: CheckStatus.SUCCESS,
      responseTime: 5,
      checkedAt: new Date(),
    });
    expect(check.status).toBe(CheckStatus.SUCCESS);
    expect(check.statusCode).toBeUndefined();
    expect(check.sslInfo).toBeUndefined();
  });

  it('handles DNS check (no HTTP fields)', () => {
    const check = UptimeCheck.create({
      id: 'dns-chk',
      monitorId: MONITOR_ID,
      status: CheckStatus.SUCCESS,
      responseTime: 8,
      message: 'Resolved: 93.184.216.34',
      checkedAt: new Date(),
    });
    expect(check.message).toBe('Resolved: 93.184.216.34');
  });

  it('handles SSL cert expiry check — reports expiry in sslInfo', () => {
    const sslInfo: SslInfo = {
      valid: false,
      daysUntilExpiry: -5,
      issuer: 'DigiCert',
    };

    const check = UptimeCheck.create({
      id: 'ssl-chk',
      monitorId: MONITOR_ID,
      status: CheckStatus.FAILURE,
      responseTime: 120,
      sslInfo,
      error: 'SSL certificate expired',
      checkedAt: new Date(),
    });

    expect(check.status).toBe(CheckStatus.FAILURE);
    expect(check.sslInfo?.valid).toBe(false);
    expect(check.sslInfo?.daysUntilExpiry).toBe(-5);
  });
});
