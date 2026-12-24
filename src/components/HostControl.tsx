'use client';

import { useEffect, useRef, useState } from 'react';
import { suspend, wake } from '@/app/actions';
import ConfirmDialog from '@/components/ConfirmDialog';

const POLL_INTERVAL_MS = 10_000;
const POLL_INTERVAL_PENDING_MS = 3_000;
const PENDING_TIMEOUT_MS = 180_000;

type Action = 'wake' | 'suspend';

const ACTIONS = {
    wake: { run: wake, target: 'online', label: 'Wake', icon: 'power_settings_new', pending: 'Waking…' },
    suspend: { run: suspend, target: 'offline', label: 'Suspend', icon: 'bedtime', pending: 'Suspending…' },
} as const;

const STATUS_LABELS = { online: 'Online', offline: 'Offline', unknown: 'Unknown' } as const;

async function fetchStatus(id: string): Promise<HostStatus | undefined> {
    try {
        const response = await fetch(`/api/hosts/${encodeURIComponent(id)}/status`, { cache: 'no-store' });
        return response.ok ? (await response.json()).status : undefined;
    } catch {
        return undefined;
    }
}

export default function HostControl({ id, canWake, canSuspend }: { id: string, canWake: boolean, canSuspend: boolean }) {
    const [status, setStatus] = useState<HostStatus>();
    const [pending, setPending] = useState<{ action: Action, since: number }>();
    const [error, setError] = useState<string>();
    const dialog = useRef<HTMLDialogElement>(null);

    // Poll the status, but only while the page is visible.
    useEffect(() => {
        let active = true;

        const update = async () => {
            if (document.hidden) {
                return;
            }

            const current = await fetchStatus(id);
            if (!active) {
                return;
            }

            setStatus(current);

            if (pending && current === ACTIONS[pending.action].target) {
                setPending(undefined);
            } else if (pending && Date.now() - pending.since > PENDING_TIMEOUT_MS) {
                setPending(undefined);
                setError(`${ACTIONS[pending.action].label} timed out`);
            }
        };

        update();
        const timer = setInterval(update, pending ? POLL_INTERVAL_PENDING_MS : POLL_INTERVAL_MS);
        document.addEventListener('visibilitychange', update);

        return () => {
            active = false;
            clearInterval(timer);
            document.removeEventListener('visibilitychange', update);
        };
    }, [id, pending]);

    const trigger = async (action: Action) => {
        setError(undefined);
        setPending({ action, since: Date.now() });

        // The call itself fails if the dashboard is unreachable or has been
        // updated since the page was loaded.
        const result = await ACTIONS[action].run(id).catch((): HostActionResult => {
            return { ok: false, error: 'Request failed, try reloading the page' };
        });

        if (!result.ok) {
            setPending(undefined);
            setError(result.error);
        }
    };

    let action: Action | undefined;
    if (!pending && status === 'offline' && canWake) {
        action = 'wake';
    } else if (!pending && status === 'online' && canSuspend) {
        action = 'suspend';
    }

    const label = pending ? ACTIONS[pending.action].pending : STATUS_LABELS[status ?? 'unknown'];

    let color = 'bg-slate-600';
    if (pending) {
        color = 'bg-amber-500 animate-pulse';
    } else if (status === 'online') {
        color = 'bg-green-500';
    }

    return <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-sm text-slate-400">
        {error && <span role="alert" className="text-right text-red-400">{error}</span>}
        {action && <button
            type="button"
            className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-cyan-900 hover:border-cyan-500 hover:text-slate-100 transition-all cursor-pointer"
            onClick={() => action === 'suspend' ? dialog.current?.showModal() : trigger(action)}
        >
            <span aria-hidden="true" className="text-base/none! material-symbols-rounded">{ACTIONS[action].icon}</span>
            {ACTIONS[action].label}
        </button>}
        <span role="status" className="flex items-center gap-2">
            <span aria-hidden="true" className={`size-2 rounded-full ${color}`} />
            {label}
        </span>
        {canSuspend && <ConfirmDialog
            ref={dialog}
            title={`Suspend ${id}?`}
            text="Its services will be unavailable until you wake it up again."
            confirm={ACTIONS.suspend.label}
            icon={ACTIONS.suspend.icon}
            onConfirm={() => trigger('suspend')}
        />}
    </div>
}
