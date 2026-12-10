// Value objects
export { Email } from "./value-objects/Email";
export { HashedPassword } from "./value-objects/HashedPassword";

// Domain events
export { UserLoggedInEvent } from "./events/UserLoggedIn.event";
export { UserLoggedOutEvent } from "./events/UserLoggedOut.event";

// Domain service interfaces
export type { IPasswordHashService } from "./services/IPasswordHashService";
