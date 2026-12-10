/**
 * GetSubscriptions Query
 *
 * Pub/Sub subscription rows derived from the per-subscription metric family
 * (db.pubsub.subscription.*) labels. Returns an honest empty list when the
 * agent has not emitted per-subscription metrics yet.
 */

export class GetSubscriptionsQuery {
  constructor(
    public readonly organizationId: string,
  ) {}
}
