const redis = require("redis");

let client;

const connectRedis = async () => {
    client = redis.createClient({
        url: process.env.REDIS_URL || "redis://localhost:6379",
    });

    client.on("error", (err) => {
        console.error("Redis Client Error:", err);
    });

    client.on("connect", () => {
        console.log("Redis connected successfully");
    });

    client.on("reconnecting", () => {
        console.log("Redis reconnecting...");
    });

    await client.connect();
    return client;
};

const getRedisClient = () => {
    if (!client || !client.isOpen) {
        console.warn("Redis client not connected. Cache operations will be skipped.");
        return null;
    }
    return client;
};

const getCache = async (key) => {
    try {
        const c = getRedisClient();
        if (!c) return null;
        const data = await c.get(key);
        return data ? JSON.parse(data) : null;
    } catch (err) {
        console.error("Redis GET error:", err);
        return null;
    }
};

const setCache = async (key, value, ttlSeconds = 300) => {
    try {
        const c = getRedisClient();
        if (!c) return;
        await c.setEx(key, ttlSeconds, JSON.stringify(value));
    } catch (err) {
        console.error("Redis SET error:", err);
    }
};

const deleteCache = async (key) => {
    try {
        const c = getRedisClient();
        if (!c) return;
        await c.del(key);
    } catch (err) {
        console.error("Redis DEL error:", err);
    }
};

module.exports = { connectRedis, getRedisClient, getCache, setCache, deleteCache };
