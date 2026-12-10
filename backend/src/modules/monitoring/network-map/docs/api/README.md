# Network Map API Documentation

## Base URL

`/monitoring/network-map`

## Authentication

All endpoints require JWT Bearer token authentication.

## Endpoints

### Get Complete Network Map

```http
GET /monitoring/network-map
```

**Query Parameters:**

- `cluster` (optional): Filter by cluster
- `namespace` (optional): Filter by namespace

**Response:**

```json
{
  "nodes": [...],
  "connections": [...]
}
```

### List Nodes

```http
GET /monitoring/network-map/nodes
```

**Query Parameters:**

- `type` (optional): Filter by node type
- `status` (optional): Filter by status
- `cluster` (optional): Filter by cluster

**Response:**

```json
[
  {
    "id": "uuid",
    "name": "web-server-01",
    "type": "server",
    "status": "online",
    "ipAddress": "192.168.1.100",
    "hostname": "web01.telemetryflow.id",
    "port": 80,
    "cluster": "prod-cluster",
    "namespace": "production",
    "region": "us-east-1",
    "zone": "us-east-1a",
    "tags": ["web", "production"],
    "metrics": {
      "cpuUsage": 45.2,
      "memoryUsage": 62.5,
      "diskUsage": 35.8,
      "networkIn": 1024000,
      "networkOut": 512000,
      "activeConnections": 150
    },
    "createdAt": "2024-01-01T00:00:00Z",
    "updatedAt": "2024-01-01T00:00:00Z"
  }
]
```

### Get Node Details

```http
GET /monitoring/network-map/nodes/:id
```

**Response:** Node object with full details

### Create Node

```http
POST /monitoring/network-map/nodes
```

**Request Body:**

```json
{
  "name": "web-server-01",
  "type": "server",
  "ipAddress": "192.168.1.100",
  "hostname": "web01.telemetryflow.id",
  "port": 80,
  "cluster": "prod-cluster",
  "namespace": "production",
  "region": "us-east-1",
  "zone": "us-east-1a",
  "tags": ["web", "production"],
  "metadata": {}
}
```

**Response:** Node object (201 Created)

### Update Node

```http
PUT /monitoring/network-map/nodes/:id
```

**Request Body:**

```json
{
  "name": "web-server-01-updated",
  "port": 8080
}
```

**Response:** Updated node object (200 OK)

### Delete Node

```http
DELETE /monitoring/network-map/nodes/:id
```

**Response:** 204 No Content

### Get Node Connections

```http
GET /monitoring/network-map/nodes/:id/connections
```

**Response:**

```json
[
  {
    "id": "uuid",
    "sourceNodeId": "web-server-id",
    "targetNodeId": "database-id",
    "type": "tcp",
    "status": "established",
    "sourcePort": 45678,
    "targetPort": 5432,
    "protocol": "postgresql",
    "bandwidth": 1024000,
    "latency": 2.5,
    "packetLoss": 0.01,
    "createdAt": "2024-01-01T00:00:00Z",
    "updatedAt": "2024-01-01T00:00:00Z"
  }
]
```

### Get Node Traffic

```http
GET /monitoring/network-map/nodes/:id/traffic
```

**Query Parameters:**

- `from` (optional): Start date (ISO 8601)
- `to` (optional): End date (ISO 8601)

**Response:**

```json
{
  "nodeId": "uuid",
  "metrics": [
    {
      "cpuUsage": 45.2,
      "memoryUsage": 62.5,
      "diskUsage": 35.8,
      "networkIn": 1024000,
      "networkOut": 512000,
      "activeConnections": 150,
      "requestRate": 1500,
      "errorRate": 0.01,
      "timestamp": "2024-01-01T00:00:00Z"
    }
  ]
}
```

### Create Connection

```http
POST /monitoring/network-map/connections
```

**Request Body:**

```json
{
  "sourceNodeId": "web-server-id",
  "targetNodeId": "database-id",
  "type": "tcp",
  "sourcePort": 45678,
  "targetPort": 5432,
  "protocol": "postgresql",
  "metadata": {}
}
```

**Response:** Connection object (201 Created)

### Delete Connection

```http
DELETE /monitoring/network-map/connections/:id
```

**Response:** 204 No Content

### Get Topology

```http
GET /monitoring/network-map/topology
```

**Query Parameters:**

- `depth` (optional): Graph depth level (default: unlimited)

**Response:**

```json
{
  "nodes": [
    {
      "id": "uuid",
      "name": "web-server-01",
      "type": "server",
      "status": "online"
    }
  ],
  "edges": [
    {
      "source": "web-server-id",
      "target": "database-id",
      "type": "tcp"
    }
  ]
}
```

### Get Network Flow

```http
GET /monitoring/network-map/flow
```

**Query Parameters:**

- `from` (optional): Start date (ISO 8601)
- `to` (optional): End date (ISO 8601)

**Response:**

```json
{
  "flows": [
    {
      "sourceNodeId": "web-server-id",
      "targetNodeId": "database-id",
      "bandwidth": 1024000,
      "latency": 2.5,
      "packetLoss": 0.01
    }
  ],
  "totalBandwidth": 10240000,
  "avgLatency": 3.2
}
```

## Error Responses

All endpoints may return the following error responses:

**400 Bad Request:**

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "errors": []
}
```

**401 Unauthorized:**

```json
{
  "statusCode": 401,
  "message": "Unauthorized"
}
```

**404 Not Found:**

```json
{
  "statusCode": 404,
  "message": "Node not found"
}
```

**500 Internal Server Error:**

```json
{
  "statusCode": 500,
  "message": "Internal server error"
}
```
