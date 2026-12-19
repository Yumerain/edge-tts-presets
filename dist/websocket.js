/**
 * Minimal RFC 6455 WebSocket client for the Edge Read Aloud endpoint.
 *
 * The bundled `ws` package is not resolvable from a profile-installed plugin
 * and Node's global `WebSocket` neither sends the required `Origin`/`User-Agent`
 * handshake headers nor exposes the HTTP status and `Date` header of a rejected
 * handshake. Both are required here (the 403 clock-skew retry reads `Date`),
 * so this module speaks the handshake and framing itself using Node builtins.
 */
import { request as httpsRequest } from 'node:https';
import { randomBytes } from 'node:crypto';
export class WsHandshakeError extends Error {
    statusCode;
    headers;
    constructor(message, statusCode, headers) {
        super(message);
        this.name = 'WsHandshakeError';
        this.statusCode = statusCode;
        this.headers = headers;
    }
}
export class EdgeSocket {
    url;
    headers;
    socket = null;
    request = null;
    pending = null;
    fragments = [];
    opened = false;
    closed = false;
    notifiedClose = false;
    connectReject = null;
    messageHandler = null;
    closeHandler = null;
    errorHandler = null;
    constructor(url, headers) {
        this.url = new URL(url);
        this.headers = headers;
    }
    onMessage(handler) {
        this.messageHandler = handler;
    }
    onClose(handler) {
        this.closeHandler = handler;
    }
    onError(handler) {
        this.errorHandler = handler;
    }
    get isOpen() {
        return this.opened && !this.closed && this.socket !== null && !this.socket.destroyed;
    }
    connect(timeoutMs) {
        return new Promise((resolve, reject) => {
            let settled = false;
            const fail = (error) => {
                if (settled)
                    return;
                settled = true;
                this.connectReject = null;
                clearTimeout(timer);
                this.destroy();
                reject(error);
            };
            const succeed = () => {
                if (settled)
                    return;
                settled = true;
                this.connectReject = null;
                clearTimeout(timer);
                resolve();
            };
            this.connectReject = fail;
            const timer = setTimeout(() => {
                fail(new WsHandshakeError('WebSocket 握手超时'));
            }, timeoutMs);
            const key = randomBytes(16).toString('base64');
            const requestHeaders = {
                Connection: 'Upgrade',
                Upgrade: 'websocket',
                'Sec-WebSocket-Version': '13',
                'Sec-WebSocket-Key': key,
                ...this.headers,
            };
            const request = httpsRequest({
                host: this.url.hostname,
                port: this.url.port || 443,
                path: `${this.url.pathname}${this.url.search}`,
                method: 'GET',
                headers: requestHeaders,
            });
            this.request = request;
            request.on('upgrade', (response, socket, head) => {
                if (response.statusCode !== 101) {
                    socket.destroy();
                    fail(new WsHandshakeError(`WebSocket 握手被拒绝（HTTP ${response.statusCode}）`, response.statusCode, response.headers));
                    return;
                }
                this.socket = socket;
                this.opened = true;
                socket.on('data', (chunk) => this.receive(chunk));
                socket.on('error', (error) => this.emitError(error));
                socket.on('close', () => this.emitClose());
                socket.on('end', () => this.emitClose());
                if (head && head.length > 0)
                    this.receive(head);
                succeed();
            });
            request.on('response', (response) => {
                response.resume();
                fail(new WsHandshakeError(`WebSocket 握手被拒绝（HTTP ${response.statusCode}）`, response.statusCode, response.headers));
            });
            request.on('error', (error) => {
                fail(new WsHandshakeError(`WebSocket 连接失败：${error.message}`));
            });
            request.end();
        });
    }
    sendText(text) {
        this.sendFrame(0x1, Buffer.from(text, 'utf8'));
    }
    close() {
        try {
            if (this.isOpen)
                this.sendFrame(0x8, Buffer.alloc(0));
        }
        catch {
            // A broken socket needs no close frame.
        }
        this.destroy();
    }
    destroy() {
        this.closed = true;
        this.opened = false;
        const rejectConnect = this.connectReject;
        this.connectReject = null;
        if (rejectConnect)
            rejectConnect(new WsHandshakeError('WebSocket 连接已取消'));
        const socket = this.socket;
        this.socket = null;
        if (socket && !socket.destroyed)
            socket.destroy();
        const request = this.request;
        this.request = null;
        if (request) {
            try {
                request.destroy();
            }
            catch {
                // Already destroyed.
            }
        }
        this.emitClose();
    }
    emitClose() {
        if (this.notifiedClose)
            return;
        this.notifiedClose = true;
        this.closed = true;
        this.closeHandler?.();
    }
    emitError(error) {
        this.errorHandler?.(error);
    }
    sendFrame(opcode, payload) {
        const socket = this.socket;
        if (!socket || socket.destroyed)
            throw new Error('WebSocket 连接已关闭');
        const mask = randomBytes(4);
        let header;
        if (payload.length < 126) {
            header = Buffer.from([0x80 | opcode, 0x80 | payload.length]);
        }
        else if (payload.length < 65536) {
            header = Buffer.alloc(4);
            header[0] = 0x80 | opcode;
            header[1] = 0x80 | 126;
            header.writeUInt16BE(payload.length, 2);
        }
        else {
            header = Buffer.alloc(10);
            header[0] = 0x80 | opcode;
            header[1] = 0x80 | 127;
            header.writeBigUInt64BE(BigInt(payload.length), 2);
        }
        const masked = Buffer.alloc(payload.length);
        for (let index = 0; index < payload.length; index += 1) {
            masked[index] = payload[index] ^ mask[index & 3];
        }
        socket.write(Buffer.concat([header, mask, masked]));
    }
    receive(chunk) {
        this.pending = this.pending ? Buffer.concat([this.pending, chunk]) : chunk;
        while (this.pending && this.pending.length >= 2) {
            const first = this.pending[0];
            const second = this.pending[1];
            const fin = (first & 0x80) !== 0;
            const opcode = first & 0x0f;
            const masked = (second & 0x80) !== 0;
            let length = second & 0x7f;
            let offset = 2;
            if (length === 126) {
                if (this.pending.length < 4)
                    return;
                length = this.pending.readUInt16BE(2);
                offset = 4;
            }
            else if (length === 127) {
                if (this.pending.length < 10)
                    return;
                length = Number(this.pending.readBigUInt64BE(2));
                offset = 10;
            }
            if (masked)
                offset += 4;
            if (this.pending.length < offset + length)
                return;
            const payload = this.pending.subarray(offset, offset + length);
            this.pending = this.pending.subarray(offset + length);
            if (opcode === 0x9) {
                // Ping: answer with an empty masked pong.
                try {
                    this.sendFrame(0xa, Buffer.alloc(0));
                }
                catch {
                    // Connection is going away.
                }
                continue;
            }
            if (opcode === 0xa)
                continue;
            if (opcode === 0x8) {
                this.close();
                continue;
            }
            if (opcode > 0x2 && opcode !== 0x0)
                continue;
            this.fragments.push({ opcode, data: payload });
            if (!fin)
                continue;
            const firstOpcode = this.fragments[0].opcode === 0 ? 1 : this.fragments[0].opcode;
            const data = Buffer.concat(this.fragments.map((fragment) => fragment.data));
            this.fragments = [];
            this.messageHandler?.({ binary: firstOpcode === 2, data });
        }
    }
}
