import { requireOrgId } from "@/shared/utils/org-resolver";
import { assertWorkspaceInOrg } from "@/shared/utils/assert-workspace-scope";
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CreateCloudAccountRequest } from "../dto/CreateCloudAccount.request";
import { UpdateCloudAccountRequest } from "../dto/UpdateCloudAccount.request";
import { CreateCloudAccountCommand } from "../../application/commands/CreateCloudAccount.command";
import { UpdateCloudAccountCommand } from "../../application/commands/UpdateCloudAccount.command";
import { DeleteCloudAccountCommand } from "../../application/commands/DeleteCloudAccount.command";
import { TestCloudConnectionCommand } from "../../application/commands/TestCloudConnection.command";
import { TriggerCostSyncCommand } from "../../application/commands/TriggerCostSync.command";
import { ListCloudAccountsQuery } from "../../application/queries/ListCloudAccounts.query";
import { GetCloudAccountQuery } from "../../application/queries/GetCloudAccount.query";

@ApiTags('cloud-accounts')
@ApiBearerAuth()
@Controller("cloud-accounts")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CloudAccountsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List cloud accounts', description: 'Returns paginated cloud provider accounts registered for cost monitoring.' })
  @RequirePermissions("ai-intelligence:read")
  list(
    @Request() req: any,
    @Query("provider") provider?: string,
    @Query("status") status?: string,
    @Query("page") page = 1,
    @Query("pageSize") pageSize = 20,
  ) {
    return this.queryBus.execute(
      new ListCloudAccountsQuery(
        requireOrgId(req.user),
        Number(page),
        Number(pageSize),
        provider,
        status,
      ),
    );
  }

  @Get(":id")
  @ApiOperation({ summary: 'Get cloud account by ID', description: 'Returns a single cloud account with its sync configuration and connection status.' })
  @RequirePermissions("ai-intelligence:read")
  getById(@Request() req: any, @Param("id") id: string) {
    return this.queryBus.execute(
      new GetCloudAccountQuery(id, requireOrgId(req.user)),
    );
  }

  @Post()
  @ApiOperation({ summary: 'Create cloud account', description: 'Registers a new cloud provider account with credentials for cost data ingestion.' })
  @RequirePermissions("ai-intelligence:write")
  async create(@Request() req: any, @Body() body: CreateCloudAccountRequest) {
    // IDOR hardening: a body workspaceId must belong to the caller's org.
    await assertWorkspaceInOrg(
      this.queryBus,
      body.workspaceId,
      requireOrgId(req.user),
    );
    return this.commandBus.execute(
      new CreateCloudAccountCommand(
        requireOrgId(req.user),
        body.workspaceId,
        body.name,
        body.provider,
        body.accountIdentifier,
        body.credentials,
        body.syncConfig ?? {},
      ),
    );
  }

  @Patch(":id")
  @ApiOperation({ summary: 'Update cloud account', description: 'Updates cloud account credentials, name, or sync configuration.' })
  @RequirePermissions("ai-intelligence:write")
  update(
    @Request() req: any,
    @Param("id") id: string,
    @Body() body: UpdateCloudAccountRequest,
  ) {
    return this.commandBus.execute(
      new UpdateCloudAccountCommand(
        id,
        requireOrgId(req.user),
        body.name,
        body.accountIdentifier,
        body.credentials,
        body.syncConfig,
        body.isEnabled,
      ),
    );
  }

  @Delete(":id")
  @ApiOperation({ summary: 'Delete cloud account', description: 'Removes a cloud account and stops all cost data syncing for that provider.' })
  @RequirePermissions("ai-intelligence:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Request() req: any, @Param("id") id: string) {
    return this.commandBus.execute(
      new DeleteCloudAccountCommand(id, requireOrgId(req.user)),
    );
  }

  @Post(":id/test-connection")
  @ApiOperation({ summary: 'Test cloud connection', description: 'Validates that the stored credentials can successfully authenticate against the cloud provider API.' })
  @RequirePermissions("ai-intelligence:write")
  testConnection(@Request() req: any, @Param("id") id: string) {
    return this.commandBus.execute(
      new TestCloudConnectionCommand(id, requireOrgId(req.user)),
    );
  }

  @Post(":id/sync")
  @ApiOperation({ summary: 'Trigger cost sync', description: 'Manually triggers an immediate cost data synchronization from the cloud provider.' })
  @RequirePermissions("ai-intelligence:write")
  sync(@Request() req: any, @Param("id") id: string) {
    return this.commandBus.execute(
      new TriggerCostSyncCommand(id, requireOrgId(req.user)),
    );
  }
}
