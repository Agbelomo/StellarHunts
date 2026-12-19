import {
  BadRequestException,
  Controller,
  ClassSerializerInterceptor,
  Post,
  Get,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  DefaultValuePipe,
  ParseIntPipe,
  Req,
  SerializeOptions,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AdminRole } from '../admin/admin-role.enum';
import { JwtAuthGuard } from '../admin/guards/jwt-auth.guard';
import { RolesGuard } from '../admin/guards/roles.guard';
import { Roles } from '../admin/roles.decorator';
import { ApiCommonErrorResponses } from '../common/decorators/api-common-responses.decorator';
import { PuzzleService } from './puzzle.service';
import { CreatePuzzleDto } from './dto/create-puzzle.dto';
import { UpdatePuzzleDto } from './dto/update-puzzle.dto';
import { PuzzleDifficulty } from './puzzle-difficulty.enum';

@ApiTags('Puzzles')
@Controller()
export class PuzzleController {
  constructor(private readonly puzzleService: PuzzleService) {}

  @Get('puzzles/daily')
  @UseInterceptors(ClassSerializerInterceptor)
  @SerializeOptions({ excludeExtraneousValues: true })
  @ApiOperation({ summary: "Today's featured puzzle (rotates at UTC midnight)" })
  @ApiResponse({ status: 200, description: 'Featured puzzle with bonus XP.' })
  @ApiCommonErrorResponses()
  getDaily() {
    return this.puzzleService.getDailyPuzzle();
  }

  @Post('admin/puzzles')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Create a new puzzle (admin)' })
  @ApiResponse({ status: 201, description: 'Puzzle created.' })
  @ApiCommonErrorResponses()
  create(@Body() createPuzzleDto: CreatePuzzleDto) {
    return this.puzzleService.create(createPuzzleDto);
  }

  @Get('admin/puzzles')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Get all puzzles (admin)' })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    example: 1,
    description: '1-based page number (default: 1).',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    example: 20,
    description: 'Page size from 1 to 100 (default: 20).',
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['id', 'title', 'difficulty', 'isActive', 'createdAt', 'updatedAt'],
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
    enum: ['ASC', 'DESC'],
    example: 'DESC',
  })
  @ApiQuery({
    name: 'difficulty',
    required: false,
    enum: PuzzleDifficulty,
  })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiResponse({
    status: 200,
    description:
      'Paginated puzzle list with data, total, page, limit, and totalPages.',
    schema: {
      type: 'object',
      required: ['data', 'total', 'page', 'limit', 'totalPages'],
      properties: {
        data: { type: 'array', items: { type: 'object' } },
        total: { type: 'integer', example: 42 },
        page: { type: 'integer', example: 1 },
        limit: { type: 'integer', example: 20 },
        totalPages: { type: 'integer', example: 3 },
      },
    },
  })
  findAllAdmin(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
    @Query('difficulty') difficulty?: string,
    @Query('isActive') isActive?: string,
  ) {
    let activeFilter: boolean | undefined;
    if (isActive !== undefined) {
      if (isActive !== 'true' && isActive !== 'false') {
        throw new BadRequestException('isActive must be true or false');
      }
      activeFilter = isActive === 'true';
    }
    return this.puzzleService.findAllAdmin({
      page,
      limit,
      sortBy,
      sortOrder,
      difficulty,
      isActive: activeFilter,
    });
  }

  @Get('admin/puzzles/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Get puzzle by ID (admin)' })
  @ApiResponse({ status: 200, description: 'Puzzle found.' })
  @ApiCommonErrorResponses()
  findOneAdmin(@Param('id') id: string) {
    return this.puzzleService.findOneAdmin(id);
  }

  @Patch('admin/puzzles/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Update puzzle by ID (admin)' })
  @ApiResponse({ status: 200, description: 'Puzzle updated.' })
  @ApiCommonErrorResponses()
  update(
    @Param('id') id: string,
    @Body() updatePuzzleDto: UpdatePuzzleDto,
    @Req() request: Request,
  ) {
    return this.puzzleService.update(
      id,
      updatePuzzleDto,
      this.actorId(request),
    );
  }

  @Delete('admin/puzzles/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(AdminRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete (archive) puzzle by ID (admin)' })
  @ApiResponse({ status: 204, description: 'Puzzle archived (soft-deleted).' })
  @ApiCommonErrorResponses()
  remove(@Param('id') id: string, @Req() request: Request) {
    return this.puzzleService.remove(id, this.actorId(request));
  }

  @Post('admin/puzzles/:id/restore')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Restore a soft-deleted puzzle (admin)' })
  @ApiResponse({ status: 201, description: 'Puzzle restored.' })
  @ApiCommonErrorResponses()
  restorePuzzle(@Param('id') id: string, @Req() request: Request) {
    return this.puzzleService.restore(id, this.actorId(request));
  }

  private actorId(request: Request): string {
    const user = request.user as { id?: string } | undefined;
    return String(user?.id ?? 'system');
  }

  @Get('puzzles/active')
  @UseInterceptors(ClassSerializerInterceptor)
  @SerializeOptions({ excludeExtraneousValues: true })
  @ApiOperation({ summary: 'Get active puzzles (public)' })
  @ApiQuery({ name: 'difficulty', required: false, type: String })
  @ApiResponse({ status: 200, description: 'List of active puzzles.' })
  @ApiCommonErrorResponses()
  findActive(@Query('difficulty') difficulty?: string) {
    return this.puzzleService.findActive(difficulty);
  }

  @Get('admin/puzzles/difficulty-suggestions')
  @ApiOperation({ summary: 'Get puzzle difficulty auto-suggestions based on success rates (admin)' })
  @ApiResponse({ status: 200, description: 'List of difficulty suggestions and alerts.' })
  @ApiCommonErrorResponses()
  getDifficultySuggestions() {
    return this.puzzleService.getDifficultySuggestions();
  }

  @Patch('admin/puzzles/:id/apply-difficulty')
  @ApiOperation({ summary: 'Apply auto-suggested difficulty to puzzle (admin)' })
  @ApiResponse({ status: 200, description: 'Puzzle difficulty updated.' })
  @ApiCommonErrorResponses()
  applyDifficulty(@Param('id') id: string, @Req() request: Request) {
    return this.puzzleService.applySuggestedDifficulty(id, this.actorId(request));
  }
}
