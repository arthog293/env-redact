# env-redact

Redact secret-looking values from `.env` files and JSONL dumps before sharing.

## Quick start

```sh
node --experimental-strip-types src/cli.ts .env --keys TOKEN,SECRET
```

Sample `.env`:

```dotenv
HOST=bastion.internal
TOKEN=replace-me
SSH_KEY=/home/me/.ssh/id_ed25519
```

Output:

```dotenv
HOST=bastion.internal
TOKEN=[REDACTED]
SSH_KEY=/home/me/.ssh/id_ed25519
```

Pipe JSONL from an SSH config inventory:

```sh
ssh-config-dump | node --experimental-strip-types src/cli.ts - --jsonl --keys HOSTKEY
```

Input line:

```json
{"host":"bastion","token":"abc123","port":22}
```

Output line:

```json
{"host":"bastion","token":"[REDACTED]","port":22}
```

## How it works

The default key pattern catches names containing `TOKEN`, `SECRET`, `PASSWORD`, `API_KEY`, `PRIVATE_KEY`, `AUTH`, or `CREDENTIAL`. `--keys` adds exact key names on top. Matching is case-insensitive.

`.env` mode keeps comments, blank lines, `export`, and quote style. JSONL mode parses one object per line, walks nested objects and arrays, and writes compact JSON back.

## Options

| Flag | Default | Behavior |
| --- | --- | --- |
| `--keys LIST` | empty | Comma-separated extra key names |
| `--mask TEXT` | `[REDACTED]` | Replacement value |
| `--jsonl` | off | Treat input as JSON Lines |
| `--help` | off | Print usage |

Input is the first positional argument, or `-` for stdin.

## Output rules

- Env values keep surrounding quotes: `TOKEN="abc"` becomes `TOKEN="[REDACTED]"`.
- JSON keys are matched at every depth.
- Invalid JSON exits with code 1 and writes the parse error to stderr.
- Redaction is textual; it does not validate that a value is live.

## Development

```sh
npm test
npm run check
```

The test suite uses `node:test` and covers env lines, nested JSON, JSONL, argument parsing, and stdin.

## Limitations

- No YAML, TOML, or SSH config parsing yet.
- Keys are matched by name, not by entropy or value shape.
- Large files are read into memory; this is a paste-cleanup tool, not a daemon.

## License

MIT. See `LICENSE`.
