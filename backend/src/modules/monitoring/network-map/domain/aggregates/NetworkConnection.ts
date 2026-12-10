export enum ConnectionType {
  TCP = "tcp",
  UDP = "udp",
  HTTP = "http",
  HTTPS = "https",
  GRPC = "grpc",
  WEBSOCKET = "websocket",
  DNS = "dns",
  ICMP = "icmp",
}

export enum ConnectionStatus {
  ESTABLISHED = "established",
  LISTENING = "listening",
  CLOSED = "closed",
  FAILED = "failed",
}

export interface NetworkConnection {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  type: ConnectionType;
  status: ConnectionStatus;
  sourcePort?: number;
  targetPort?: number;
  protocol?: string;
  bandwidth?: number;
  latency?: number;
  packetLoss?: number;
  metadata?: Record<string, unknown>;
  organizationId: string;
  createdAt: Date;
  updatedAt: Date;
}
