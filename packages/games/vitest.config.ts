import { defineConfig } from "vitest/config";

// Testy zasad liczą tysiące losowań; domyślne 5 s nie starcza na obciążonym komputerze ani w CI.
export default defineConfig({ test: { testTimeout: 20_000 } });
