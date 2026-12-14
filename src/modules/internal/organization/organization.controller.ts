import { Controller, Get, UseGuards, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags, ApiResponse } from '@nestjs/swagger';
import { OrganizationResponseDto, PaginatedOrganizationResponseDto } from './dto/organization-response.dto';
import { OrganizationService } from './organization.service';
import { InternalJwtGuard } from 'src/modules/internal-auth/internal-jwt.guard';
import { OrganizationQueryDto } from './dto/organization-query.dto';

@ApiTags('Organization')
@ApiBearerAuth()
@UseGuards(InternalJwtGuard)
@Controller('internal/organization')
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  @Get()
  @ApiOperation({ summary: 'List organizations' })
  @ApiResponse({ status: 200, type: PaginatedOrganizationResponseDto })
  findAll(@Query() query: OrganizationQueryDto): Promise<PaginatedOrganizationResponseDto> {
    return this.organizationService.findAll(query);
  }
}
