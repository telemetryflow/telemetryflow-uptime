import { Module } from '@nestjs/common';
import { QueueKafkaModule } from '../queueing-kafka/queueing-kafka.module';
import { QueueConfluentKafkaModule } from '../queueing-confluent-kafka/queueing-confluent-kafka.module';
import { QueueRabbitmqModule } from '../queueing-rabbitmq/queueing-rabbitmq.module';
import { NatsCoreModule } from '../nats-core/nats-core.module';
import { NatsJetstreamModule } from '../nats-jetstream/nats-jetstream.module';
import { QueueMqttModule } from '../queueing-mqtt/queueing-mqtt.module';
import { QueuePubsubModule } from '../queueing-pubsub/queueing-pubsub.module';
import { QueueInventoryService } from './application/queue-inventory.service';
import { QueueInventoryController } from './presentation/controllers/QueueInventory.controller';

@Module({
  imports: [
    QueueKafkaModule,
    QueueConfluentKafkaModule,
    QueueRabbitmqModule,
    NatsCoreModule,
    NatsJetstreamModule,
    QueueMqttModule,
    QueuePubsubModule,
  ],
  controllers: [QueueInventoryController],
  providers: [QueueInventoryService],
})
export class QueueInventoryModule {}
