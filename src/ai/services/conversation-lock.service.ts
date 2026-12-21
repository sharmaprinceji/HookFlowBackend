import { randomUUID } from "node:crypto";
import { redisManager } from "../../config/redis.js";
import { logger } from "../../config/logger.js";

const LOCK_TTL_MS = 120_000;
const LOCK_RENEW_INTERVAL_MS = 40_000;
const LOCK_WAIT_TIMEOUT_MS = 30_000;
const LOCK_RETRY_INTERVAL_MS = 100;

const RENEW_LOCK_SCRIPT = `
    if redis.call("GET", KEYS[1]) == ARGV[1] then
        return redis.call("PEXPIRE", KEYS[1], ARGV[2])
    end
    return 0
`;

const RELEASE_LOCK_SCRIPT = `
    if redis.call("GET", KEYS[1]) == ARGV[1] then
        return redis.call("DEL", KEYS[1])
    end
    return 0
`;

class ConversationLockService {
    async acquire(key: string): Promise<() => Promise<void>> {
        const redis = redisManager.getClient();
        const lockId = randomUUID();
        const redisKey = `hookflow:ai:conversation-lock:${key}`;

        const deadline = Date.now() + LOCK_WAIT_TIMEOUT_MS;

        // Acquire the lock atomically.
        while (Date.now() < deadline) {
            const result = await redis.set(
                redisKey,
                lockId,
                "PX",
                LOCK_TTL_MS,
                "NX",
            );

            if (result === "OK") {
                logger.debug({ key }, "Conversation lock acquired");
                break;
            }

            await new Promise((resolve) =>
                setTimeout(resolve, LOCK_RETRY_INTERVAL_MS),
            );
        }

        // Confirm that acquisition succeeded.
        const currentLockId = await redis.get(redisKey);

        if (currentLockId !== lockId) {
            throw new Error("Could not acquire conversation lock. Please retry.");
        }

        // Renew the lease while the request is running.
        const renewalInterval = setInterval(async () => {
            try {
                const renewed = await redis.eval(
                    RENEW_LOCK_SCRIPT,
                    1,
                    redisKey,
                    lockId,
                    String(LOCK_TTL_MS),
                );

                if (renewed !== 1) {
                    logger.error(
                        { key },
                        "Conversation lock renewal failed; lock ownership was lost",
                    );
                }
            } catch (error) {
                logger.error(
                    { err: error, key },
                    "Conversation lock renewal error",
                );
            }
        }, LOCK_RENEW_INTERVAL_MS);

        let released = false;

        return async () => {
            if (released) return;

            released = true;
            clearInterval(renewalInterval);

            try {
                await redis.eval(
                    RELEASE_LOCK_SCRIPT,
                    1,
                    redisKey,
                    lockId,
                );

                logger.debug({ key }, "Conversation lock released");
            } catch (error) {
                logger.error(
                    { err: error, key },
                    "Conversation lock release failed",
                );

                throw error;
            }
        };
    }
}

export const conversationLockService = new ConversationLockService();