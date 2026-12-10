// IAM Domain Layer — barrel export
// Aggregates
export * from './aggregates/Group';
export * from './aggregates/Organization';
export * from './aggregates/Permission';
export * from './aggregates/Region';
export * from './aggregates/Role';
export * from './aggregates/Tenant';
export * from './aggregates/User';
export * from './aggregates/Workspace';

// Entities
export * from './entities/MFASettings';
export * from './entities/UserProfile';

// Value Objects
export * from './value-objects/Email';
export * from './value-objects/GroupId';
export * from './value-objects/OrganizationId';
export * from './value-objects/PermissionId';
export * from './value-objects/RegionId';
export * from './value-objects/RoleId';
export * from './value-objects/TenantId';
export * from './value-objects/UserId';
export * from './value-objects/UserRole';
export * from './value-objects/WorkspaceId';

// Domain Events
export * from './events/GroupCreated.event';
export * from './events/GroupUpdated.event';
export * from './events/OrganizationCreated.event';
export * from './events/OrganizationDeleted.event';
export * from './events/OrganizationUpdated.event';
export * from './events/PermissionAssigned.event';
export * from './events/PermissionCreated.event';
export * from './events/PermissionDirectlyAssigned.event';
export * from './events/PermissionDirectlyRevoked.event';
export * from './events/PermissionRemoved.event';
export * from './events/PermissionUpdated.event';
export * from './events/RegionCreated.event';
export * from './events/RegionUpdated.event';
export * from './events/RoleAssigned.event';
export * from './events/RoleCreated.event';
export * from './events/RoleRevoked.event';
export * from './events/RoleUpdated.event';
export * from './events/TenantCreated.event';
export * from './events/TenantDeleted.event';
export * from './events/TenantUpdated.event';
export * from './events/UserAddedToGroup.event';
export * from './events/UserCreated.event';
export * from './events/UserRegistered.event';
export * from './events/UserRemovedFromGroup.event';
export * from './events/WorkspaceCreated.event';
export * from './events/WorkspaceDeleted.event';
export * from './events/WorkspaceUpdated.event';

// Repository Interfaces
export * from './repositories/IGroupRepository';
export * from './repositories/IOrganizationRepository';
export * from './repositories/IPermissionRepository';
export * from './repositories/IRegionRepository';
export * from './repositories/IRoleRepository';
export * from './repositories/ITenantRepository';
export * from './repositories/IUserPermissionRepository';
export * from './repositories/IUserRepository';
export * from './repositories/IUserRoleRepository';
export * from './repositories/IWorkspaceRepository';

// Domain Services
export * from './services/PermissionService';
