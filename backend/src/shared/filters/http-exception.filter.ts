/**
 * HTTP Exception Filter
 *
 * Provides standardized error response format across the application
 * Handles both custom errors and NestJS HttpExceptions
 */

import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Response } from "express";
import { RpcException } from "@nestjs/microservices";
import { Observable, throwError } from "rxjs";
import { BaseError } from "../errors/BaseError";
import { RateLimitError } from "../errors/RateLimitError";

/** gRPC status codes (numeric, from @grpc/grpc-js `status`). */
const GRPC_STATUS_BY_HTTP: Record<number, number> = {
  400: 3, // INVALID_ARGUMENT
  401: 16, // UNAUTHENTICATED
  403: 7, // PERMISSION_DENIED
  404: 5, // NOT_FOUND
  409: 6, // ALREADY_EXISTS
  413: 8, // RESOURCE_EXHAUSTED
  429: 8, // RESOURCE_EXHAUSTED
};
const GRPC_INTERNAL = 13;

export interface ErrorResponse {
  /** Always false on an error — lets clients branch on `data.success`. */
  success: false;
  /** Top-level mirrors so clients reading `data.message` / `data.code` /
   *  `data.statusCode` get the real reason (not just the nested `error.*`).
   *  `message` is ALWAYS a human-readable string (validation arrays joined). */
  statusCode: number;
  code: string;
  message: string;
  details?: Record<string, any>;
  // Nested object kept for backward compatibility (existing consumers + tests).
  error: {
    code: string;
    message: string;
    statusCode: number;
    details?: Record<string, any>;
    timestamp: string;
    path: string;
  };
  timestamp: string;
  path: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void | Observable<never> {
    if (host.getType() !== "http") {
      // Non-HTTP (gRPC): keep the real status instead of INTERNAL, never
      // leak internals for unexpected errors.
      if (exception instanceof RpcException) {
        // Guards (e.g. GrpcIngestionAuthGuard) already carry a gRPC status.
        return throwError(() => exception.getError());
      }
      const status =
        exception instanceof HttpException ? exception.getStatus() : 500;
      return throwError(() => ({
        code: GRPC_STATUS_BY_HTTP[status] ?? GRPC_INTERNAL,
        message:
          exception instanceof HttpException
            ? exception.message
            : "Internal server error",
      }));
    }
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorCode = "INTERNAL_SERVER_ERROR";
    let message = "An unexpected error occurred";
    let details: Record<string, any> | undefined;

    // Handle custom BaseError instances
    if (exception instanceof BaseError) {
      statusCode = exception.statusCode;
      errorCode = exception.errorCode;
      message = exception.message;
      details = exception.details;

      // Log operational errors at warn level
      if (exception.isOperational) {
        this.logger.warn(
          `Operational error: ${errorCode} - ${message}`,
          exception.stack,
        );
      } else {
        // Log non-operational errors at error level
        this.logger.error(
          `Non-operational error: ${errorCode} - ${message}`,
          exception.stack,
        );
      }
    }
    // Handle NestJS HttpException
    else if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === "object") {
        const responseObj = exceptionResponse as any;
        const rawMessage = responseObj.message ?? exception.message;

        if (Array.isArray(rawMessage)) {
          // class-validator (ValidationPipe) returns one message per failed
          // rule. Join them into a single readable string so `message` is never
          // an array, and keep the per-field list in details.validation.
          message = rawMessage.filter(Boolean).join("; ") || exception.message;
          errorCode = "VALIDATION_ERROR";
          details = {
            ...(responseObj.details ?? {}),
            validation: rawMessage,
          };
        } else {
          message = rawMessage;
          // Prefer an explicit UPPER_SNAKE error code; ignore Nest's reason
          // phrase (e.g. "Bad Request") in favor of a clean status-derived code.
          const rc = responseObj.code ?? responseObj.error;
          errorCode =
            typeof rc === "string" && /^[A-Z0-9_]+$/.test(rc)
              ? rc
              : this.getErrorCodeFromStatus(statusCode);
          details = responseObj.details;
        }
      } else {
        message = exceptionResponse as string;
        errorCode = this.getErrorCodeFromStatus(statusCode);
      }

      this.logger.warn(`HTTP Exception: ${statusCode} ${errorCode} - ${message}`);
    }
    // Handle unknown errors
    else {
      const error = exception as Error;
      message = error.message || message;
      errorCode = "INTERNAL_SERVER_ERROR";

      // Log unknown errors at error level with full stack trace
      this.logger.error(`Unexpected error: ${message}`, error.stack);

      // Don't expose internal error details outside of development
      if (process.env.NODE_ENV !== "development") {
        message = "An unexpected error occurred";
      }
    }

    const timestamp = new Date().toISOString();
    const path = request.url;
    const errorResponse: ErrorResponse = {
      success: false,
      // Top-level mirrors (clients read data.message / data.code directly).
      statusCode,
      code: errorCode,
      message,
      details,
      // Backward-compatible nested object.
      error: {
        code: errorCode,
        message,
        statusCode,
        details,
        timestamp,
        path,
      },
      timestamp,
      path,
    };

    // Add Retry-After header for rate limit errors (Requirements: 10.9)
    if (exception instanceof RateLimitError && exception.retryAfter) {
      response.setHeader("Retry-After", exception.retryAfter.toString());
    }

    response.status(statusCode).json(errorResponse);
  }

  private getErrorCodeFromStatus(statusCode: number): string {
    const statusCodeMap: Record<number, string> = {
      400: "BAD_REQUEST",
      401: "UNAUTHORIZED",
      403: "FORBIDDEN",
      404: "NOT_FOUND",
      409: "CONFLICT",
      422: "UNPROCESSABLE_ENTITY",
      429: "TOO_MANY_REQUESTS",
      500: "INTERNAL_SERVER_ERROR",
      502: "BAD_GATEWAY",
      503: "SERVICE_UNAVAILABLE",
    };

    return statusCodeMap[statusCode] || "UNKNOWN_ERROR";
  }
}
