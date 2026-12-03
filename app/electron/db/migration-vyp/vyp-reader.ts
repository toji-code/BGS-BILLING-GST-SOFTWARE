import { VypPreviewSummary } from '../../../src/types/migration';
import { VypMigrationService } from '../../services/vyp-migration.service';

/**
 * Delegates to VypMigrationService to inspect a .vyp SQLite file strictly read-only in memory.
 */
export class VypReader {
  public static async inspect(vypFilePath: string): Promise<VypPreviewSummary> {
    return VypMigrationService.inspectVypFile(vypFilePath);
  }
}
