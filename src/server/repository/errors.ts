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
  readonly resource: string;
  readonly field: string;
  readonly value: string;

  constructor(resource: string, field: string, value: string) {
    super(
      "REPOSITORY_UNIQUE_CONFLICT",
      `Cannot save ${resource}: ${field} "${value}" is already in use. Use a different ${field} or load the existing record.`,
    );
    this.resource = resource;
    this.field = field;
    this.value = value;
  }
}

export class NotFoundError extends RepositoryError {
  readonly resource: string;
  readonly id: string;

  constructor(resource: string, id: string) {
    super(
      "REPOSITORY_NOT_FOUND",
      `Cannot find ${resource} "${id}". Check the id and retry.`,
    );
    this.resource = resource;
    this.id = id;
  }
}

export class ConstraintViolationError extends RepositoryError {
  readonly resource: string;
  readonly constraint: string;

  constructor(resource: string, constraint: string) {
    super(
      "REPOSITORY_CONSTRAINT_VIOLATION",
      `Cannot save ${resource}: ${constraint}. Fix the value and retry.`,
    );
    this.resource = resource;
    this.constraint = constraint;
  }
}

export class BusyError extends RepositoryError {
  readonly resource: string;

  constructor(resource: string) {
    super(
      "REPOSITORY_BUSY",
      `Cannot save ${resource}: the data store is busy. Retry the operation.`,
    );
    this.resource = resource;
  }
}

export class VersionConflictError extends RepositoryError {
  readonly resource: string;
  readonly id: string;
  readonly expectedVersion: number;
  readonly actualVersion: number;

  constructor(
    resource: string,
    id: string,
    expectedVersion: number,
    actualVersion: number,
  ) {
    super(
      "REPOSITORY_VERSION_CONFLICT",
      `Cannot update ${resource} "${id}": expected version ${expectedVersion}, but version ${actualVersion} is current. Reload the record and retry.`,
    );
    this.resource = resource;
    this.id = id;
    this.expectedVersion = expectedVersion;
    this.actualVersion = actualVersion;
  }
}

export class NestedTransactionError extends RepositoryError {
  constructor() {
    super(
      "REPOSITORY_NESTED_TRANSACTION",
      "Cannot start a transaction inside another transaction. Use the transaction client supplied to the callback.",
    );
  }
}
