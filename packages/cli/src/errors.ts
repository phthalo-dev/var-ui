/** Exit code for each class of failure. 0 is success. */
export const EXIT_CODES = {
  ok: 0,
  notFound: 1,
  usage: 2,
  environment: 3,
} as const;

/** Every error code a command can return, with the exit code it ends the process with. */
export const ERROR_CODES = {
  UNKNOWN_COMMAND: { exitCode: EXIT_CODES.usage, description: 'The command does not exist.' },
  MISSING_ARGUMENT: {
    exitCode: EXIT_CODES.usage,
    description: 'The command needs an argument that was not given.',
  },
  UNKNOWN_COMPONENT: {
    exitCode: EXIT_CODES.notFound,
    description: 'No component has that name or slug.',
  },
  UNKNOWN_GUIDE: {
    exitCode: EXIT_CODES.notFound,
    description: 'No guide (or more than one) has that id, title or docs path.',
  },
  NO_MATCHING_TOKENS: {
    exitCode: EXIT_CODES.notFound,
    description: 'No design token path or CSS variable matches the query.',
  },
  CATALOG_MISSING: {
    exitCode: EXIT_CODES.environment,
    description: 'The bundled catalog file is missing; reinstall @var-ui/cli.',
  },
  CATALOG_OUTDATED: {
    exitCode: EXIT_CODES.environment,
    description: 'The bundled catalog predates this feature; update @var-ui/cli.',
  },
  IO_ERROR: {
    exitCode: EXIT_CODES.environment,
    description: 'Reading or writing a project file failed.',
  },
  INTERNAL: { exitCode: EXIT_CODES.environment, description: 'An unexpected error.' },
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

/** A failure with a stable code. Thrown below `execute`, returned from it as an `ErrorResult`. */
export class CliError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = 'CliError';
    this.code = code;
  }
}
