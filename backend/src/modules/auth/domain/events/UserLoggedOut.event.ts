/**
 * UserLoggedOut domain event — emitted when a user explicitly signs out.
 */
export class UserLoggedOutEvent {
  readonly userId: string;
  readonly timestamp: Date;

  constructor(userId: string, timestamp: Date = new Date()) {
    this.userId = userId;
    this.timestamp = timestamp;
  }
}
