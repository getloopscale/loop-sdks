# Contributing

Each SDK builds and tests on its own, from its directory.

| Directory | Install | Check |
| --- | --- | --- |
| `sandbox/javascript` | `npm ci` | `npm run typecheck && npm test` |
| `sandbox/python` | `pip install -e '.[test]'` | `python -m pytest` |
| `trace/javascript` | `npm ci` | `npm run lint && npm run typecheck && npm test` |
| `trace/python` | `pip install -e '.[dev]'` | `ruff check . && mypy && python -m pytest` |
| `trace/go` | none | `go vet ./... && go test ./...` |

## Contracts shared between languages

- `sandbox/api-operations.json` lists the operations of the sandbox API. Both sandbox SDKs test that each one has a method or a reason to be left out.
- `trace/testdata/run-vectors.json` holds the runs every trace SDK must serialize the same way.
- `trace/javascript/openapi.snapshot.json` is the trace API's document. After it changes, run `npm run generate`.

## Tests against a real deployment

They are skipped unless their variables are set, so a key never has to be in the repository:

- `sandbox/python` and `sandbox/javascript/test/e2e.mjs`: `LSB_BASE_URL` and `LSB_API_KEY`.
- `trace/python`: `LOOPTRACE_E2E_URL` and `LOOPTRACE_E2E_KEY`.

## Releases

Maintainers release by tag: `sandbox/v<version>` for both sandbox packages, `trace/v<version>` for the Python trace package and `trace/go/v<version>` for the Go module. The workflows publish by OIDC, and nothing is published from a person's machine.
