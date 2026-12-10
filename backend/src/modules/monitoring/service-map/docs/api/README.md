# Service Map API Documentation

## Base URL

`/monitoring/service-map`

## Authentication

All endpoints require JWT Bearer token authentication.

## Endpoints

### Get Complete Service Map

```http
GET /monitoring/service-map
```

**Query Parameters:**

- `namespace` (optional): Filter by namespace
- `environment` (optional): Filter by environment

**Response:**

```json
{
  "services": [...],
  "dependencies": [...]
}
```

### List Services

```http
GET /monitoring/service-map/services
```

**Query Parameters:**

- `type` (optional): Filter by service type
- `status` (optional): Filter by status
- `namespace` (optional): Filter by namespace

**Response:**

```json
[
  {
    "id": "uuid",
    "name": "api-gateway",
    "type": "api",
    "status": "healthy",
    "version": "1.0.0",
    "endpoint": "https://api.telemetryflow.id",
    "namespace": "production",
    "environment": "prod",
    "tags": ["critical", "public"],
    "health": {
      "healthScore": 95.5,
      "uptime": 99.9,
      "avgLatency": 45.2,
      "errorRate": 0.01,
      "requestRate": 1500
    },
    "createdAt": "2024-01-01T00:00:00Z",
    "updatedAt": "2024-01-01T00:00:00Z"
  }
]
```

### Get Service Details

```http
GET /monitoring/service-map/services/:id
```

**Response:**

```json
{
  "id": "uuid",
  "name": "api-gateway",
  "type": "api",
  "status": "healthy",
  "version": "1.0.0",
  "description": "Main API Gateway",
  "endpoint": "https://api.telemetryflow.id",
  "namespace": "production",
  "environment": "prod",
  "tags": ["critical", "public"],
  "metadata": {},
  "health": {
    "healthScore": 95.5,
    "uptime": 99.9,
    "avgLatency": 45.2,
    "errorRate": 0.01,
    "requestRate": 1500
  },
  "createdAt": "2024-01-01T00:00:00Z",
  "updatedAt": "2024-01-01T00:00:00Z"
}
```

### Create Service

```http
POST /monitoring/service-map/services
```

**Request Body:**

```json
{
  "name": "api-gateway",
  "type": "api",
  "version": "1.0.0",
  "description": "Main API Gateway",
  "endpoint": "https://api.telemetryflow.id",
  "namespace": "production",
  "environment": "prod",
  "tags": ["critical", "public"],
  "metadata": {}
}
```

**Response:** Service object (201 Created)

### Update Service

```http
PUT /monitoring/service-map/services/:id
```

**Request Body:**

```json
{
  "name": "api-gateway-v2",
  "version": "2.0.0",
  "description": "Updated API Gateway"
}
```

**Response:** Updated service object (200 OK)

### Delete Service

```http
DELETE /monitoring/service-map/services/:id
```

**Response:** 204 No Content

### Get Service Dependencies

```http
GET /monitoring/service-map/services/:id/dependencies
```

**Response:**

```json
[
  {
    "id": "uuid",
    "sourceServiceId": "api-gateway-id",
    "targetServiceId": "user-service-id",
    "type": "sync",
    "status": "active",
    "protocol": "http",
    "latencyMs": 45.2,
    "errorRate": 0.01,
    "requestRate": 1500,
    "createdAt": "2024-01-01T00:00:00Z",
    "updatedAt": "2024-01-01T00:00:00Z"
  }
]
```

### Get Service Health

```http
GET /monitoring/service-map/services/:id/health
```

**Query Parameters:**

- `from` (optional): Start date (ISO 8601)
- `to` (optional): End date (ISO 8601)

**Response:**

```json
{
  "serviceId": "uuid",
  "metrics": [
    {
      "healthScore": 95.5,
      "uptime": 99.9,
      "avgLatency": 45.2,
      "errorRate": 0.01,
      "requestRate": 1500,
      "timestamp": "2024-01-01T00:00:00Z"
    }
  ]
}
```

### Create Dependency

```http
POST /monitoring/service-map/dependencies
```

**Request Body:**

```json
{
  "sourceServiceId": "api-gateway-id",
  "targetServiceId": "user-service-id",
  "type": "sync",
  "protocol": "http",
  "metadata": {}
}
```

**Response:** Dependency object (201 Created)

### Delete Dependency

```http
DELETE /monitoring/service-map/dependencies/:id
```

**Response:** 204 No Content

### Get Topology

```http
GET /monitoring/service-map/topology
```

**Query Parameters:**

- `depth` (optional): Graph depth level (default: unlimited)

**Response:**

```json
{
  "nodes": [
    {
      "id": "uuid",
      "name": "api-gateway",
      "type": "api",
      "status": "healthy"
    }
  ],
  "edges": [
    {
      "source": "api-gateway-id",
      "target": "user-service-id",
      "type": "sync"
    }
  ]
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
  "message": "Service not found"
}
```

**500 Internal Server Error:**

```json
{
  "statusCode": 500,
  "message": "Internal server error"
}
```
