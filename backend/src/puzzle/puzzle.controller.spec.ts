import { BadRequestException } from '@nestjs/common';
import { PuzzleController } from './puzzle.controller';
import type { PuzzleService } from './puzzle.service';

describe('PuzzleController admin list', () => {
  it('passes query filters to the service and parses isActive', async () => {
    const puzzleService = {
      findAllAdmin: jest.fn().mockResolvedValue({ data: [], total: 0 }),
    };
    const controller = new PuzzleController(
      puzzleService as unknown as PuzzleService,
    );

    await controller.findAllAdmin(2, 10, 'title', 'asc', 'hard', 'false');

    expect(puzzleService.findAllAdmin).toHaveBeenCalledWith({
      page: 2,
      limit: 10,
      sortBy: 'title',
      sortOrder: 'asc',
      difficulty: 'hard',
      isActive: false,
    });
  });

  it('rejects unsupported isActive query values', () => {
    const controller = new PuzzleController({
      findAllAdmin: jest.fn(),
    } as unknown as PuzzleService);

    expect(() =>
      controller.findAllAdmin(1, 20, undefined, undefined, undefined, 'yes'),
    ).toThrow(BadRequestException);
  });
});
