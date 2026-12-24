'use client';

import { useId, type RefObject } from 'react';

type ConfirmDialogProps = {
    ref: RefObject<HTMLDialogElement | null>,
    title: string,
    text: string,
    confirm: string,
    icon: string,
    onConfirm: () => void,
}

// Open via ref.current.showModal(). The browser takes care of focus handling
// and closing via escape.
export default function ConfirmDialog({ ref, title, text, confirm, icon, onConfirm }: ConfirmDialogProps) {
    const id = useId();
    const close = () => ref.current?.close();

    const button = "flex items-center gap-1.5 px-3 py-1.5 rounded-md border hover:text-slate-100 transition-all cursor-pointer";

    return <dialog
        ref={ref}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        className="m-auto w-96 max-w-[calc(100vw-2rem)] rounded-lg border border-cyan-900 bg-slate-900 text-slate-300 shadow-lg backdrop:bg-slate-950/70 backdrop:backdrop-blur-xs"
        // The content fills the whole dialog, so this is a click on the backdrop.
        onClick={(event) => event.target === event.currentTarget && close()}
    >
        <div className="p-6">
            <h3 id={`${id}-title`} className="text-lg font-medium">{title}</h3>
            <p id={`${id}-text`} className="mt-2 text-sm text-slate-400">{text}</p>
            <div className="mt-6 flex justify-end gap-3 text-sm">
                <button type="button" className={`${button} border-slate-700 hover:border-slate-500`} onClick={close}>
                    Cancel
                </button>
                <button
                    type="button"
                    className={`${button} border-cyan-700 bg-cyan-950 hover:border-cyan-500`}
                    onClick={() => { close(); onConfirm(); }}
                >
                    <span aria-hidden="true" className="text-base/none! material-symbols-rounded">{icon}</span>
                    {confirm}
                </button>
            </div>
        </div>
    </dialog>
}
