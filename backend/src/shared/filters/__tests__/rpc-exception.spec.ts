import { ArgumentsHost, ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { RpcException } from "@nestjs/microservices";
import { firstValueFrom } from "rxjs";

import { HttpExceptionFilter } from "../http-exception.filter";

const rpcHost = { getType: () => "rpc" } as unknown as ArgumentsHost;
const failure = async (error: unknown) =>
  firstValueFrom(new HttpExceptionFilter().catch(error, rpcHost) as never).catch(
    (e: { code: number; message: string }) => e,
  );

describe("HttpExceptionFilter on gRPC", () => {
  it("passes an RpcException from a gRPC guard through unchanged", async () => {
    const error = { code: 16, message: "Invalid API key" };

    expect(await failure(new RpcException(error))).toEqual(error);
  });

  it("maps 401 to UNAUTHENTICATED", async () => {
    expect((await failure(new UnauthorizedException("no key"))).code).toBe(16);
  });

  it("maps 403 to PERMISSION_DENIED", async () => {
    expect((await failure(new ForbiddenException())).code).toBe(7);
  });

  it("hides internals of unexpected errors", async () => {
    const result = await failure(new Error("db password is hunter2"));

    expect(result).toEqual({ code: 13, message: "Internal server error" });
  });
});
