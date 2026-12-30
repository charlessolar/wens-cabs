export function connectTakeTurn(options: {
  name: string;
  version?: string;
  state: () => unknown;
  about?: Record<string, unknown>;
  actions?: Record<string, unknown>;
  tools?: Record<string, unknown>;
  ready?: () => boolean;
  round?: number;
  staysAwake?: boolean;
  letGo?: () => void;
}): unknown;
