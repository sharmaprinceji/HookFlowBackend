
import { lookup as dnsLookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import ipaddr from "ipaddr.js";
import { isIP, type LookupFunction } from "node:net";

export interface SecureWebhookResponse {
    statusCode: number;
    headers: Record<string, string | string[] | undefined>;
    body: string;
}

interface SecureWebhookRequest {
    url: string;
    rawBody: string;
    headers: Record<string, string>;
    timeoutMs?: number;
    maxResponseBytes?: number;
}

const ALLOWED_PORTS = new Set(["", "80", "443"]);
const BLOCKED_SUFFIXES = [
    ".localhost",
    ".local",
    ".internal",
    ".test",
    ".invalid",
];

function isPublicIp(address: string): boolean {
    try {
        return ipaddr.process(address).range() === "unicast";
    } catch {
        return false;
    }
}

async function resolvePublicAddress(
    hostname: string,
): Promise<{ address: string; family: number }> {
    const normalizedHostname = hostname.replace(/^\[|\]$/g, "");

    const ipVersion = isIP(normalizedHostname);

    if (ipVersion) {
        if (!isPublicIp(normalizedHostname)) {
            throw new Error("Webhook URL resolves to a non-public IP");
        }

        return {
            address: normalizedHostname,
            family: ipVersion,
        };
    }

    const records = await dnsLookup(normalizedHostname, {
        all: true,
        verbatim: true,
    });

    if (records.length === 0) {
        throw new Error("Webhook hostname did not resolve");
    }

    // Reject the hostname if ANY resolved address is non-public.
    for (const record of records) {
        if (!isPublicIp(record.address)) {
            throw new Error("Webhook hostname resolves to a non-public IP");
        }
    }

    // Pin the actual connection to one validated address.
    return records[0];
}

export async function sendSecureWebhookRequest(
    options: SecureWebhookRequest,
): Promise<SecureWebhookResponse> {
    const {
        url: urlValue,
        rawBody,
        headers,
        timeoutMs = 10_000,
        maxResponseBytes = 1024 * 1024,
    } = options;

    const url = new URL(urlValue);

    if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error("Unsupported webhook protocol");
    }

    if (url.username || url.password) {
        throw new Error("Webhook URL cannot contain credentials");
    }

    if (!ALLOWED_PORTS.has(url.port)) {
        throw new Error("Webhook URL uses a disallowed port");
    }

    const hostname = url.hostname
        .replace(/^\[|\]$/g, "")
        .toLowerCase();

    if (
        hostname === "localhost" ||
        BLOCKED_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
    ) {
        throw new Error("Webhook hostname is not allowed");
    }

    const pinnedAddress = await resolvePublicAddress(hostname);

    const pinnedLookup: LookupFunction = (
        _hostname,
        options,
        callback,
    ) => {
        if (typeof options === "object" && options.all) {
            callback(null, [pinnedAddress]);
        } else {
            callback(
                null,
                pinnedAddress.address,
                pinnedAddress.family,
            );
        }
    };

    const transport =
        url.protocol === "https:" ? httpsRequest : httpRequest;

    return new Promise((resolve, reject) => {
        let responseSize = 0;
        const responseChunks: Buffer[] = [];

        const request = transport(
            url,
            {
                method: "POST",
                headers: {
                    ...headers,
                    "Content-Length": Buffer.byteLength(rawBody),
                },
                lookup: pinnedLookup,
                ...(url.protocol === "https:" && !isIP(hostname)
                    ? { servername: hostname }
                    : {}),
            },
            (response) => {
                const contentLength = Number(response.headers["content-length"]);

                if (
                    Number.isFinite(contentLength) &&
                    contentLength > maxResponseBytes
                ) {
                    response.destroy();
                    reject(new Error("Webhook response exceeds size limit"));
                    return;
                }

                response.on("data", (chunk: Buffer) => {
                    responseSize += chunk.length;

                    if (responseSize > maxResponseBytes) {
                        response.destroy(
                            new Error("Webhook response exceeds size limit"),
                        );
                        return;
                    }

                    responseChunks.push(Buffer.from(chunk));
                });

                response.on("end", () => {
                    resolve({
                        statusCode: response.statusCode ?? 0,
                        headers: response.headers,
                        body: Buffer.concat(responseChunks).toString("utf8"),
                    });
                });

                response.on("error", reject);
            },
        );

        const timeout = setTimeout(() => {
            request.destroy(new Error("Webhook request timed out"));
        }, timeoutMs);

        request.on("error", reject);

        request.on("close", () => {
            clearTimeout(timeout);
        });

        request.end(rawBody);
    });
}
