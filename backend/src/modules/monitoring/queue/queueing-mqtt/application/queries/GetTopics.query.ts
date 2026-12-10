/**
 * GetTopics Query
 *
 * MQTT topic rows derived from the per-topic metric family
 * (db.mqtt.topic.*) labels. Returns an honest empty list when the
 * agent has not emitted per-topic metrics yet.
 */

export class GetTopicsQuery {
  constructor(
    public readonly organizationId: string,
  ) {}
}
