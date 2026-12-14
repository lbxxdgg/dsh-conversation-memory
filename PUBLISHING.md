# Publishing checklist

The package name in `package.json` is `dsh-conversation-memory` and was checked
against the public npm registry when this file was written. `dsh-session-memory`
is already used by an unrelated package, so do not rename back to it.

## 1. Authenticate to npm

Run this on the machine that will publish, not inside the plugin directory
configuration:

```sh
npm login
```

If the machine only has pnpm, configure an npm automation token instead:

```sh
pnpm config set //registry.npmjs.org/:_authToken "$NPM_TOKEN"
```

Never commit an npm token or `.npmrc` containing one.

## 2. Publish

From this directory:

```sh
npm publish
# or
pnpm publish --access public
```

`publishConfig.access` is already `public`.

The release tarball generated during this checkout is:

```text
../dist/dsh-conversation-memory-0.2.3.tgz
```

You can publish that exact artifact with:

```sh
npm publish ../dist/dsh-conversation-memory-0.2.3.tgz
```

## 3. Verify

```sh
npm view dsh-conversation-memory version
```

Then install it into a fresh DSH profile:

```sh
dsh plugin --profile web add dsh-conversation-memory
```

Open a new Session, send a message related to an older Session in the same
workspace, and verify:

- the reply uses information from the old Session;
- the first user message shows `引用会话 · <old title>`;
- scrolling above the first message shows the "上次对话" card;
- the Trajectory view contains the `session-memory` context event.

## Privacy notes for the release page

State these facts plainly:

- the plugin reads old Sessions in the same workspace (up to 30 by default);
- the selected old Session's visible text is sent to the user's current model
  provider to create the summary;
- summaries are cached at `~/.dsh/storages/session-memory/summaries.json`;
- a text copy of the old conversation is added to the new Session's durable
  `session-memory` context source for scrollback. It is not sent to the model,
  but it can be included in Session exports or backups;
- the plugin is a third-party community plugin and is not an official
  DeepSeek plugin.
