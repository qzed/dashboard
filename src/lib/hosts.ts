import dgram from 'node:dgram';
import net from 'node:net';
import { execFile } from 'node:child_process';
import { getConfig } from '@/lib/config';

const STATUS_TIMEOUT_MS = 1000;
const STATUS_CACHE_MS = 3000;

const WAKE_PORT = 9;
const WAKE_PACKETS = 3;

const SUSPEND_TIMEOUT_MS = 20000;
const DEFAULT_KEY = '/run/secrets/power-key';

const statusCache = new Map<string, { time: number, status: Promise<HostStatus> }>();

export async function getHost(id: string): Promise<HostConfig | undefined> {
    const { hosts } = await getConfig('apps');
    return hosts && Object.hasOwn(hosts, id) ? hosts[id] : undefined;
}

// A host counts as online if it accepts TCP connections on the given port.
function probe(address: string, port: number): Promise<HostStatus> {
    return new Promise((resolve) => {
        const socket = net.connect({ host: address, port });

        const finish = (status: HostStatus) => {
            socket.destroy();
            resolve(status);
        };

        socket.setTimeout(STATUS_TIMEOUT_MS, () => finish('offline'));
        socket.once('connect', () => finish('online'));
        socket.once('error', () => finish('offline'));
    });
}

// Results are cached briefly, so that multiple clients do not multiply the
// number of connections made to the host.
export function getHostStatus(host: HostConfig): Promise<HostStatus> {
    const port = host.port ?? 22;
    const key = `${host.address}|${port}`;

    const cached = statusCache.get(key);
    if (cached && Date.now() - cached.time < STATUS_CACHE_MS) {
        return cached.status;
    }

    const status = probe(host.address, port);
    statusCache.set(key, { time: Date.now(), status });
    return status;
}

export function createMagicPacket(mac: string): Buffer {
    if (!/^[0-9a-f]{2}([:-][0-9a-f]{2}){5}$/i.test(mac)) {
        throw new Error(`Invalid MAC address '${mac}'`);
    }

    const address = Buffer.from(mac.replace(/[:-]/g, ''), 'hex');
    return Buffer.concat([Buffer.alloc(6, 0xff), ...Array<Buffer>(16).fill(address)]);
}

export async function wakeHost(host: HostConfig) {
    if (!host.mac) {
        throw new Error('Wake-on-LAN is not configured for this host');
    }

    const packet = createMagicPacket(host.mac);
    const address = host.wakeAddress ?? '255.255.255.255';
    const socket = dgram.createSocket('udp4');

    try {
        await new Promise<void>((resolve, reject) => {
            socket.once('error', reject);
            socket.bind(0, () => {
                socket.setBroadcast(true);
                resolve();
            });
        });

        for (let i = 0; i < WAKE_PACKETS; i++) {
            await new Promise<void>((resolve, reject) => {
                socket.send(packet, WAKE_PORT, address, (err) => err ? reject(err) : resolve());
            });
        }
    } finally {
        socket.close();
    }
}

export async function suspendHost(host: HostConfig) {
    const suspend = host.suspend;

    if (!suspend) {
        throw new Error('Suspend is not configured for this host');
    }

    const args = [
        '-T',
        '-i', suspend.key ?? DEFAULT_KEY,
        '-l', suspend.user,
        '-p', String(suspend.port ?? 22),
        '-o', 'BatchMode=yes',
        '-o', 'IdentitiesOnly=yes',
        '-o', 'StrictHostKeyChecking=yes',
        '-o', `UserKnownHostsFile=${process.cwd()}/data/known_hosts`,
        '-o', 'ConnectTimeout=5',
        '-o', 'ServerAliveInterval=5',
        '-o', 'ServerAliveCountMax=1',
        '--', host.address,

        // Only informative: The command that is actually being run is defined
        // via a forced command in the authorized_keys file on the host.
        'suspend',
    ];

    try {
        await new Promise<void>((resolve, reject) => {
            execFile('ssh', args, { timeout: SUSPEND_TIMEOUT_MS }, (err, _stdout, stderr) => {
                err ? reject(new Error(stderr.trim() || err.message)) : resolve();
            });
        });
    } catch (err) {
        // The connection can drop if the host suspends before ssh has exited.
        // That is not a failure.
        if (await probe(host.address, host.port ?? 22) === 'online') {
            throw err;
        }
    }
}
