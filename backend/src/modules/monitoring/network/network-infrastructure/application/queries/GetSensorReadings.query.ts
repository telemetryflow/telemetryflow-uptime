export class GetSensorReadingsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly sensorId: string,
    public readonly from: string,
    public readonly to: string,
  ) {}
}
