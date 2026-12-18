import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';
import { PuzzleDifficulty } from '../puzzle-difficulty.enum';

/**
 * Public-facing puzzle projection returned by `/puzzles/active`.
 * Uses class-level `@Exclude()` with explicit `@Expose()` whitelisting so
 * sensitive fields (`solution`, `hint`) can never leak into public responses.
 */
@Exclude()
export class PublicPuzzleDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @Expose()
  id: string;

  @ApiProperty({ example: 'Base64 Prefix' })
  @Expose()
  title: string;

  @ApiProperty({ example: 'Identify the start of a Base64-encoded Stellar keyword.' })
  @Expose()
  description: string;

  @ApiProperty({ example: 'easy', enum: PuzzleDifficulty })
  @Expose()
  difficulty: PuzzleDifficulty;

  @ApiPropertyOptional({ example: 'reward-uuid' })
  @Expose()
  rewardId?: string;

  @ApiProperty()
  @Expose()
  createdAt: Date;

  @ApiProperty()
  @Expose()
  updatedAt: Date;
}

/**
 * Public-facing daily featured puzzle projection returned by `/puzzles/daily`.
 * Explicitly whitelists public fields and excludes `solution` and `hint`.
 */
@Exclude()
export class DailyPuzzleDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @Expose()
  id: string;

  @ApiProperty({ example: 'Base64 Prefix' })
  @Expose()
  title: string;

  @ApiProperty({ example: 'Identify the start of a Base64-encoded Stellar keyword.' })
  @Expose()
  description: string;

  @ApiProperty({ example: 'easy', enum: PuzzleDifficulty })
  @Expose()
  difficulty: PuzzleDifficulty;

  @ApiProperty({ example: '2026-01-15' })
  @Expose()
  day: string;

  @ApiProperty({ example: 50 })
  @Expose()
  bonusXp: number;
}
