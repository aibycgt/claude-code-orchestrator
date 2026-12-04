// Entry point so `node --test skills/cli-runner/scripts/test/` works on Node 22+ Windows
// (which resolves a trailing-slash directory arg as a module instead of globbing).
import './adapters.test.mjs';
import './install.test.mjs';
import './runner.test.mjs';
