export class ACUCapacity {
  constructor(
    public readonly min: number,
    public readonly max: number,
    public readonly current: number,
  ) {}

  get utilizationPct(): number {
    if (this.max === 0) return 0;
    return (this.current / this.max) * 100;
  }

  get isScalingUp(): boolean {
    return this.current > this.min;
  }

  get isScalingDown(): boolean {
    return this.current <= this.min;
  }

  get isAtMax(): boolean {
    return this.current >= this.max;
  }

  get isAtMin(): boolean {
    return this.current <= this.min;
  }

  get headroomPct(): number {
    if (this.max === 0) return 0;
    return ((this.max - this.current) / this.max) * 100;
  }

  equals(other: ACUCapacity): boolean {
    return (
      this.min === other.min &&
      this.max === other.max &&
      this.current === other.current
    );
  }

  withCurrent(current: number): ACUCapacity {
    return new ACUCapacity(this.min, this.max, current);
  }

  static fromRange(min: number, max: number, current?: number): ACUCapacity {
    return new ACUCapacity(min, max, current ?? min);
  }
}
