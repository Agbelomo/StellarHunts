import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ErrorResponseDto } from '../dto/error-response.dto';

/**
 * Attaches the standard error responses (400, 401, 403, 404, 429, 500) to a
 * controller method (issue #1209).
 *
 * Usage — apply to any route handler that can produce these errors:
 *
 * ```ts
 * @Get('puzzles/active')
 * @ApiCommonErrorResponses()
 * findActive() { … }
 * ```
 *
 * Individual responses may be overridden by placing a more-specific
 * `@ApiResponse` decorator after `@ApiCommonErrorResponses()` on the same
 * method.
 */
export function ApiCommonErrorResponses() {
  return applyDecorators(
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Validation failed or malformed request body.',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: HttpStatus.UNAUTHORIZED,
      description: 'Missing or invalid authentication token.',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: HttpStatus.FORBIDDEN,
      description: 'Insufficient permissions for the requested operation.',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'The requested resource was not found.',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: HttpStatus.TOO_MANY_REQUESTS,
      description: 'Rate limit exceeded — try again later.',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      description: 'Unexpected server error.',
      type: ErrorResponseDto,
    }),
  );
}
