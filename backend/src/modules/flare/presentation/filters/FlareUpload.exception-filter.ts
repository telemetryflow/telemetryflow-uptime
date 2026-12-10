import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  PayloadTooLargeException,
} from "@nestjs/common";
import { HttpExceptionFilter } from "@/shared/filters/http-exception.filter";

/**
 * Translates multer upload errors into clean HTTP responses, then defers to the
 * shared HttpExceptionFilter for formatting. Without this, a `LIMIT_FILE_SIZE`
 * (file over the cap) surfaces as a 500; here it becomes a 413, and other multer
 * errors (unexpected/extra file parts) a 400. Every non-multer error — including
 * the BadRequest/NotFound the services throw — passes straight through to super.
 */
@Catch()
export class FlareUploadExceptionFilter extends HttpExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const e = exception as { name?: string; code?: string };
    if (e && e.name === "MulterError") {
      const mapped =
        e.code === "LIMIT_FILE_SIZE"
          ? new PayloadTooLargeException(
              "Flare archive exceeds the maximum allowed size",
            )
          : new BadRequestException(
              `Invalid multipart upload (${e.code ?? "unknown"})`,
            );
      super.catch(mapped, host);
      return;
    }
    super.catch(exception, host);
  }
}
