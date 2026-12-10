# TelemetryFlow Monitoring API Documentation

This document provides an overview of the API documentation available for TelemetryFlow monitoring modules.

## Available API Specifications

All API specifications follow the OpenAPI 3.0.3 standard and include:

- Complete endpoint documentation
- Request/response schemas
- Authentication requirements
- Example payloads
- Error responses

### 1. Uptime Monitoring API

**Location**: `backend/src/modules/monitoring/uptime/docs/api/openapi.yaml`

**Base Path**: `/api/v1/monitoring/uptime`

**Features**:

- Monitor management (24+ monitor types)
- Check history and statistics
- Monitor groups
- Pause/resume monitoring
- SSL certificate monitoring
- Multi-region checks

**Key Endpoints**:

- `GET /monitors` - List all monitors
- `POST /monitors` - Create monitor
- `GET /monitors/{id}/checks` - Get check history
- `GET /monitors/{id}/stats` - Get uptime statistics
- `POST /monitors/{id}/pause` - Pause monitoring
- `POST /monitors/{id}/resume` - Resume monitoring

### 2. Network Map API

**Location**: `backend/src/modules/monitoring/network-map/docs/api/openapi.yaml`

**Base Path**: `/api/v1/monitoring/network-map`

**Features**:

- Network topology visualization
- Node management (servers, containers, pods, etc.)
- Connection tracking
- Traffic metrics
- Network flow analysis

**Key Endpoints**:

- `GET /` - Get complete network map
- `GET /nodes` - List network nodes
- `POST /nodes` - Create network node
- `GET /nodes/{id}/traffic` - Get node traffic metrics
- `POST /connections` - Create connection
- `GET /topology` - Get topology graph
- `GET /flow` - Get network flow analysis

### 3. Service Map API

**Location**: `backend/src/modules/monitoring/service-map/docs/api/openapi.yaml`

**Base Path**: `/api/v1/monitoring/service-map`

**Features**:

- Service topology visualization
- Service dependency tracking
- Health metrics
- Service mesh monitoring

**Key Endpoints**:

- `GET /` - Get complete service map
- `GET /services` - List services
- `POST /services` - Create service
- `GET /services/{id}/dependencies` - Get service dependencies
- `GET /services/{id}/health` - Get health metrics
- `POST /dependencies` - Create dependency
- `GET /topology` - Get service topology

### 4. Status Page API

**Location**: `backend/src/modules/monitoring/status-page/docs/api/openapi.yaml`

**Base Paths**:

- `/api/v1/status-pages` (authenticated)
- `/api/v1/public/status` (public, no auth)

**Features**:

- Public status pages
- Incident management
- Subscriber notifications
- Custom domain support
- Scheduled maintenance

**Key Endpoints**:

- `GET /status-pages` - List status pages
- `POST /status-pages` - Create status page
- `POST /status-pages/{id}/monitors` - Add monitor
- `POST /status-pages/{id}/incidents` - Create incident
- `GET /status-pages/{id}/subscribers` - List subscribers
- `GET /public/status/{slug}` - Get public status page (no auth)
- `POST /public/status/{slug}/subscribe` - Subscribe (no auth)

## Authentication

All authenticated endpoints require a Bearer token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

Public endpoints (status page public views, subscriptions) do not require authentication.

## Viewing the Documentation

### Using Swagger UI

You can view and interact with the API documentation using Swagger UI:

1. **Online Swagger Editor**:
   - Visit https://editor.swagger.io/
   - Copy and paste the OpenAPI YAML content
   - View interactive documentation

2. **Local Swagger UI**:

   ```bash
   # Install swagger-ui-watcher
   npm install -g swagger-ui-watcher

   # View uptime API
   swagger-ui-watcher backend/src/modules/monitoring/uptime/docs/api/openapi.yaml

   # View network-map API
   swagger-ui-watcher backend/src/modules/monitoring/network-map/docs/api/openapi.yaml

   # View service-map API
   swagger-ui-watcher backend/src/modules/monitoring/service-map/docs/api/openapi.yaml

   # View status-page API
   swagger-ui-watcher backend/src/modules/monitoring/status-page/docs/api/openapi.yaml
   ```

### Using Redoc

For a cleaner, documentation-focused view:

```bash
# Install redoc-cli
npm install -g redoc-cli

# Generate HTML documentation
redoc-cli bundle backend/src/modules/monitoring/uptime/docs/api/openapi.yaml -o uptime-api-docs.html
```

### Using Postman

1. Open Postman
2. Click "Import"
3. Select the OpenAPI YAML file
4. Postman will create a collection with all endpoints

## API Versioning

Current API version: **v1**

All endpoints are prefixed with `/api/v1/` to support future versioning.

## Rate Limiting

API rate limits (if implemented):

- Authenticated requests: 1000 requests per hour
- Public endpoints: 100 requests per hour per IP

## Error Responses

All APIs follow a consistent error response format:

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request"
}
```

Common HTTP status codes:

- `200` - Success
- `201` - Created
- `204` - No Content (successful deletion)
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `500` - Internal Server Error

## Pagination

List endpoints support pagination with query parameters:

```
GET /monitors?page=1&limit=20
```

Response includes pagination metadata:

```json
{
  "data": [...],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

## Filtering and Sorting

Many list endpoints support filtering:

```
GET /monitors?status=up&type=http
GET /nodes?cluster=production&status=healthy
GET /services?namespace=default&environment=production
```

## WebSocket Support

Real-time updates are available via WebSocket connections (if implemented):

```
ws://api.telemetryflow.id/ws/monitoring/uptime
ws://api.telemetryflow.id/ws/monitoring/network-map
ws://api.telemetryflow.id/ws/monitoring/service-map
```

## SDK and Client Libraries

Official client libraries (if available):

- JavaScript/TypeScript: `@telemetryflow/monitoring-client`
- Python: `telemetryflow-monitoring`
- Go: `github.com/telemetryflow/monitoring-go`

## Support

For API support and questions:

- Email: support@telemetryflow.id
- Documentation: https://docs.telemetryflow.id
- GitHub Issues: https://github.com/telemetryflow/platform

## Contributing

To update API documentation:

1. Edit the OpenAPI YAML file in the respective module
2. Validate the spec using `swagger-cli validate <file>`
3. Update this README if adding new modules
4. Submit a pull request

## Changelog

See individual module CHANGELOG.md files for API changes:

- `backend/src/modules/monitoring/uptime/CHANGELOG.md`
- `backend/src/modules/monitoring/network-map/CHANGELOG.md`
- `backend/src/modules/monitoring/service-map/CHANGELOG.md`
- `backend/src/modules/monitoring/status-page/CHANGELOG.md`
