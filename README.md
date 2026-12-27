# FlipScope

Build reusable intent regression fixtures from paraphrases and minimal reversals on GenLayer.

[Open app](https://xiaoyu7799.github.io/flipscope-genlayer/) · [Contract](https://explorer-studio.genlayer.com/address/0xd1201edc573415D698488186800743BDA4480475) · [Deployment](https://explorer-studio.genlayer.com/transactions/0xabd9872a0b252b82ea2e5a22c64de84a483d348a7fe1d42942b495ef26ce538c) · [Receipts](evidence.json)

![FlipScope workspace](preview.png)

## Reproduce a routing failure

Open record 1. The router assigned ABB. Independent reads of the three requests put cancellation on A twice and confirmation on B. The red rewrite path identifies the one failure. Try record 2 for a passing build and record 3 for an invalid contrast. Use **Edit copy** to prefill the builder, change the routes to the predictions from your own classifier and sign a new run.

A test author could make a router look better by silently relabeling a hard paraphrase. Each validator gets only the two intents and three utterances. Predictions and build identifiers are withheld from the rubric. The contract requires agreement on all three intended routes and whether the counterexample preserves context. An ambiguous label or edit triggers REVIEW. A changed rewrite intent, out-of-scope sample, broad change or missing reversal produces INVALID_SUITE. Only the two remaining shapes AAB and BBA enter scoring. Mismatch indices are zero based.

Use **Export fixture** to read the gated `export_case(id)` JSON. Run `node check.mjs fixture-1.json AAB` in CI with your three actual outputs in seed, rewrite, flip order. A mismatch exits with code 1. Keep the original contract and ID alongside downloaded files to check provenance.

`probe(build, left, right, seed, rewrite, flip, observed)` creates an immutable record. Build is at most 60 characters, text fields 200 each. Different builds may deliberately reuse the same test. Predictions are caller-reported. No remote model is executed or authenticated. The guarantee concerns the shared test oracle, so compare records only within the same signed testing context.

## What counts as agreement in v2

A validator may reject the sample because the rewrite changed intent while another finds the flip changed an unrelated detail. Both exclude the entire test. The record keeps the original inputs and reported routes, sets the edit to UNSCORED and withholds reference labels. No unconfirmed explanation becomes a shared fact. REVIEW stays separate from INVALID_SUITE. An admissible test still requires identical reference labels, even if two different label assignments would give the same number of errors.

[Previous deployment receipts](v1.json) · [Previous contract](https://explorer-studio.genlayer.com/address/0xEF21431c4781c100b43B6e7596a70A831DD23BB5)

## Run and verify

Use Python 3.12 and Node 24. From the repository root run

```sh
python -m unittest -v
npm ci --ignore-scripts
npm run verify
npm run dev
npm run build
```

Offline tests replace the host with synthetic ballots. The network verifier independently reads Stable Studionet (61999), compares deployed bytes and source digest, decodes calls, checks signer addresses and successful votes, then compares the latest finalized state for each example. See [source](contract.py) and [call sequence](examples.json). Read `size()` for the count and `inspect(id)` for JSON, starting at 1. Missing records return an empty string.

Read without signing. Choose a browser wallet funded with test GEN or a disposable local session with test faucet access. The session key disappears on reload. After choosing a wallet submit the form to sign. The browser stores a pending hash for recovery. Check the explorer before repeating any interrupted write. Accepted transactions still await finality. Only successful finalized executions trigger an updated record. The initial snapshot is labeled until a live read succeeds. The selector lists the newest 60 records plus the selected ID. Use `?v=2&id=1` with the desired number. Original unversioned links with an ID open the v1 archive in read-only mode. Records have separate numbering on each deployment.

**Evidence:** 5 successful transactions including deployment. 3 unsuccessful attempts listed separately. [Browser write](https://explorer-studio.genlayer.com/transactions/0xd275d55f437f12b59b79b5a61413f57ed039e4cbc778da3a7109cb88eeeca126).

For an independent deployment run `npm run exercise` in a fresh checkout. It creates ephemeral accounts, uses the test faucet and writes an ignored run.json. Use an isolated deployment while replaying the numbered calls. The script retries a finalized unsuccessful write at most twice and stops on unresolved failures. Exact outcomes may differ across runs.

Every semantic write uses GenLayer multi-validator execution. A malformed response gets one additional model attempt. The verifier reruns the observation and compares their canonical effects. No single server labels the inputs. Without this step a trusted interpreter must supply the facts driving the transition. Strict agreement can reduce availability. Untrusted text can still confuse models and multiple validators can share a bias. All inputs and history are public.
