import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetSupportedTypesQuery, GetSupportedVendorsQuery } from '../queries/GetSupportedTypes.query';
import { DEVICE_TYPES } from '../../domain/value-objects/DeviceType';
import { PROVIDERS } from '../../domain/value-objects/Provider';
import { NETWORK_PROTOCOLS } from '../../domain/value-objects/NetworkProtocol';

const KNOWN_VENDORS = [
  'Cisco', 'Juniper', 'Arista', 'Palo Alto Networks', 'Fortinet', 'F5',
  'Check Point', 'HPE/Aruba', 'Huawei', 'Ubiquiti', 'Mikrotik', 'Other',
];

@QueryHandler(GetSupportedTypesQuery)
export class GetSupportedTypesHandler implements IQueryHandler<GetSupportedTypesQuery> {
  async execute() {
    return {
      types: DEVICE_TYPES,
      protocols: NETWORK_PROTOCOLS,
      providers: PROVIDERS,
    };
  }
}

@QueryHandler(GetSupportedVendorsQuery)
export class GetSupportedVendorsHandler implements IQueryHandler<GetSupportedVendorsQuery> {
  async execute() {
    return { vendors: KNOWN_VENDORS };
  }
}
