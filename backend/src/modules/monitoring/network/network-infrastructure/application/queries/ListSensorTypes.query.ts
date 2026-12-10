export class ListSensorTypesQuery {
  constructor(
    public readonly protocol?: string,
    public readonly category?: string,
  ) {}
}
