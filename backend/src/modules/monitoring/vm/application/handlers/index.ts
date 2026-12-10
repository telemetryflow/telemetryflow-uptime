export * from './RegisterVM.handler';
export * from './UpdateVM.handler';
export * from './DeregisterVM.handler';
export * from './RecordVMHeartbeat.handler';
export * from './GetVM.handler';
export * from './ListVMs.handler';
export * from './SyncVMFromHeartbeat.handler';

import { RegisterVMHandler } from './RegisterVM.handler';
import { UpdateVMHandler } from './UpdateVM.handler';
import { DeregisterVMHandler } from './DeregisterVM.handler';
import { RecordVMHeartbeatHandler } from './RecordVMHeartbeat.handler';
import { GetVMHandler } from './GetVM.handler';
import { ListVMsHandler } from './ListVMs.handler';
import { SyncVMFromHeartbeatHandler } from './SyncVMFromHeartbeat.handler';

export const VMCommandHandlers = [
  RegisterVMHandler,
  UpdateVMHandler,
  DeregisterVMHandler,
  RecordVMHeartbeatHandler,
];

export const VMQueryHandlers = [
  GetVMHandler,
  ListVMsHandler,
];

export const VMEventHandlers = [
  SyncVMFromHeartbeatHandler,
];
