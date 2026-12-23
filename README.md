# Dashboard

A very basic homelab dashboard, allowing you to display links to all your services on one simple page.
Configured via yaml.
Can optionally show the status of your servers, wake them via Wake-on-LAN, and suspend them via SSH.
No fancy stuff, no other extras.

## Preview

![Screenshot of dashboard](.assets/page.png)

## Instructions

### Pre-built Docker container

A pre-built docker container is available at `ghcr.io/qzed/dashboard:latest`.
You can pull and run it via
```
docker container run --rm \
    -p 80:3000/tcp \
    --mount type=bind,source=$CONFIG_DIR,destination=/app/data \
    localhost/dashboard:latest
```
Change the port mapping and mount options to your needs and replace `$CONFIG_DIR` with a path to the configuration directory containing the `apps.yaml` file.

To test it, you can set `$CONFIG_DIR` to the [`data`](data) directory of this repository.
This contains an example app configuration file ([`data/apps.yaml`](data/apps.yaml)), that you can copy and adapt to your setup.
See [below](#configuration) for more details on how to configure the dashboard.

<details>
<summary>Example pod specification</summary>

```yaml
apiVersion: v1
kind: Pod

metadata:
  name: dashboard
  labels:
    app: dashboard

spec:
  containers:
  - name: dashboard
    image: ghcr.io/qzed/dashboard:latest

    ports:
    - containerPort: 3000
      hostPort: 80
      protocol: tcp

    volumeMounts:
    - name: data
      mountPath: /app/data

  volumes:
  - name: data
    hostPath:
      path: /srv/containers/dashboard/data
      type: Directory
```

</details>

### Build and run via Docker

Build the container with
```
docker build -f Dockerfile -t dashboard
```
then run it via
```
docker container run --rm \
    -p 80:3000/tcp \
    --mount type=bind,source=$PWD/data,destination=/app/data \
    localhost/dashboard:latest
```
Change the port mapping and mount options to your needs.
When running via Docker, the app runs in `/app` and expects the `apps.yaml` configuration file at `/app/data/apps.yaml`.

### Build and run from source (without Docker)

You only need [pnpm](https://pnpm.io/installation), which downloads the required Node.js version by itself.
To build and run from source, run
```
pnpm install
pnpm build
pnpm start
```
To debug and develop, run
```
pnpm dev
```

## Configuration

The list of displayed applications/services is placed at `$CWD/data/apps.yaml`, where `$CWD` indicates the current working directory of the server process.
An example configuration that will be used when you run with the above example commands (as-is) can be found at `data/apps.yaml`.

Each app entry can be configured via the following properties:
- `name`: Main display name
- `text`: Smaller additional text (this could, for example, display the URL)
- `url`: The URL to link to
- `icon`: The icon to display. A list of supported icon names can be found [here](https://marella.me/material-symbols/demo/#rounded).

### Hosts

Hosts are optional.
They are defined in the top-level `hosts` section and assigned to a category via its `host` property.
The category header then shows the status of that host, with buttons to wake or suspend it if configured.

```yaml
hosts:
  router:
    address: "192.0.2.1"            # status only

  nas:
    address: "192.0.2.3"
    mac: "00:00:5e:00:53:01"        # enables wake
    wakeAddress: "192.0.2.255"
    suspend:                        # enables suspend
      user: "power"

categories:
  - name: "NAS"
    host: "nas"
    items: []
```

- `address`: Address of the host
- `port`: TCP port used for the status check (default: `22`). The host is online if it accepts connections on this port.
- `mac`: MAC address for Wake-on-LAN
- `wakeAddress`: Where to send the Wake-on-LAN packet (default: `255.255.255.255`)
- `suspend.user`: SSH user
- `suspend.port`: SSH port (default: `22`)
- `suspend.key`: Path to the private SSH key (default: `/run/secrets/power-key`)

> [!WARNING]
> The dashboard has no authentication.
> Anyone who can access it can wake and suspend the configured hosts.

#### Wake-on-LAN from a container

Broadcasts sent from a bridge network do not reach the LAN.
To solve this, attach the container to an additional macvlan network.
Example for Podman Quadlet, with the LAN interface `eth0`:

```ini
# wol.network
[Network]
NetworkName=wol
Driver=macvlan
Options=parent=eth0
Options=no_default_route=true
Subnet=192.0.2.248/29
```

```ini
# dashboard.container (or dashboard.pod, if you are using a pod)
Network=podman
Network=wol.network
```

Set `wakeAddress` to the broadcast address of that subnet, here `192.0.2.255`.
Use a small subnet with unused addresses.
Do not use your full LAN subnet, as replies to LAN clients would then be sent via the wrong interface.

#### Suspend via SSH

The dashboard connects via SSH and relies on a forced command, so that its key cannot be used for anything else.
On the host that should be suspended, create a user (here `power`) with the following `~/.ssh/authorized_keys`:

```
restrict,command="sudo -n /usr/bin/systemctl --no-block hybrid-sleep" ssh-ed25519 AAAA...
```

and allow that command in `/etc/sudoers.d/power`:

```
power ALL=(root) NOPASSWD: /usr/bin/systemctl --no-block hybrid-sleep
```

Provide the private key to the container as a secret that is readable by the `node` user:

```ini
# dashboard.container
Secret=power-key,type=mount,uid=1000,gid=1000,mode=0400
```

The public host key of the server must be listed in `known_hosts`, placed next to `apps.yaml`.
