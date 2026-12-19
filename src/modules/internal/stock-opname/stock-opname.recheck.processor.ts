import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  RECHECK_OPNAME_JOB,
  RecheckOpnameJobPayload,
  STOCK_OPNAME_QUEUE,
} from './stock-opname.queue';
import { StockOpnameService } from './stock-opname.service';

@Processor(STOCK_OPNAME_QUEUE, {
  concurrency: 2, // Batasi beban ke iDempiere / Cloudflare saat 1-5 opnamer submit
})
export class StockOpnameRecheckProcessor extends WorkerHost {
  private readonly logger = new Logger(StockOpnameRecheckProcessor.name);

  constructor(private readonly stockOpnameService: StockOpnameService) {
    super();
  }

  async process(job: Job<RecheckOpnameJobPayload>): Promise<void> {
    if (job.name !== RECHECK_OPNAME_JOB) return;

    const { opnameHeaderId, userId } = job.data;
    this.logger.log(`Processing async recheck for opname=${opnameHeaderId}`);

    await this.stockOpnameService.recheckCompletedStock(
      opnameHeaderId,
      userId ?? undefined,
    );
  }
}