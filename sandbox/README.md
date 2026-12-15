# Sandbox SDKs

Two packages for [LoopScale](https://getloopscale.com) code sandboxes, both named `loopsandbox`:
[TypeScript](./javascript) and [Python](./python). The names below are the TypeScript ones.

`Sandbox` has the shape of the class of the same name in the e2b SDK, so a script written for e2b
runs after two changes: the import, and `LOOPSCALE_API_KEY` in place of `E2B_API_KEY`.
`LOOPSCALE_DOMAIN` names another console, and `LOOPSCALE_API_URL` a full base URL such as
`http://localhost:8080`.

| Area | Methods |
| --- | --- |
| `Sandbox` (static) | `create`, `connect`, `list`, `kill`, `getInfo`, `getMetrics`, `pause`, `setTimeout`, `updateNetwork` |
| `sandbox` | `kill`, `isRunning`, `getInfo`, `getMetrics`, `pause`, `setTimeout`, `updateNetwork`, `networkDenials` |
| `sandbox.commands` | `run` (with `background`, `cwd`, `envs`, `onStdout`, `onStderr`, `timeoutMs`), `connect`, `list`, `kill`, `sendStdin`, `closeStdin` |
| `sandbox.files` | `read` (`text`, `bytes`, `blob`), `write`, `writeFiles`, `list`, `exists`, `getInfo`, `makeDir`, `remove`, `rename` |
| `sandbox.pty` | `create`, `sendInput`, `resize`, `kill` |
| Errors | `SandboxError`, `AuthenticationError`, `InvalidArgumentError`, `NotFoundError`, `SandboxNotFoundError`, `FileNotFoundError`, `CommandExitError`, `RateLimitError`, `TimeoutError` |

What differs from e2b:

- Files live under `/workspace`, which is also where a command starts. A relative path resolves
  against it. In `sandbox.files` and in the `cwd` of a command, `/home/user`, the home of an e2b
  sandbox, stands for `/workspace`, so `files.write('/home/user/a.txt', ...)` writes
  `/workspace/a.txt`. Inside a sandbox of a template built here (`base`, the agent templates and
  `desktop`), `/home/user` is a link to `/workspace`, so a command line such as
  `cat /home/user/a.txt` works too. The other images have no such directory: there a command line
  has to say `/workspace` or use a relative path. Any other path outside the workspace, and any path with `..`, is refused with
  `InvalidArgumentError`.
- The SDK sends the API key only over HTTPS. An API URL with `http://` is refused with
  `InvalidArgumentError`, unless the host is `localhost`, `127.0.0.1` or `[::1]`.
- A create answers `RateLimitError` with the code `live_sandbox_limit` when the organization
  already holds as many live sandboxes as the deployment allows. A paused sandbox counts.
- A command line runs through `/bin/sh -c`, because not every image ships bash.
- The first argument of `Sandbox.create` is an image when it has a `:` or a `/`, and a template
  otherwise: the name of a built-in one (`Sandbox.create('python')`), or the name or id of one you
  registered.
- `getMetrics` answers one sample, the current one, with `memUsed`, `memTotal`, `cpuUsageNs`, `diskUsed`
  and `diskTotal`. The disk figures are absent for a paused sandbox.
- `Sandbox.connect` resumes a paused sandbox. A terminal pid names a terminal opened by the same
  `sandbox.pty` object.
- `sandbox.networkDenials()` lists the outbound connections the sandbox was refused. e2b has no
  equivalent.

What the e2b SDK has and this one does not: `getHost`, `uploadUrl`, `downloadUrl`, `getMcpUrl`,
`getMcpToken`, `git`, `files.watchDir`, `commands.streamInput`, `read` with `format: 'stream'`,
`Sandbox.fork`, and the snapshot methods on `Sandbox`.

The client underneath is still exported. `new LoopSandbox({ baseUrl, apiKey })` reaches every route
of the API, including watches, code sessions, snapshots, volumes, templates and signed file URLs.

## Python

```python
from loopsandbox import Sandbox

# Reads LOOPSCALE_API_KEY, like the TypeScript SDK.
sandbox = Sandbox.create("python:3.12-slim", timeout=300)
sandbox.files.write("hello.txt", "hello\n")
result = sandbox.commands.run("cat hello.txt")
print(result.stdout)
sandbox.kill()
```

The Python `Sandbox` follows the Python SDK of e2b: `create`, `connect`, `list`, `kill`, `is_running`,
`get_info`, `get_metrics`, `pause`, `set_timeout`, `update_network` and `network_denials`, with
`kill` and the methods after it callable on the class with a sandbox id or on the object.
`sandbox.commands` has `run`, `connect`, `list`, `kill`, `send_stdin` and `close_stdin`, and
`sandbox.files` has `read`, `write`, `write_files`, `list`, `exists`, `get_info`, `make_dir`,
`remove` and `rename`. Timeouts are in seconds. The exceptions carry the e2b names:
`SandboxException`, `AuthenticationException`, `InvalidArgumentException`, `NotFoundException`,
`SandboxNotFoundException`, `FileNotFoundException`, `CommandExitException`, `TimeoutException`
and `RateLimitException`. The differences and absences listed for TypeScript apply, and the Python
SDK has no `sandbox.pty`, because it has no dependency that speaks WebSocket.

The client underneath is `LoopSandbox(api_key, base_url)`. It also has `run_code` for stateful code
sessions, `fork`, and adapters in `loopsandbox.adapters` that expose a sandbox as OpenAI or
LangChain tools.

## The API contract

`api-operations.json` lists every operation of the API. A test in each SDK fails when one of them has
neither a method nor a written reason to be left out.
