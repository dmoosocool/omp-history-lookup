# omp-history-lookup

[简体中文](README.md) · **English**

Search past [Oh My Pi (OMP)](https://github.com/can1357/oh-my-pi) conversations for the **current project**. Find out why a decision was made, recover the final diagnosis of an incident, or compare fixes from different sessions. You don't need the session title or a copy of the entire conversation.

```text
/hist What caused the CSV export failure on 2025-03-12? Was the initial diagnosis correct?
```

For example, the history might show that the team first suspected a timeout but later confirmed the disk was full. That's a historical finding, not a check of the system today.

> **Language support:** Ask in English or Chinese. Quick answers and clarifying questions follow the language of your question. Original excerpts remain untranslated. When searching across languages, include a shared identifier such as an error code, version, or component name.

## Quick start

You'll need Git and a working OMP installation with a configured model. Tested on macOS with OMP 19.8.0. OMP supplies the runtime modules; no `npm install` is needed.

### 1. Install the extension for your user account

**macOS / Linux**

```bash
git clone https://github.com/dmoosocool/omp-history-lookup.git "$HOME/.omp/agent/extensions/history-lookup"
```

**Windows PowerShell**

```powershell
git clone https://github.com/dmoosocool/omp-history-lookup.git "$HOME\.omp\agent\extensions\history-lookup"
```

If you set `PI_CODING_AGENT_DIR`, use that directory instead of `$HOME/.omp/agent` throughout this guide. If the destination already exists, check for an existing installation before making changes.

### 2. Restart OMP in a project with existing conversations

Run `omp` from the same directory where you previously worked. Enter this command without arguments:

```text
/hist
```

If you see `用法：/hist 历史问题（不超过 400 字）`, the extension loaded successfully. The message asks for a question of up to 400 characters. Try one about your own project:

```text
/hist Which dependency warning remained after the last database driver upgrade?
```

**Manual lookup works without Hindsight.** `/hist` searches local transcripts first. If there are no local matches, it can query Hindsight summaries when configured. Most answers require a model, although the extension can sometimes quote a confirmed cause directly.

### 3. Optional: enable automatic lookup

To ask history questions without `/hist`, select the `hindsight` memory backend, enable `autoRecall`, and allow the `history_lookup` tool. Skip this step if you only want manual lookup or already have these settings.

If you need a server, follow the [Hindsight setup instructions](https://github.com/hindsightai/hindsight). The example below assumes its **API** listens on local port `8888`. Use your actual API endpoint, not the management dashboard URL.

Merge these keys into `~/.omp/agent/config.yml` without replacing unrelated settings or duplicating YAML sections. Then restart OMP.

```yaml
memory:
  backend: hindsight
hindsight:
  apiUrl: http://127.0.0.1:8888
  scoping: per-project
  autoRecall: true
```

This changes OMP's memory backend. Automatic recall is separate from automatic retention. Installing the extension does not deploy Hindsight, import earlier conversations, or sync history between computers.

## Choosing a lookup method

| Method | When to use it | What happens |
| --- | --- | --- |
| Ask directly | Everyday questions and short follow-ups | Recognized questions take the quick path. OMP can resume normal processing if the extension can't confirm an answer. |
| `/hist <question>` | Explicit, read-only history lookup | Returns an answer, asks for clarification, or suggests adding details. It doesn't start a regular agent turn. |
| `history_lookup` | The model needs evidence during a regular conversation | A read-only tool searches local transcripts and available Hindsight summaries in parallel and returns the sources separately. |

### Search by date, error, or version

Send each example as a separate message. Replace the details with exact terms from your project, especially if the original discussion was in another language.

```text
/hist On 2025-03-12, what fixed the CSV export failure?
/hist In v2.4.1, did HTTP 429 occur before or after the upload?
/hist Why did we reject scheduled refreshes for cache invalidation?
```

Transcript dates use local time. A Chinese month and day without a year, such as `3 月 12 日`, refers to the most recent occurrence up to today. Use `YYYY-MM-DD` to specify the year.

### Follow up in the same session

Start with a specific incident, then ask a short follow-up:

```text
Why did the image push time out during the last deployment?
How did we fix it?
```

The extension recognizes common English and Chinese follow-ups using rules and consults recent context on the current conversation branch. Without usable context it asks which event you mean. Restate the subject after switching branches, sessions, or topics. Use `/hist` if automatic detection misses a question.

### Compare events across sessions

```text
/hist Compare the import timeout and the export failure. Where did each stop? Did we retry both?
```

This asks where an import timeout and a later export failure occurred, and whether both operations were retried. For recognized compound questions, the extension searches up to three topics in parallel, removes duplicate excerpts, and asks the model to check each part separately. If one event is missing, ask about it on its own with a date or error code.

### Ask the model to inspect evidence

In a regular OMP conversation, try:

```text
Use history_lookup to find the original messages and memory summaries about the export timeout. Was the diagnosis later corrected?
```

`history_lookup` is a model tool, not a shell command. Its arguments are `query` (a semantic question, 1–400 characters), `terms` (1–10 literal search clues, each 1–80 characters), and `date` (a local `YYYY-MM-DD` date or an empty string for no date filter).

## Privacy and scope

- **Project boundaries:** Local search only includes sessions whose working directory matches the current one. The current session is excluded from transcript search; recent follow-up context is handled separately. The extension skips Hindsight lookup when configured with global scope.
- **Evidence limits:** Ranking favors co-occurring clues, uncommon technical terms, related questions and answers, and later corrections. Quick answers use a limited selection of excerpts. A missing result isn't proof that an event never happened.
- **Data sent to services:** Local search does not mean offline processing. Quick lookup attempts to redact sensitive data, but your model provider may receive the question, relevant context, and transcript excerpts. Semantic queries may also reach your configured Hindsight server. Redaction is not a guarantee. Don't paste credentials into questions.
- **Other computers:** Cloning the repository installs code only. Configure a model and provide access to the relevant history on each computer. If you share a Hindsight server, check that the project maps to the intended memory bank.

## Update or uninstall

To update a default installation in Bash or PowerShell:

```bash
git -C "$HOME/.omp/agent/extensions/history-lookup" pull --ff-only
```

Restart OMP. If Git reports divergent histories, preserve any local changes, move the old directory outside `extensions`, and clone again. **The early private repository and this public release have separate histories. Do not merge or push the old history.**

To uninstall, quit OMP, move the `history-lookup` directory outside the extensions directory, and restart OMP. This leaves OMP sessions, Hindsight data, and memory settings untouched.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| `/hist` is missing | Check that `extensions/history-lookup/index.ts` exists directly under the agent directory. Look for startup errors and make sure OMP wasn't launched with `--no-extensions`. |
| `/hist` works but direct questions don't trigger quick lookup | Check the backend, `autoRecall`, and tool permissions. Try a single line of up to 400 characters in an idle main session without attachments. Requests for current status or actions generally stay in the normal conversation. |
| Older conversations are missing | Launch OMP from the original working directory. Check that the event appears outside the current session. Remove the date filter or try an exact error message or version. |
| The answer describes a similar but different event | Include the date, component, or a non-sensitive identifier. Ask about each incident separately and check the original transcript. |
| The extension fails after an OMP upgrade | Check `omp --version`. The extension uses OMP internal modules, which can change between versions. |

## Run the isolated smoke test

With Bash and OMP available, run:

```bash
cd "$HOME/.omp/agent/extensions/history-lookup"
bash test/smoke.sh
```

The script creates temporary sessions and checks project isolation, current-session exclusion, date filters, redaction, bilingual search, and input routing. Success prints `history-check: passed`. It does not test a live Hindsight server or remote model.
