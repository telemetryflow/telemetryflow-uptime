/**
 * vms generator — inventory rows consistent with the shared fleet:
 *  - hostnames are the SAME names used by metrics/logs (prod-vm-001..012)
 *  - provider/region/instance-type/OS coherent per row (aws→aws regions+linux
 *    or windows on .NET-heavy boxes, proxmox→on-prem region, etc.)
 */
import {
  ipv4,
  pick,
  type FakerContext,
  uuid,
} from "./context";

export interface VmRow {
  id: string;
  name: string;
  hostname: string;
  ip_addresses: string;
  status: string;
  provider: string;
  instance_type: string;
  region: string;
  cpu_cores: number;
  memory_gb: number;
  disk_gb: number;
  host_id: string;
  organization_id: string;
  os_name: string;
  os_type: string;
  os_version: string;
}

const PROVIDER_PROFILES: Record<
  string,
  { regions: string[]; types: string[]; os: [string, string, string][] }
> = {
  aws: {
    regions: ["ap-southeast-1", "us-east-1", "eu-west-1"],
    types: ["t3.large", "t3.xlarge", "m6i.large", "r7g.large"],
    os: [
      ["Amazon Linux", "linux", "2023"],
      ["Ubuntu", "linux", "22.04 LTS"],
    ],
  },
  gcp: {
    regions: ["asia-southeast1", "us-central1", "europe-west1"],
    types: ["n2-standard-4", "n2-standard-8", "e2-medium"],
    os: [
      ["Ubuntu", "linux", "22.04 LTS"],
      ["Debian", "linux", "12 bookworm"],
    ],
  },
  "bare-metal": {
    regions: ["id-jkt1", "sg-sin1"],
    types: ["r740", "r750", "dl380"],
    os: [
      ["Ubuntu", "linux", "22.04 LTS"],
      ["Debian", "linux", "12 bookworm"],
    ],
  },
  proxmox: {
    regions: ["id-jkt1"],
    types: ["pve-node"],
    os: [["Proxmox VE", "linux", "8.2"]],
  },
};

const SIZE_BY_TYPE: Record<string, [number, number, number]> = {
  "t3.large": [2, 8, 80],
  "t3.xlarge": [4, 16, 120],
  "m6i.large": [2, 8, 100],
  "r7g.large": [2, 16, 100],
  "n2-standard-4": [4, 16, 100],
  "n2-standard-8": [8, 32, 200],
  "e2-medium": [2, 4, 60],
  r740: [32, 256, 960],
  r750: [40, 384, 1800],
  dl380: [32, 256, 1200],
  "pve-node": [24, 128, 720],
};

export function generateVms(ctx: FakerContext): VmRow[] {
  return ctx.hosts.map((host, i) => {
    const provider = ["aws", "aws", "gcp", "bare-metal", "proxmox"][i % 5];
    const profile = PROVIDER_PROFILES[provider];
    const instanceType = pick(ctx.rng, profile.types);
    const [cpu, mem, disk] = SIZE_BY_TYPE[instanceType] ?? [4, 16, 100];
    const [osName, osType, osVersion] = pick(ctx.rng, profile.os);
    return {
      id: uuid(ctx.rng),
      name: host,
      hostname: host,
      ip_addresses: JSON.stringify([ipv4(ctx.rng)]),
      status: pick(ctx.rng, ["running", "running", "running", "running", "degraded"]),
      provider,
      instance_type: instanceType,
      region: pick(ctx.rng, profile.regions),
      cpu_cores: cpu,
      memory_gb: mem,
      disk_gb: disk,
      host_id: uuid(ctx.rng),
      organization_id: ctx.orgId,
      os_name: osName,
      os_type: osType,
      os_version: osVersion,
    };
  });
}
