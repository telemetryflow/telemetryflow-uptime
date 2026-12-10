import { ValueObject } from "@/shared/domain/base/ValueObject";
import { DomainError } from "@/shared/errors";

/*
List kubernetes support:
- EKS (Amazon Elastic Kubernetes Service)
- GKE (Google Kubernetes Engine)
- AKS (Azure Kubernetes Service)
- ACK (Alibaba Cloud Kubernetes Service)
- CCE (Huawei Cloud Container Engine)
- OKD (Origin Kubernetes Distribution)
*/
export enum K8sProviderEnum {
  EKS = "eks",
  GKE = "gke",
  AKS = "aks",
  ACK = "ack",
  CCE = "cce",
  SELF_MANAGED = "self-managed",
  K3S = "k3s",
  KIND = "kind",
  MINIKUBE = "minikube",
  RANCHER = "rancher",
  OPENSHIFT = "openshift",
  OKD = "okd",
  MICROSHIFT = "microshift",
  KUBESPHERE = "kubesphere",
  OTHER = "other",
}

export class K8sProvider extends ValueObject<K8sProviderEnum> {
  private constructor(value: K8sProviderEnum) {
    super(value);
  }

  static create(provider: string): K8sProvider {
    const enumValue = Object.values(K8sProviderEnum).find(
      (v) => v === provider,
    );
    if (!enumValue) {
      return new K8sProvider(K8sProviderEnum.OTHER);
    }
    return new K8sProvider(enumValue);
  }

  static fromEnum(provider: K8sProviderEnum): K8sProvider {
    return new K8sProvider(provider);
  }

  toString(): string {
    return this.props;
  }

  isManaged(): boolean {
    return [
      K8sProviderEnum.EKS,
      K8sProviderEnum.GKE,
      K8sProviderEnum.AKS,
      K8sProviderEnum.ACK,
      K8sProviderEnum.CCE,
    ].includes(this.props);
  }

  protected validate(value: K8sProviderEnum): void {
    if (!value) {
      throw new DomainError("K8sProvider cannot be empty", "K8S_PROVIDER_EMPTY");
    }
  }
}
