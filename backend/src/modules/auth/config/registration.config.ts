/**
 * Self-service sign-up policy. Invite-only unless REGISTRATION_MODE is exactly
 * "open", so an unset or mistyped value never opens registration.
 */
export const isOpenRegistration = (): boolean =>
  process.env.REGISTRATION_MODE === "open";
