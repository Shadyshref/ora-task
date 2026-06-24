import 'dotenv/config';
import { z } from 'zod';
const envSchema = z.object({
    DATABASE_URL: z.string().url({ message: 'Invalid DATABASE_URL' }),
    PORT: z.coerce.number().default(4000),
    NODE_ENV: z.enum(['development', 'production']).default('development'),
    REDIS_HOST: z.string().default('localhost'),
    REDIS_PORT: z.coerce.number().default(6379),
    REDIS_PASSWORD: z.string().default(''),
    REDIS_DB: z.coerce.number().default(0),
    REDIS_TLS: z
        .string()
        .optional()
        .transform((value) => value === 'true')
        .default(false),
    REDIS_ENABLED: z.string().default("false"),
    REDIS_URL: z.string().url().default("redis://localhost:6379"),
});
const _env = envSchema.safeParse(process.env);
if (!_env.success) {
    console.error('Invalid environment variables:', _env.error.format());
    process.exit(1);
}
export const env = _env.data;
