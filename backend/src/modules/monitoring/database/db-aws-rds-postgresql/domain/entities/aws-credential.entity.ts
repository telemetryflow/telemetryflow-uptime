import { v4 as uuidv4 } from "uuid";

export interface AwsCredentialProps {
  organizationId: string;
  workspaceId?: string;
  credentialName: string;
  awsRegion: string;
  accessKeyId: string;
  encryptedSecretAccessKey: string;
  roleArn?: string;
  externalId?: string;
  isValid?: boolean;
  lastValidatedAt?: Date;
  awsAccountId?: string;
  awsUserArn?: string;
  isDefault?: boolean;
  tags?: Record<string, string>;
}

export class AwsCredential {
  readonly id: string;
  readonly organizationId: string;
  readonly workspaceId?: string;
  credentialName: string;
  awsRegion: string;
  accessKeyId: string;
  encryptedSecretAccessKey: string;
  roleArn?: string;
  externalId?: string;
  isValid: boolean;
  lastValidatedAt?: Date;
  awsAccountId?: string;
  awsUserArn?: string;
  isDefault: boolean;
  tags: Record<string, string>;
  readonly createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private domainEvents: any[] = [];

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  private constructor() {}

  static register(props: AwsCredentialProps): AwsCredential {
    const credential = Object.create(AwsCredential.prototype);
    Object.assign(credential, {
      id: uuidv4(),
      organizationId: props.organizationId,
      workspaceId: props.workspaceId,
      credentialName: props.credentialName,
      awsRegion: props.awsRegion,
      accessKeyId: props.accessKeyId,
      encryptedSecretAccessKey: props.encryptedSecretAccessKey,
      roleArn: props.roleArn,
      externalId: props.externalId,
      isValid: props.isValid ?? false,
      lastValidatedAt: props.lastValidatedAt,
      awsAccountId: props.awsAccountId,
      awsUserArn: props.awsUserArn,
      isDefault: props.isDefault ?? false,
      tags: props.tags ?? {},
      createdAt: new Date(),
      updatedAt: new Date(),
      domainEvents: [],
    });
    return credential;
  }

  static reconstitute(props: {
    id: string;
    organizationId: string;
    workspaceId?: string;
    credentialName: string;
    awsRegion: string;
    accessKeyId: string;
    encryptedSecretAccessKey: string;
    roleArn?: string;
    externalId?: string;
    isValid: boolean;
    lastValidatedAt?: Date;
    awsAccountId?: string;
    awsUserArn?: string;
    isDefault: boolean;
    tags: Record<string, string>;
    createdAt: Date;
    updatedAt: Date;
    deletedAt?: Date;
  }): AwsCredential {
    const credential = Object.create(AwsCredential.prototype);
    Object.assign(credential, {
      id: props.id,
      organizationId: props.organizationId,
      workspaceId: props.workspaceId,
      credentialName: props.credentialName,
      awsRegion: props.awsRegion,
      accessKeyId: props.accessKeyId,
      encryptedSecretAccessKey: props.encryptedSecretAccessKey,
      roleArn: props.roleArn,
      externalId: props.externalId,
      isValid: props.isValid,
      lastValidatedAt: props.lastValidatedAt,
      awsAccountId: props.awsAccountId,
      awsUserArn: props.awsUserArn,
      isDefault: props.isDefault,
      tags: props.tags,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
      domainEvents: [],
    });
    return credential;
  }

  /**
   * Mark the credential as validated with AWS account info.
   */
  markValidated(accountId: string, userArn: string): void {
    this.isValid = true;
    this.lastValidatedAt = new Date();
    this.awsAccountId = accountId;
    this.awsUserArn = userArn;
    this.updatedAt = new Date();

    this.domainEvents.push({
      eventName: "CredentialValidated",
      credentialId: this.id,
      organizationId: this.organizationId,
      awsAccountId: accountId,
      validatedAt: this.lastValidatedAt,
    });
  }

  /**
   * Mark the credential as invalid.
   */
  markInvalid(error: string): void {
    this.isValid = false;
    this.updatedAt = new Date();
  }

  /**
   * Update credential properties.
   */
  update(props: Partial<Pick<AwsCredentialProps, "credentialName" | "awsRegion" | "roleArn" | "externalId" | "isDefault" | "tags">>): void {
    if (props.credentialName !== undefined) this.credentialName = props.credentialName;
    if (props.awsRegion !== undefined) this.awsRegion = props.awsRegion;
    if (props.roleArn !== undefined) this.roleArn = props.roleArn;
    if (props.externalId !== undefined) this.externalId = props.externalId;
    if (props.isDefault !== undefined) this.isDefault = props.isDefault;
    if (props.tags !== undefined) this.tags = props.tags;
    this.updatedAt = new Date();
  }

  /**
   * Update the encrypted secret.
   */
  updateEncryptedSecret(encryptedSecret: string): void {
    this.encryptedSecretAccessKey = encryptedSecret;
    this.updatedAt = new Date();
  }

  /**
   * Soft delete the credential.
   */
  deregister(): void {
    this.deletedAt = new Date();
    this.updatedAt = new Date();
  }

  isDeregistered(): boolean {
    return this.deletedAt !== undefined;
  }

  /**
   * Check if the credential requires role assumption.
   */
  get requiresRoleAssumption(): boolean {
    return !!this.roleArn;
  }

  getDomainEvents(): unknown[] {
    return [...this.domainEvents];
  }

  clearDomainEvents(): void {
    this.domainEvents = [];
  }
}
