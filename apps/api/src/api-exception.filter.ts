import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp(); const response = ctx.getResponse<Response>(); const request = ctx.getRequest<Request>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const raw = exception instanceof HttpException ? exception.getResponse() : 'Internal server error';
    const message = typeof raw === 'string' ? raw : (raw as { message?: string | string[] }).message ?? 'Request failed';
    response.status(status).json({ error: { statusCode: status, code: exception instanceof HttpException ? exception.name : 'INTERNAL_SERVER_ERROR', message }, meta: { timestamp: new Date().toISOString(), path: request.url } });
  }
}
