import AppEntry from "@/components/AppEntry";
import HostControl from "@/components/HostControl";

export default function AppCategory({ name, entries, hostId, host }: { name: string, entries: AppEntryProps[], hostId?: string, host?: HostConfig }) {
    const components = entries.map((app) => {
        return <AppEntry key={app.name} name={app.name} text={app.text} url={app.url} icon={app.icon} />
    });

    return <div className="max-w-screen-lg my-6">
        <div className="flex items-center justify-between gap-4">
            <h2 className="font-medium text-slate-400 text-lg">{name}</h2>
            {hostId && host && <HostControl id={hostId} canWake={!!host.mac} canSuspend={!!host.suspend} />}
        </div>
        <hr className="h-px my-1 bg-gray-800 border-0" />
        <div className="flex basis-auto flex-row flex-wrap gap-4 justify-center my-4" >
            {components}
        </div>
    </div>
}