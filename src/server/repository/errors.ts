export type RepositoryErrorCode =
  | "REPOSITORY_UNIQUE_CONFLICT"
  | "REPOSITORY_NOT_FOUND"
  | "REPOSITORY_CONSTRAINT_VIOLATION"
  | "REPOSITORY_BUSY"
  | "REPOSITORY_VERSION_CONFLICT"
  | "REPOSITORY_NESTED_TRANSACTION";

export class RepositoryError extends Error {
  readonly code: RepositoryErrorCode;

  constructor(code: RepositoryErrorCode, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

export class UniqueConflictError extends RepositoryError {
  readonly field: string;
  readonly value: string;

  constructor(field: string, value: string, message: string) {
    super("REPOSITORY_UNIQUE_CONFLICT", message);
    this.field = field;
    this.value = value;
  }
}

export class NotFoundError extends RepositoryError {
  readonly resource: string;
  readonly id: string;

  constructor(resource: string, id: string, message: string) {
    super("REPOSITORY_NOT_FOUND", message);
    this.resource = resource;
    this.id = id;
  }
}

export class ConstraintViolationError extends RepositoryError {
  readonly constraint: string;

  constructor(constraint: string, message: string) {
    super("REPOSITORY_CONSTRAINT_VIOLATION", message);
    this.constraint = constraint;
  }
}

export class BusyError extends RepositoryError {
  constructor(message: string) {
    super("REPOSITORY_BUSY", message);
  }
}

export class VersionConflictError extends RepositoryError {
  readonly resource: string;
  readonly id: string;
  readonly expectedUpdatedAt: string;
  readonly actualUpdatedAt: string;

  constructor(
    resource: string,
    id: string,
    expectedUpdatedAt: string,
    actualUpdatedAt: string,
    message: string,
  ) {
    super("REPOSITORY_VERSION_CONFLICT", message);
    this.resource = resource;
    this.id = id;
    this.expectedUpdatedAt = expectedUpdatedAt;
    this.actualUpdatedAt = actualUpdatedAt;
  }
}

export class NestedTransactionError extends RepositoryError {
  constructor(message: string) {
    super("REPOSITORY_NESTED_TRANSACTION", message);
  }
}
