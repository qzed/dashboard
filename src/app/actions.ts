'use server';

import { getHost, suspendHost, wakeHost } from '@/lib/hosts';

async function run(id: string, name: string, action: (host: HostConfig) => Promise<void>): Promise<HostActionResult> {
    try {
        const host = await getHost(id);

        if (!host) {
            throw new Error('Unknown host');
        }

        await action(host);
        return { ok: true };
    } catch (err) {
        // Details may contain paths and addresses, so only write them to the log.
        console.error(`Failed to ${name} host '${id}':`, err);
        return { ok: false, error: `Failed to ${name} (see server log)` };
    }
}

export async function wake(id: string) {
    return run(id, 'wake', wakeHost);
}

export async function suspend(id: string) {
    return run(id, 'suspend', suspendHost);
}
