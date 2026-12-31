export function sendJson(res, status, data) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
}

export function readBody(req) {
    return new Promise((resolve) => {
        let raw = "";
        req.on("data", (chunk) => {
            raw += chunk;
        });
        req.on("end", () => {
            try {
                resolve(raw ? JSON.parse(raw) : {});
            } catch {
                resolve({});
            }
        });
    });
}

export function readFormOrJson(req) {
    const contentType = String(req.headers["content-type"] || "");
    if (!contentType.includes("multipart/form-data")) {
        return readBody(req);
    }

    const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
    const boundary = boundaryMatch ? (boundaryMatch[1] || boundaryMatch[2]) : null;

    return new Promise((resolve) => {
        const chunks = [];
        req.on("data", (chunk) => chunks.push(chunk));
        req.on("end", () => {
            if (!boundary) {
                resolve({});
                return;
            }
            const raw = Buffer.concat(chunks).toString("latin1");
            const parts = raw.split(`--${boundary}`);
            const result = {};
            for (const part of parts) {
                if (!part.includes("Content-Disposition:")) continue;
                const sepIdx = part.indexOf("\r\n\r\n");
                if (sepIdx === -1) continue;
                const headerSection = part.slice(0, sepIdx);
                const nameMatch = headerSection.match(/name="([^"]+)"/);
                if (!nameMatch) continue;
                // Skip binary file uploads
                if (headerSection.includes("filename=")) continue;
                let value = part.slice(sepIdx + 4);
                if (value.endsWith("\r\n")) value = value.slice(0, -2);
                const decoded = Buffer.from(value, "latin1").toString("utf8");
                result[nameMatch[1]] = decoded;
            }
            resolve(result);
        });
    });
}

export function paginate(items, searchParams) {
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const perPage = Math.min(1000, Math.max(1, Number(searchParams.get("per_page") || 15)));
    const total = items.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const offset = (page - 1) * perPage;
    return {
        data: items.slice(offset, offset + perPage),
        meta: {
            current_page: page,
            last_page: lastPage,
            per_page: perPage,
            total,
        },
    };
}
