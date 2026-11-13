/** Dev-only knobs for the mock backend, persisted per browser. Edited from Admin → System. */
export interface MockConfig {
  latencyEnabled: boolean;
  minLatencyMs: number;
  maxLatencyMs: number;
  /** Debug toggle: randomly fail requests with INTERNAL_ERROR. */
  failuresEnabled: boolean;
  failureRate: number;
  /** Fake activity from other users (chat, notifications, task moves). */
  simulateRealtime: boolean;
}

const KEY = 'taskflow.mock.config';
const DEFAULTS: MockConfig = {
  latencyEnabled: true,
  minLatencyMs: 200,
  maxLatencyMs: 600,
  failuresEnabled: false,
  failureRate: 0.1,
  simulateRealtime: true,
};

function load(): MockConfig {
  if (import.meta.env.MODE === 'test')
    return { ...DEFAULTS, latencyEnabled: false, simulateRealtime: false };
  try {
    return {
      ...DEFAULTS,
      ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<MockConfig>),
    };
  } catch {
    return DEFAULTS;
  }
}

let config = load();

export const getMockConfig = (): MockConfig => config;

export function setMockConfig(patch: Partial<MockConfig>) {
  config = { ...config, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(config));
  } catch {
    // storage unavailable: setting still applies for this session
  }
}
