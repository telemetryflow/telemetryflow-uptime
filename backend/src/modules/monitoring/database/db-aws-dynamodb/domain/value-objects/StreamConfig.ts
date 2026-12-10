export interface StreamConfigProps {
  streamArn: string;
  streamEnabled: boolean;
  viewType: 'NEW_IMAGE' | 'OLD_IMAGE' | 'NEW_AND_OLD_IMAGES' | 'KEYS_ONLY';
  iteratorAgeMs: number;
  shardCount: number;
}

export class StreamConfig {
  readonly streamArn: string;
  readonly streamEnabled: boolean;
  readonly viewType: 'NEW_IMAGE' | 'OLD_IMAGE' | 'NEW_AND_OLD_IMAGES' | 'KEYS_ONLY';
  readonly iteratorAgeMs: number;
  readonly shardCount: number;

  constructor(props: StreamConfigProps) {
    Object.assign(this, props);
  }

  get isHealthy(): boolean {
    return this.iteratorAgeMs < 1000;
  }

  get healthColor(): 'green' | 'yellow' | 'red' {
    if (this.iteratorAgeMs < 1000) return 'green';
    if (this.iteratorAgeMs < 30000) return 'yellow';
    return 'red';
  }

  get iteratorAgeReadable(): string {
    if (this.iteratorAgeMs < 1000) return `${this.iteratorAgeMs.toFixed(0)}ms`;
    if (this.iteratorAgeMs < 60000) return `${(this.iteratorAgeMs / 1000).toFixed(1)}s`;
    return `${(this.iteratorAgeMs / 60000).toFixed(1)}m`;
  }

  toObject(): StreamConfigProps {
    return {
      streamArn: this.streamArn,
      streamEnabled: this.streamEnabled,
      viewType: this.viewType,
      iteratorAgeMs: this.iteratorAgeMs,
      shardCount: this.shardCount,
    };
  }
}
