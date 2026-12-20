# Next engineering milestone

Prioritize a reproducible signed upgrade and a real multi-provider test before widening the beta.

1. With an authorized Apple signing identity, sign all helpers and the app consistently. On a second Mac, test a synthetic profile through install, create, decline access, relaunch, upgrade and restore. Confirm existing encrypted data remains readable and older profiles stay intact.
2. With explicitly authorized subscription accounts and extra usage disabled, run a local manager and one external CLI worker against fictional notes. Inspect approval content, cancellation, redirected handoffs and interrupted recovery. Compare the transcript with the offline contracts.
3. Measure idle CPU, pressure and battery over a sustained mixed workload. Test VoiceOver, keyboard-only navigation and reduced transparency on the signed build. Collect only synthetic fixtures.
4. For Action-1, review base-model rights, expand independent bilingual scenarios and freeze splits. Validate refusal and clarification behavior before spending compute. Only proceed with training and model downloads after explicit approval. Keep all evaluation actions in the simulator.

Use [the checkpoint](docs/checkpoints/005.md) and [test instructions](README.md#development) to resume. Keep the public beta unchanged until release approval.
