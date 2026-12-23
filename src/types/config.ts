type AppCategoryProps = {
    name: string,
    host?: string,
    items: AppEntryProps[],
}

type AppEntryProps = {
    name: string,
    text: string,
    url: string,
    icon: string,
}

type AppConfig = {
    hosts?: Record<string, HostConfig>,
    categories: AppCategoryProps[],
}

type HostConfig = {
    // address used for status checks and SSH
    address: string,

    // TCP port used for status checks (default: 22)
    port?: number,

    // MAC address, enables wake-on-lan
    mac?: string,

    // where to send the magic packet (default: 255.255.255.255)
    wakeAddress?: string,

    // enables suspend via SSH
    suspend?: {
        user: string,

        // SSH port (default: 22)
        port?: number,

        // path to the private key (default: /run/secrets/power-key)
        key?: string,
    },
}

type HostStatus = 'online' | 'offline'

type HostActionResult = { ok: true } | { ok: false, error: string }
