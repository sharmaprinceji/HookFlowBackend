
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

import { AppError } from "../errors/app-errors.js";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
const ALLOWED_PORTS = new Set(["", "80", "443"]);

const BLOCKED_HOST_SUFFIXES = [
    ".localhost",
    ".local",
    ".internal",
    ".test",
    ".invalid",
];

function isPublicIp(address: string): boolean {
    try {
        const parsed = ipaddr.process(address);
        return parsed.range() === "unicast";
    } catch {
        return false;
    }
}

function validateHostname(hostname: string): void {
    const normalized = hostname.toLowerCase().replace(/\.$/, "");

    if (
        normalized === "localhost" ||
        BLOCKED_HOST_SUFFIXES.some((suffix) =>
            normalized.endsWith(suffix)
        )
    ) {
        throw new AppError(
            "Webhook URL hostname is not allowed",
            400,
            "INVALID_WEBHOOK_HOST"
        );
    }
}

export async function validateWebhookUrl(
    value: string
): Promise<URL> {
    let url: URL;

    try {
        url = new URL(value);
    } catch {
        throw new AppError(
            "Invalid webhook URL",
            400,
            "INVALID_WEBHOOK_URL"
        );
    }

    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
        throw new AppError(
            "Only HTTP and HTTPS webhook URLs are allowed",
            400,
            "INVALID_WEBHOOK_PROTOCOL"
        );
    }

    if (url.username || url.password) {
        throw new AppError(
            "Webhook URLs cannot contain credentials",
            400,
            "INVALID_WEBHOOK_URL"
        );
    }

    if (!ALLOWED_PORTS.has(url.port)) {
        throw new AppError(
            "Only ports 80 and 443 are allowed",
            400,
            "INVALID_WEBHOOK_PORT"
        );
    }

    const hostname = url.hostname.replace(/^\[|\]$/g, "");

    validateHostname(hostname);

    // Validate literal IPv4 or IPv6 addresses.
    if (isIP(hostname)) {
        if (!isPublicIp(hostname)) {
            throw new AppError(
                "Private or reserved IP addresses are not allowed",
                400,
                "PRIVATE_WEBHOOK_IP"
            );
        }

        return url;
    }

    // Resolve all DNS addresses.
    let addresses;

    try {
        addresses = await lookup(hostname, {
            all: true,
            verbatim: true,
        });
    } catch {
        throw new AppError(
            "Unable to resolve webhook hostname",
            400,
            "WEBHOOK_DNS_ERROR"
        );
    }

    if (addresses.length === 0) {
        throw new AppError(
            "Webhook hostname did not resolve",
            400,
            "WEBHOOK_DNS_ERROR"
        );
    }

    // Reject if even one resolved address is unsafe.
    for (const address of addresses) {
        if (!isPublicIp(address.address)) {
            throw new AppError(
                "Webhook hostname resolves to a private or reserved IP address",
                400,
                "PRIVATE_WEBHOOK_IP"
            );
        }
    }

    return url;
}
