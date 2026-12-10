export class HypertableSnapshot {
  id: string;
  instanceId: string;
  hypertableSchema: string;
  hypertableName: string;
  numChunks: number;
  uncompressedChunkCount: number;
  compressedChunkCount: number;
  totalSizeBytes: number;
  uncompressedTotalBytes: number;
  compressedTotalBytes: number;
  compressionRatio: number;
  isCompressionEnabled: boolean;
  chunkInterval: string;
  createdAt = new Date();

  private constructor() {}

  static create(props: CreateHypertableSnapshotProps): HypertableSnapshot {
    const snapshot = new HypertableSnapshot();
    snapshot.id = props.id;
    snapshot.instanceId = props.instanceId;
    snapshot.hypertableSchema = props.hypertableSchema;
    snapshot.hypertableName = props.hypertableName;
    snapshot.numChunks = props.numChunks;
    snapshot.uncompressedChunkCount = props.uncompressedChunkCount;
    snapshot.compressedChunkCount = props.compressedChunkCount;
    snapshot.totalSizeBytes = props.totalSizeBytes;
    snapshot.uncompressedTotalBytes = props.uncompressedTotalBytes;
    snapshot.compressedTotalBytes = props.compressedTotalBytes;
    snapshot.compressionRatio =
      props.compressedTotalBytes > 0
        ? props.uncompressedTotalBytes / props.compressedTotalBytes
        : 1;
    snapshot.isCompressionEnabled = props.isCompressionEnabled;
    snapshot.chunkInterval = props.chunkInterval;
    snapshot.createdAt = new Date();
    return snapshot;
  }
}

export interface CreateHypertableSnapshotProps {
  id: string;
  instanceId: string;
  hypertableSchema: string;
  hypertableName: string;
  numChunks: number;
  uncompressedChunkCount: number;
  compressedChunkCount: number;
  totalSizeBytes: number;
  uncompressedTotalBytes: number;
  compressedTotalBytes: number;
  isCompressionEnabled: boolean;
  chunkInterval: string;
}
