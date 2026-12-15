# LoopScale SDKs

Client libraries for [LoopScale](https://getloopscale.com). All of them are MIT licensed. The services they talk to are not in this repository.

| Service | Language | Package | Source |
| --- | --- | --- | --- |
| Sandboxes | TypeScript | [`loopsandbox`](https://www.npmjs.com/package/loopsandbox) on npm | [sandbox/javascript](./sandbox/javascript) |
| Sandboxes | Python | [`loopsandbox`](https://pypi.org/project/loopsandbox/) on PyPI | [sandbox/python](./sandbox/python) |
| Traces | Python | [`looptrace`](https://pypi.org/project/looptrace/) on PyPI | [trace/python](./trace/python) |
| Traces | Go | `github.com/getloopscale/loop-sdks/trace/go` | [trace/go](./trace/go) |
| Traces | TypeScript | not on npm yet | [trace/javascript](./trace/javascript) |

Each directory has its own README with installation and examples. [Sandbox SDKs](./sandbox/README.md) lists the methods and what differs from e2b.

## Moving from the previous Go module

The Go client lived in `github.com/getloopscale/loop-trace/packages/sdk-go`. The API is the same; only the import path changed:

```sh
go get github.com/getloopscale/loop-sdks/trace/go
go mod tidy
```

Replace the old path in your imports before `go mod tidy`. The package name is still `looptrace`.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md). Report a vulnerability as [SECURITY.md](./SECURITY.md) says, not in an issue.
