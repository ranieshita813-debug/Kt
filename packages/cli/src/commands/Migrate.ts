export async function migrate(_args: string[]): Promise<void> {
  console.log('[Kt] Running migrations...');
  console.log('[Kt] No migrations found or migration runner not yet connected to a database.');
  console.log('[Kt] Implement the migration runner in packages/orm/src/MigrationRunner.ts');
}
