import type { Repository } from 'typeorm';
import type { AuditLogService } from '../audit-log/audit-log.service';
import type { Puzzle } from './puzzle.entity';
import { PuzzleService } from './puzzle.service';

describe('PuzzleService admin list', () => {
  let service: PuzzleService;
  let puzzleRepository: jest.Mocked<Pick<Repository<Puzzle>, 'findAndCount'>>;
  const invalidQueries: Array<{
    query: NonNullable<Parameters<PuzzleService['findAllAdmin']>[0]>;
    expectedMessage: string;
  }> = [
    { query: { page: 0 }, expectedMessage: 'page must be a positive integer' },
    {
      query: { limit: 101 },
      expectedMessage: 'limit must be an integer between 1 and 100',
    },
    {
      query: { sortBy: 'title); DROP TABLE puzzles;--' },
      expectedMessage: 'Invalid sortBy field',
    },
    {
      query: { sortOrder: 'DESC; DROP TABLE puzzles;--' },
      expectedMessage: 'Invalid sortOrder',
    },
    {
      query: { difficulty: 'impossible' },
      expectedMessage: 'Invalid difficulty',
    },
  ];

  beforeEach(() => {
    puzzleRepository = {
      findAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    service = new PuzzleService(
      puzzleRepository as unknown as Repository<Puzzle>,
      {} as unknown as AuditLogService,
    );
  });

  it('uses bounded defaults and returns pagination metadata', async () => {
    const result = await service.findAllAdmin();

    expect(puzzleRepository.findAndCount).toHaveBeenCalledWith({
      where: {},
      order: { id: 'ASC', createdAt: 'DESC' },
      skip: 0,
      take: 20,
    });
    expect(result).toEqual({
      data: [],
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
  });

  it('applies pagination, allowlisted sorting, and filters', async () => {
    await service.findAllAdmin({
      page: 3,
      limit: 10,
      sortBy: 'title',
      sortOrder: 'ASC',
      difficulty: 'hard',
      isActive: false,
    });

    expect(puzzleRepository.findAndCount).toHaveBeenCalledWith({
      where: { difficulty: 'hard', isActive: false },
      order: { id: 'ASC', title: 'ASC' },
      skip: 20,
      take: 10,
    });
  });

  it.each(invalidQueries)(
    'rejects invalid query options $query',
    async ({ query, expectedMessage }) => {
      await expect(service.findAllAdmin(query)).rejects.toThrow(expectedMessage);
      expect(puzzleRepository.findAndCount).not.toHaveBeenCalled();
    },
  );
});
