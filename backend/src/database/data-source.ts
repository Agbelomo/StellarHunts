import 'reflect-metadata';
import { config } from 'dotenv';
import { join } from 'path';
import { DataSource } from 'typeorm';

import { User } from '../auth/entities/user.entity';
import { Puzzle } from '../puzzle/puzzle.entity';
import { PuzzleCompletion } from '../puzzle-dependency/entities/puzzle-completion.entity';
import { Reward } from '../reward/entities/reward.entity';
import { RewardClaim } from '../reward/entities/reward-claim.entity';

config();

/**
 * TypeORM CLI DataSource used by `npm run db:migrate` and the seed script.
 *
 * Globs every runtime `*.entity.ts` file (plus `user-inventory` entity files,
 * excluding unwired `game-mechanic/` prototypes) so `typeorm schema:log` and
 * migration generation inspect the exact runtime entity surface loaded via
 * `autoLoadEntities: true` in `AppModule` (#1203).
 */
export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432', 10) || 5432,
  username: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  entities: [
    User,
    Puzzle,
    PuzzleCompletion,
    Reward,
    RewardClaim,
    join(__dirname, '..', '!(game-mechanic)', '**', '*.entity.{ts,js}'),
    join(__dirname, '..', 'user-inventory', 'entities', '*.{ts,js}'),
  ],
  migrations: [join(__dirname, '..', '**', 'migrations', '*.{ts,js}')],
  synchronize: false,
  logging: process.env.TYPEORM_LOGGING === 'true',
});
