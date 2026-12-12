import { Controller, Get } from '@nestjs/common';
@Controller('health')
export class HealthController { @Get() getHealth() { return { status: 'ok', authentication: process.env.DEMO_AUTH_ENABLED === 'true' ? 'demo-authentication (not identity verification)' : 'configured', persistence: 'PostgreSQL when available; otherwise in-memory demo data', service: 'jansetu-api' }; } }
