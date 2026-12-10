/**
 * UserLoggedIn domain event — emitted when a user successfully authenticates.
 */
export class UserLoggedInEvent {
  readonly userId: string;
  readonly ip: string;
  readonly timestamp: Date;

  constructor(userId: string, ip: string, timestamp: Date = new Date()) {
    this.userId = userId;
    this.ip = ip;
    this.timestamp = timestamp;
  }
}
