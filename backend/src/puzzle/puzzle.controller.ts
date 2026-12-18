import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Req,
  UseGuards,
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

@ApiTags('Puzzles')
@Controller()
export class PuzzleController {
  constructor(private readonly puzzleService: PuzzleService) {}

  @Get('puzzles/daily')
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
  @ApiResponse({ status: 200, description: 'List of puzzles.' })
  @ApiCommonErrorResponses()
  findAllAdmin() {
    return this.puzzleService.findAllAdmin();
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
