import {getRedisClient} from '../config/redis';

export async function getJsonCache<T>(key:string): Promise <T | null> {
    const redis = getRedisClient();
    if(!redis) {
        console.log(`[cache] skip ${key}`)
        return null;
    }
        


    try {
        const value = await redis.get(key);
        if(!value) {
            console.log(`[cache] miss ${key}`)
        return null;
        }
        console.log(`[cache] HIT ${key}`)
        return JSON.parse(value) as T;
    } catch (error) {
        console.error('[REDIS] Error getting JSON cache:', error);
        return null;
    }
}

export async function setJsonCache(key:string, value:unknown, ttl:number): Promise<void> {
    const redis = getRedisClient();
    if(!redis) return;

    try {
        await redis.set(key, JSON.stringify(value), {EX: ttl});
            console.log(`[CACHE] SET ${key}`);


    } catch (error) {
        console.error('[REDIS] Error setting JSON cache:', error);
    }
}


export async function deleteCache(keys:string[]): Promise<void> {
    const redis = getRedisClient();
    if(!redis || keys.length === 0) return;

    try {
        await redis.del(keys);
        console.log(`[CACHE] DELETE ${keys.join(", ")}`);
    } catch (error) {
        console.error('[REDIS] Error deleting cache:', error);
    }
}